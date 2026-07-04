import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeModelArtifacts } from '../src/utils/modelArtifactUtils.js';

test('normalizes Keras v3 input metadata for TensorFlow.js', () => {
  const modelArtifacts = {
    modelTopology: {
      keras_version: '3.13.2',
      model_config: {
        layers: [
          {
            class_name: 'InputLayer',
            config: {
              batch_shape: [null, 224, 224, 3],
              name: 'input_layer',
            },
          },
          {
            class_name: 'Dense',
            config: {
              input_shape: [224, 224, 3],
              name: 'dense',
            },
          },
        ],
      },
    },
    weightsManifest: [
      {
        paths: ['group1-shard1of1.bin'],
        weights: [{ name: 'dense/kernel', shape: [1, 1], dtype: 'float32' }],
      },
    ],
  };

  const normalized = normalizeModelArtifacts(modelArtifacts);

  assert.deepEqual(normalized.modelTopology.model_config.layers[0].config.batchInputShape, [null, 224, 224, 3]);
  assert.equal(normalized.modelTopology.model_config.layers[0].config.batch_shape, undefined);
  assert.deepEqual(normalized.modelTopology.model_config.layers[1].config.inputShape, [224, 224, 3]);
  assert.equal(normalized.modelTopology.model_config.layers[1].config.input_shape, undefined);
});
