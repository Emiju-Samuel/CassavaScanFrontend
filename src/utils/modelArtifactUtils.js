export const normalizeModelArtifacts = (modelArtifacts) => {
  if (!modelArtifacts || typeof modelArtifacts !== 'object') {
    return modelArtifacts;
  }

  const clone = typeof structuredClone === 'function'
    ? structuredClone(modelArtifacts)
    : JSON.parse(JSON.stringify(modelArtifacts));

  const normalizeValue = (value) => {
    if (Array.isArray(value)) {
      return value.map(normalizeValue);
    }

    if (value && typeof value === 'object') {
      const normalizedEntries = Object.entries(value).reduce((accumulator, [key, nestedValue]) => {
        if (key === 'batch_shape' && nestedValue !== undefined) {
          if (!Object.prototype.hasOwnProperty.call(value, 'batchInputShape')) {
            accumulator.batchInputShape = normalizeValue(nestedValue);
          }
          return accumulator;
        }

        if (key === 'input_shape' && nestedValue !== undefined) {
          if (!Object.prototype.hasOwnProperty.call(value, 'inputShape')) {
            accumulator.inputShape = normalizeValue(nestedValue);
          }
          return accumulator;
        }

        accumulator[key] = normalizeValue(nestedValue);
        return accumulator;
      }, {});

      return normalizedEntries;
    }

    return value;
  };

  return normalizeValue(clone);
};
