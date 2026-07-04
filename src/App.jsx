import { useEffect, useState } from 'react';
import Home from './pages/Home';
import DiagnosisFlow from './pages/DiagnosisFlow';
import History from './pages/History';
import { sendDiagnosisToBackend } from './services/apiService';
import { ensureUserId, listPendingDiagnosesLocally, markDiagnosisSynced } from './utils/diagnosisUtils';

function App() {
  const [currentPage, setCurrentPage] = useState('home');

  useEffect(() => {
    ensureUserId();
  }, []);

  useEffect(() => {
    let syncing = false;

    const syncPending = async () => {
      if (syncing || !navigator.onLine) return;
      syncing = true;
      try {
        const userId = ensureUserId();
        const pending = await listPendingDiagnosesLocally();
        for (const row of pending) {
          const synced = await sendDiagnosisToBackend({
            userId,
            aiProbabilities: row.aiProbabilities || {},
            observations: row.observations || {},
            deviceInfo: navigator.userAgent,
            finalDiagnosis: row.finalDiagnosis,
            confidence: row.confidence,
            aiTopDisease: row.aiTopDisease,
            recommendations: row.recommendations || [],
            diagnosisMethod: row.diagnosisMethod,
          });
          if (synced) await markDiagnosisSynced(row.id);
        }
      } finally {
        syncing = false;
      }
    };

    window.addEventListener('online', syncPending);
    void syncPending();

    return () => window.removeEventListener('online', syncPending);
  }, []);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {currentPage === 'home' && (
        <Home onStart={() => setCurrentPage('diagnosis')} onHistory={() => setCurrentPage('history')} />
      )}
      {currentPage === 'diagnosis' && <DiagnosisFlow onComplete={() => setCurrentPage('home')} />}
      {currentPage === 'history' && <History onBack={() => setCurrentPage('home')} />}
    </div>
  );
}

export default App;
