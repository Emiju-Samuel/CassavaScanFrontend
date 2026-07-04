import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

const preloadModel = async () => {
  try {
    const { loadModel } = await import('./services/tfjsService.js');
    await loadModel();
  } catch {
    // Background preload is best-effort.
  }
};

void preloadModel();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        registration.update();
        // Ensure old caches are not keeping stale JS/CSS around.
        if (navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({ type: 'PING' });
        }
      })
      .catch(() => {
        // best-effort; offline still works after first load when SW registers
      });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
