import { useEffect, useState } from 'react';
import { listDiagnosesLocally } from '../utils/diagnosisUtils';

const History = ({ onBack }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listDiagnosesLocally(50);
        if (!cancelled) setRows(data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <header className="flex items-center justify-between">
        <button
          className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
          onClick={onBack}
          type="button"
        >
          Back
        </button>
        <div className="text-right">
          <p className="text-xs font-semibold text-slate-700">History</p>
          <p className="text-xs text-slate-500">Stored on this device</p>
        </div>
      </header>

      <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        {loading ? (
          <p className="text-sm text-slate-600">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-600">No diagnoses saved yet.</p>
        ) : (
          <ul className="grid gap-3">
            {rows.map((row) => (
              <li className="rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200" key={row.id}>
                <p className="text-sm font-semibold text-slate-900">{row.finalDiagnosis}</p>
                <p className="mt-1 text-xs text-slate-600">AI: {row.aiTopDisease}</p>
                <p className="mt-1 text-xs text-slate-500">{row.synced ? 'Synced to MySQL' : 'Waiting to sync'}</p>
                <p className="mt-1 text-xs text-slate-500">{new Date(row.savedAt).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
};

export default History;
