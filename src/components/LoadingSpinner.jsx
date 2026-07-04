const LoadingSpinner = ({ message = 'Analyzing image…' }) => {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/30 px-6 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-lg ring-1 ring-slate-200">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-emerald-600" />
          <div>
            <p className="text-sm font-semibold text-slate-900">{message}</p>
            <p className="mt-0.5 text-xs text-slate-600">Please wait while the model runs on your device.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoadingSpinner;
