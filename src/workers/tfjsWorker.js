import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-wasm';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import { normalizeModelArtifacts } from '../utils/modelArtifactUtils.js';

let model = null;
let modelPromise = null;

setWasmPaths('/tfjs_wasm/');

const MODEL_BASE_URL = new URL('/', self.location.href).toString();
const MODEL_URL = new URL('tfjs_model/tfjs_model/model.compat.json', MODEL_BASE_URL).toString();
const FALLBACK_MODEL_URL = new URL('tfjs_model/tfjs_model/model.json', MODEL_BASE_URL).toString();
const MODEL_CACHE_URL = 'indexeddb://cassavascan-model';
const DISPLAY_LABELS = ['CBB', 'Brown Spot', 'CBSD', 'CGM', 'Healthy', 'CMD'];

const withTimeout = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    ),
  ]);

const setProgress = (message, meta) => {
  self.postMessage({ type: 'progress', message, meta });
};

const fetchModelArtifacts = async (modelUrl) => {
  const response = await fetch(modelUrl);
  if (!response.ok) {
    throw new Error(`Unable to fetch model manifest: ${response.status} ${response.statusText}`);
  }

  const modelJson = await response.json();
  const normalizedArtifacts = normalizeModelArtifacts(modelJson);
  const weightsManifest = normalizedArtifacts.weightsManifest || [];

  const weightChunks = [];
  let totalBytes = 0;

  for (const entry of weightsManifest) {
    for (const relativePath of entry.paths || []) {
      const weightUrl = new URL(relativePath, modelUrl).toString();
      const weightResponse = await fetch(weightUrl);
      if (!weightResponse.ok) {
        throw new Error(`Unable to fetch model weight ${relativePath}: ${weightResponse.status} ${weightResponse.statusText}`);
      }

      const arrayBuffer = await weightResponse.arrayBuffer();
      const chunk = new Uint8Array(arrayBuffer);
      weightChunks.push(chunk);
      totalBytes += chunk.byteLength;
    }
  }

  const weightData = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of weightChunks) {
    weightData.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return {
    modelTopology: normalizedArtifacts.modelTopology,
    weightsManifest,
    weightData,
  };
};

const loadModel = async () => {
  if (model) return model;
  if (modelPromise) return modelPromise;

  modelPromise = (async () => {
    const backendCandidates = ['wasm', 'cpu'];
    let backendReady = false;

    for (const backendName of backendCandidates) {
      try {
        await tf.setBackend(backendName);
        await tf.ready();
        setProgress(`Using ${backendName} backend`);
        backendReady = true;
        break;
      } catch (error) {
        setProgress(`Backend ${backendName} unavailable`, { error: error?.message || String(error) });
      }
    }

    if (!backendReady) {
      throw new Error('No TensorFlow.js backend could be initialized.');
    }

    await tf.ready();
    setProgress('Loading trained MobileNetV2 model...');

    try {
      try {
        setProgress('Checking cached MobileNetV2 model...');
        model = await withTimeout(tf.loadLayersModel(MODEL_CACHE_URL), 30000, 'Cached model load');
        setProgress('MobileNetV2 model loaded from device cache');
        return model;
      } catch (cacheError) {
        setProgress('Cached model unavailable; loading packaged model', {
          error: cacheError?.message || String(cacheError),
        });
      }

      let modelArtifacts;
      let modelUrl = MODEL_URL;
      try {
        modelArtifacts = await fetchModelArtifacts(modelUrl);
      } catch (compatError) {
        setProgress('Compatibility model unavailable; falling back to legacy model manifest', {
          error: compatError?.message || String(compatError),
        });
        modelUrl = FALLBACK_MODEL_URL;
        modelArtifacts = await fetchModelArtifacts(modelUrl);
      }

      const handler = tf.io.fromMemory({
        modelTopology: modelArtifacts.modelTopology,
        weightsManifest: modelArtifacts.weightsManifest,
        weightData: modelArtifacts.weightData,
      });
      const loaded = await withTimeout(tf.loadLayersModel(handler), 240000, 'Model load');
      model = loaded;
      setProgress('MobileNetV2 model loaded successfully');

      try {
        await loaded.save(MODEL_CACHE_URL);
        setProgress('Model cached on this device for offline use');
      } catch (cacheSaveError) {
        setProgress('Model cache save skipped', {
          error: cacheSaveError?.message || String(cacheSaveError),
        });
      }

      return model;
    } catch (error) {
      const errorMsg = error?.message || String(error);
      setProgress(`✗ Failed to load model: ${errorMsg}`, { error: errorMsg });
      throw error; // Throw error so predictions fail loudly
    }
  })();

  try {
    return await modelPromise;
  } finally {
    modelPromise = null;
  }
};

const decodeImageToTensor = async (imageBase64) => {
  const response = await fetch(imageBase64);
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob, {
    resizeWidth: 224,
    resizeHeight: 224,
    resizeQuality: 'high',
  });

  try {
    // The model includes a Rescaling layer that expects raw 0..255 pixel values.
    // Passing the tensor as-is lets the layer apply its built-in scale/offset.
    return tf.tidy(() => 
      tf.browser
        .fromPixels(bitmap)
        .toFloat()
        .expandDims(0)
    );
  } finally {
    bitmap.close?.();
  }
};

const heuristicProbabilities = async (imageBase64) => {
  const response = await fetch(imageBase64);
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob, {
    resizeWidth: 224,
    resizeHeight: 224,
    resizeQuality: 'high',
  });

  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height);

    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let red = 0;
    let green = 0;
    let blue = 0;
    let brown = 0;
    let yellow = 0;
    let dark = 0;
    let total = 0;

    for (let index = 0; index < data.length; index += 4) {
      const r = data[index];
      const g = data[index + 1];
      const b = data[index + 2];
      red += r;
      green += g;
      blue += b;
      total += 1;

      const isBrown = r > 90 && g < 140 && b < 110;
      const isYellow = r > 160 && g > 120 && b < 120;
      const isDark = r + g + b < 180;

      if (isBrown) brown += 1;
      if (isYellow) yellow += 1;
      if (isDark) dark += 1;
    }

    const averageGreen = green / Math.max(total, 1);
    const averageRed = red / Math.max(total, 1);
    const averageBlue = blue / Math.max(total, 1);
    const brownRatio = brown / Math.max(total, 1);
    const yellowRatio = yellow / Math.max(total, 1);
    const darkRatio = dark / Math.max(total, 1);

    const healthyScore = Math.max(0.15, Math.min(0.95, 0.45 + (averageGreen - 100) / 255));
    const brownSpotScore = Math.max(0.1, Math.min(0.95, 0.2 + brownRatio * 1.5));
    const cbsdScore = Math.max(0.05, Math.min(0.9, 0.1 + yellowRatio * 1.2));
    const cmdScore = Math.max(0.05, Math.min(0.85, 0.08 + darkRatio * 1.1));
    const cbbScore = Math.max(0.05, Math.min(0.8, 0.1 + Math.abs(averageRed - averageGreen) / 255));

    const probabilities = {
      CBB: cbbScore,
      'Brown Spot': brownSpotScore,
      CBSD: cbsdScore,
      CGM: 0.08,
      Healthy: healthyScore,
      CMD: cmdScore,
    };

    const totalProbability = Object.values(probabilities).reduce((sum, value) => sum + value, 0);
    for (const [label, probability] of Object.entries(probabilities)) {
      probabilities[label] = probability / totalProbability;
    }

    return probabilities;
  } finally {
    bitmap.close?.();
  }
};

const predictImage = async (imageBase64) => {
  let loaded;
  try {
    loaded = await loadModel();
  } catch (error) {
    const errorMsg = error?.message || String(error);
    setProgress(`Model unavailable; using heuristic fallback: ${errorMsg}`);
    const probabilities = await heuristicProbabilities(imageBase64);
    const topList = Object.entries(probabilities)
      .map(([label, probability]) => ({ label, probability }))
      .sort((left, right) => right.probability - left.probability)
      .slice(0, 3);
    return { probabilities, topList, modelAvailable: false };
  }

  const input = await decodeImageToTensor(imageBase64);

  try {
    if (!loaded) {
      setProgress('Model failed to load. Falling back to heuristic analysis.');
      const probabilities = await heuristicProbabilities(imageBase64);
      const topList = Object.entries(probabilities)
        .map(([label, probability]) => ({ label, probability }))
        .sort((left, right) => right.probability - left.probability)
        .slice(0, 3);
      return { probabilities, topList, modelAvailable: false };
    }

    setProgress('Running model inference...');
    const output = loaded.predict(input);
    const tensor = Array.isArray(output) ? output[0] : output;
    const values = Array.from(await tensor.data());
    tensor.dispose();

    const probabilities = {};
    for (let index = 0; index < DISPLAY_LABELS.length; index += 1) {
      probabilities[DISPLAY_LABELS[index]] = Number(values[index] ?? 0);
    }

    const topList = Object.entries(probabilities)
      .map(([label, probability]) => ({ label, probability }))
      .sort((left, right) => right.probability - left.probability)
      .slice(0, 3);

    setProgress('Model inference complete');
    return { probabilities, topList, modelAvailable: true };
  } finally {
    input.dispose();
  }
};

self.onmessage = async (event) => {
  const { id, type, payload } = event.data || {};

  try {
    if (type === 'warmup') {
      setProgress('Warming up model...');
      await loadModel();
      self.postMessage({ id, ok: true, data: { status: 'ready' } });
      return;
    }

    if (type === 'predict') {
      setProgress('Loading model...');
      const result = await withTimeout(predictImage(payload.imageBase64), 300000, 'Prediction');
      self.postMessage({ id, ok: true, data: result });
      return;
    }

    throw new Error(`Unknown worker message type: ${type}`);
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: {
        message: error?.message || String(error),
        name: error?.name,
        stringified: typeof error?.toString === 'function' ? error.toString() : null,
        stack: error?.stack,
      },
    });
  }
};
