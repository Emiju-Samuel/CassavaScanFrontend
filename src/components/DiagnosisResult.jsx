const DiagnosisResult = ({ result, onDone }) => {
  if (!result) return null;

  const confidencePct = Number.isFinite(result.confidence) ? Math.round(result.confidence * 1000) / 10 : null;
  const isConfirmed = String(result.finalDiagnosis || '').toLowerCase().includes('confirmed');

  return (
    <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-base font-semibold">Diagnosis result</h2>

      <div
        className={[
          'mt-4 rounded-3xl p-4 ring-1',
          isConfirmed ? 'bg-emerald-50 ring-emerald-100' : 'bg-amber-50 ring-amber-100',
        ].join(' ')}
      >
        <p className="text-sm font-semibold text-slate-900">{result.finalDiagnosis}</p>
        {confidencePct !== null && <p className="mt-1 text-xs text-slate-700">Confidence: {confidencePct}%</p>}
      {result.diagnosisMethod && (
        <div className={`mt-5 rounded-2xl p-3 text-xs ring-1 ${
          result.diagnosisMethod.includes('observations only')
            ? 'bg-blue-50 text-blue-700 ring-blue-100'
            : 'bg-slate-50 text-slate-600 ring-slate-200'
        }`}>
          {result.diagnosisMethod}
        </div>
      )}
      </div>

      {Array.isArray(result.recommendations) && result.recommendations.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-slate-900">Recommended actions</h3>
          <ul className="mt-2 grid gap-2 text-sm text-slate-700">
            {result.recommendations.map((rec, index) => (
              <li className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200" key={`${index}-${rec}`}>
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.aiTopDisease && <p className="mt-5 text-xs text-slate-500">AI top prediction: {result.aiTopDisease}</p>}

      <div className="mt-6 grid gap-3">
        <button
          className="w-full rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200"
          onClick={onDone}
          type="button"
        >
          Done (new diagnosis)
        </button>
        <button
          className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
          onClick={() => window.location.reload()}
          type="button"
        >
          Save & exit
        </button>
      </div>
    </section>
  );
};

export default DiagnosisResult;
