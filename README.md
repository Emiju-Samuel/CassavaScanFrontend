# CassavaScan Frontend (PWA)

React + Vite + TailwindCSS progressive web app for offline-first cassava disease detection.

## Run (Dev)

```bash
cd CassavaScanFrontend
npm install
npm run dev
```

## Build (Production)

```bash
npm run build
npm run preview
```

## Offline / PWA

- Service worker: `public/sw.js`
- Manifest: `public/manifest.webmanifest`
- TFJS model files are cached on install from `public/tfjs_model/`

## Backend Sync (Optional)

- API base URL is currently `http://localhost:8080/api`
- POST `POST /api/diagnoses` (consent + online required)

