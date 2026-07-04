// IMPORTANT: TensorFlow.js is large and model deserialization can freeze the main thread on mobile.
// We DO NOT import TFJS here; we offload TFJS + model loading + inference to a Web Worker.
let worker = null;
let pending = new Map();
export const tfjsEvents = new EventTarget();

const ensureWorker = () => {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/tfjsWorker.js', import.meta.url), { type: 'module' });
  pending = new Map();

  worker.onmessage = (event) => {
    const { id, ok, data, error, type, message, meta } = event.data || {};
    if (type === 'progress') {
      tfjsEvents.dispatchEvent(new CustomEvent('progress', { detail: { message, meta } }));
      return;
    }
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    if (ok) {
      entry.resolve(data);
      return;
    }

    if (error && typeof error === 'object') {
      const message = error.message || error.stringified || error.name || 'Worker error';
      const stack = error.stack ? `\n${error.stack}` : '';
      entry.reject(new Error(`${message}${stack}`));
      return;
    }

    entry.reject(new Error(error || 'Worker error'));
  };

  worker.onmessageerror = () => {
    try {
      worker?.terminate();
    } catch {
      // ignore
    }
    worker = null;
    for (const [, entry] of pending) entry.reject(new Error('Worker message decode error'));
    pending.clear();
  };

  worker.onerror = () => {
    // Reset so the next call can recreate a clean worker.
    try {
      worker?.terminate();
    } catch {
      // ignore
    }
    worker = null;
    for (const [, entry] of pending) entry.reject(new Error('Worker crashed'));
    pending.clear();
  };

  return worker;
};

const callWorker = (type, payload, ms) => {
  const w = ensureWorker();
  const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const promise = new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, type, payload });
  });
  if (!ms) return promise;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      pending.delete(id);
      try {
        // If a call times out, kill the worker so it doesn't keep pegging CPU.
        w.terminate();
      } catch {
        // ignore
      }
      worker = null;
      reject(new Error(`${type} timed out`));
    }, ms);
    promise.then((v) => {
      clearTimeout(t);
      resolve(v);
    }).catch((e) => {
      clearTimeout(t);
      reject(e);
    });
  });
};

export const loadModel = async () => {
  await callWorker('warmup', {}, 300000);
  return true;
};

export const runPrediction = async (imageElementOrBase64) => {
  // Prefer base64 path (worker can decode without transferring Image/Canvas objects).
  if (typeof imageElementOrBase64 === 'string') {
    return await callWorker('predict', { imageBase64: imageElementOrBase64 }, 300000);
  }

  // Fallback: create a 224x224 JPEG data URL on main thread.
  const canvas = document.createElement('canvas');
  canvas.width = 224;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imageElementOrBase64, 0, 0, 224, 224);
  const base64 = canvas.toDataURL('image/jpeg', 0.9);
  return await callWorker('predict', { imageBase64: base64 }, 300000);
};

export const cancelAiWork = () => {
  if (!worker) return;
  try {
    worker.terminate();
  } catch {
    // ignore
  }
  worker = null;
  for (const [, entry] of pending) entry.reject(new Error('AI cancelled'));
  pending.clear();
};
