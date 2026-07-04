const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1.0/api';

const safeJson = async (response) => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

// Diagnose network speed and connectivity
export const diagnoseNetwork = async () => {
  const testFile = '/tfjs_model/labels.txt';  // Small file (< 100 bytes)
  const diagnostics = {
    online: navigator.onLine,
    timestamp: new Date().toISOString(),
    speed: 'unknown',
    latency: null,
    modelFileSize: '~11MB',
    estimatedTime: 'unknown',
  };

  try {
    const start = Date.now();
    await fetch(testFile, { cache: 'no-cache' });
    const elapsed = Date.now() - start;
    diagnostics.latency = elapsed;

    if (elapsed < 100) {
      diagnostics.speed = 'Fast (4G/WiFi)';
      diagnostics.estimatedTime = '~10-15 seconds';
    } else if (elapsed < 500) {
      diagnostics.speed = 'Moderate (3G)';
      diagnostics.estimatedTime = '~40-60 seconds';
    } else if (elapsed < 2000) {
      diagnostics.speed = 'Slow (2G/poor 3G)';
      diagnostics.estimatedTime = '~2-5 minutes';
    } else {
      diagnostics.speed = 'Very slow';
      diagnostics.estimatedTime = '> 5 minutes (consider offline)';
    }
  } catch {
    diagnostics.error = 'Network test failed';
  }

  return diagnostics;
};

export const sendDiagnosisToBackend = async (data) => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`${API_BASE_URL}/diagnoses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) throw new Error('Failed to sync diagnosis');
    return await safeJson(response);
  } catch (error) {
    console.error("Backend sync failed:", error);
    return null;
  }
};

export const getDiagnosisHistory = async (userId) => {
  try {
    const response = await fetch(`${API_BASE_URL}/diagnoses/history/${userId}`);
    return (await safeJson(response)) ?? [];
  } catch (error) {
    console.error("Failed to fetch history:", error);
    return [];
  }
};
