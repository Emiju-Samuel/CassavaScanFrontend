import { useEffect, useState } from 'react';
import CameraCapture from '../components/CameraCapture';
import DiagnosisResult from '../components/DiagnosisResult';
import LoadingSpinner from '../components/LoadingSpinner';
import SymptomForm from '../components/SymptomForm';
import { sendDiagnosisToBackend } from '../services/apiService';
import { runPrediction, tfjsEvents } from '../services/tfjsService';
import { cancelAiWork } from '../services/tfjsService';
import { buildOfflineDiagnosis, ensureUserId, isOnline, markDiagnosisSynced, saveDiagnosisLocally } from '../utils/diagnosisUtils';

const DiagnosisFlow = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [capturedImageBase64, setCapturedImageBase64] = useState(null);
  const [aiProbabilities, setAiProbabilities] = useState(null);
  const [aiTopList, setAiTopList] = useState([]);
  const [aiModelAvailable, setAiModelAvailable] = useState(true);
  const [finalResult, setFinalResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [online, setOnline] = useState(isOnline());
  const [loadingMessage, setLoadingMessage] = useState('Analyzing image…');

  useEffect(() => {
    const update = () => setOnline(isOnline());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    const handler = (event) => {
      const msg = event?.detail?.message;
      if (typeof msg === 'string' && msg.trim()) setLoadingMessage(msg);
    };
    tfjsEvents.addEventListener('progress', handler);
    return () => tfjsEvents.removeEventListener('progress', handler);
  }, []);

  const handleImageCaptured = async ({ imageElement, imageBase64 }) => {
    setCapturedImageBase64(imageBase64);
    setAiError(null);
    setLoadingMessage('Analyzing image…');
    setStep(2);

    // Run AI in the background; never block moving forward in the flow.
    setLoading(true);
    try {
      try {
        setLoadingMessage('Loading AI model…');
        const { probabilities, topList, modelAvailable } = await runPrediction(imageBase64 ?? imageElement);
        setLoadingMessage('Finalizing…');
        setAiProbabilities(probabilities);
        setAiTopList(topList);
        setAiModelAvailable(modelAvailable ?? false);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'AI model failed to run on this device.';
        setAiModelAvailable(false);
        setAiProbabilities({});
        setAiTopList([]);
        // Only set error if it's not a simple timeout - timeouts should fallback silently
        if (errorMsg.includes('timed out')) {
          setAiError('Model is taking too long to load. You can still diagnose using your observations.');
        } else {
          setAiError(errorMsg);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = async (observations) => {
    setLoading(true);
    setLoadingMessage('Saving diagnosis…');
    try {
      const userId = ensureUserId();

      const aiData = aiProbabilities || {};
      const resultToSave = buildOfflineDiagnosis({ aiProbabilities: aiData, aiModelAvailable, observations });
      setFinalResult(resultToSave);

      setLoadingMessage('Saving locally…');
      const localId = await saveDiagnosisLocally({
        ...resultToSave,
        imageBase64: capturedImageBase64,
        aiProbabilities: aiData,
        aiTopList,
        observations,
        synced: false,
      });

      if (online) {
        setLoadingMessage('Syncing to backend…');
        const synced = await sendDiagnosisToBackend({
          userId,
          aiProbabilities: aiData,
          observations,
          deviceInfo: navigator.userAgent,
          ...resultToSave,
        });
        if (synced) await markDiagnosisSynced(localId);
      }

      setStep(3);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <header className="flex items-center justify-between">
        <button
          className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
          onClick={onComplete}
          type="button"
        >
          Back
        </button>
        <div className="text-right">
          <p className="text-xs font-semibold text-slate-700">Diagnosis</p>
          <p className="text-xs text-slate-500">Step {step} of 3</p>
        </div>
      </header>

      {step === 1 && <CameraCapture onCapture={handleImageCaptured} />}

      {step === 2 && (
        <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Farmer observations</h2>
              <p className="mt-1 text-sm text-slate-600">Answer a few quick questions.</p>
            </div>
            <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
              {online ? 'Online sync ready' : 'Offline'}
            </span>
          </div>
          {loading && (
            <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs text-slate-700 ring-1 ring-slate-200">
              <div className="flex items-center justify-between gap-3">
                <span>{loadingMessage}</span>
                <button
                  className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
                  onClick={() => {
                    cancelAiWork();
                    setLoading(false);
                    setAiError('AI cancelled.');
                  }}
                  type="button"
                >
                  Stop AI
                </button>
              </div>
            </div>
          )}
          {aiError && (
            <div className="mt-4 rounded-2xl bg-blue-50 p-3 text-xs text-blue-800 ring-1 ring-blue-100">
              ℹ️ {aiError}
            </div>
          )}
          {!online && <p className="mt-3 text-xs text-slate-500">Offline: AI and JavaScript rules run on this device; sync will wait.</p>}
          <div className="mt-4">
            <SymptomForm disabled={loading} onSubmit={handleFormSubmit} />
          </div>
        </section>
      )}

      {step === 3 && <DiagnosisResult result={finalResult} onDone={onComplete} />}

      {loading && step !== 2 && <LoadingSpinner message={loadingMessage} />}
    </main>
  );
};

export default DiagnosisFlow;
