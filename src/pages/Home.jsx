import { useEffect, useState } from 'react';
import { diagnoseNetwork } from '../services/apiService';

const Home = ({ onStart, onHistory }) => {
  const [diagnostics, setDiagnostics] = useState(null);

  useEffect(() => {
    // Run network diagnostics on page load
    diagnoseNetwork().then(setDiagnostics);
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <header className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm font-semibold text-emerald-700">CassavaScan</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Early cassava disease detection</h1>
        <p className="mt-2 text-sm text-slate-600">Works offline • Free • Simple to use</p>
      </header>

      <section className="mt-6 grid gap-3 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center gap-3 text-sm">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
            📸
          </span>
          <span className="font-medium">Instant leaf analysis</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100">
            🧠
          </span>
          <span className="font-medium">AI + farmer observations</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 ring-1 ring-slate-200">
            📴
          </span>
          <span className="font-medium">Offline-first</span>
        </div>
      </section>

      {diagnostics && (
        <section className="mt-6 rounded-3xl bg-blue-50 p-4 ring-1 ring-blue-100">
          <p className="text-xs font-semibold text-blue-900">Network Status</p>
          <div className="mt-2 grid gap-1 text-xs text-blue-800">
            <p>📡 {diagnostics.online ? 'Online' : 'Offline'}</p>
            <p>🚀 Speed: {diagnostics.speed}</p>
            {diagnostics.estimatedTime && (
              <p>⏱️ AI load time: {diagnostics.estimatedTime}</p>
            )}
          </div>
          {diagnostics.speed?.includes('slow') && !diagnostics.speed?.includes('Moderate') && (
            <p className="mt-2 text-xs text-blue-700">
              💡 <strong>Tip:</strong> On slow networks, the AI model takes time to download. You can start diagnosing immediately and use offline rules, or wait for AI to load.
            </p>
          )}
        </section>
      )}

      <div className="mt-6 grid gap-3">
        <button
          className="w-full rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200"
          onClick={onStart}
          type="button"
        >
          Start diagnosis
        </button>
        <button
          className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
          onClick={onHistory}
          type="button"
        >
          View history
        </button>
      </div>

      <footer className="mt-auto pt-6 text-center text-xs text-slate-500">
        Powered by on-device AI • Designed for smallholder farms
      </footer>
    </main>
  );
};

export default Home;
