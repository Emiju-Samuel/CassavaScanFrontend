import { useState } from 'react';

const SymptomForm = ({ disabled = false, onSubmit }) => {
  const [formData, setFormData] = useState({
    stemSpots: false,
    whiteflies: false,
    leafDistortion: false,
    leafYellowing: false,
    leafCurling: false,
    wilting: false,
    defoliation: false,
    rootRot: false,
    stemRot: false,
    variety: '',
    plantAgeMonths: '',
  });

  const update = (patch) => setFormData((prev) => ({ ...prev, ...patch }));

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      ...formData,
      plantAgeMonths: formData.plantAgeMonths ? Number(formData.plantAgeMonths) : 0,
    });
  };

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-3">
        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.stemSpots}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ stemSpots: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Stem spots</span>
            <span className="block text-slate-600">Yellow or brown spots on the stem?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.whiteflies}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ whiteflies: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Whiteflies</span>
            <span className="block text-slate-600">Do you see whiteflies on the plant?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.leafDistortion}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ leafDistortion: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Leaf distortion</span>
            <span className="block text-slate-600">Leaves twisted or distorted?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.leafYellowing}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ leafYellowing: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Leaf yellowing</span>
            <span className="block text-slate-600">Yellow discoloration on leaves?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.leafCurling}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ leafCurling: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Leaf curling</span>
            <span className="block text-slate-600">Edges rolled or curled inward?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.wilting}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ wilting: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Wilting</span>
            <span className="block text-slate-600">Plant drooping or wilted appearance?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.defoliation}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ defoliation: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Defoliation</span>
            <span className="block text-slate-600">Premature leaf drop or shedding?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.rootRot}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ rootRot: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Root rot</span>
            <span className="block text-slate-600">Storage roots soft, mushy, or discolored?</span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
          <input
            checked={formData.stemRot}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-200"
            onChange={(e) => update({ stemRot: e.target.checked })}
            type="checkbox"
          />
          <span>
            <span className="font-medium">Stem rot</span>
            <span className="block text-slate-600">Stem soft, mushy, or dark discoloration?</span>
          </span>
        </label>
      </div>

      <div className="grid gap-2">
        <label className="text-sm font-medium text-slate-700" htmlFor="variety">
          Variety (optional)
        </label>
        <input
          className="w-full rounded-2xl bg-white px-3 py-2.5 text-sm ring-1 ring-slate-200 focus:outline-none focus:ring-4 focus:ring-slate-200"
          id="variety"
          onChange={(e) => update({ variety: e.target.value })}
          placeholder="e.g., TMS 30572"
          type="text"
          value={formData.variety}
        />
      </div>

      <div className="grid gap-2">
        <label className="text-sm font-medium text-slate-700" htmlFor="age">
          Plant age (months)
        </label>
        <input
          className="w-full rounded-2xl bg-white px-3 py-2.5 text-sm ring-1 ring-slate-200 focus:outline-none focus:ring-4 focus:ring-slate-200"
          id="age"
          inputMode="numeric"
          min="0"
          onChange={(e) => update({ plantAgeMonths: e.target.value })}
          placeholder="e.g., 4"
          type="number"
          value={formData.plantAgeMonths}
        />
      </div>

      <button
        className="mt-1 w-full rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={disabled}
        type="submit"
      >
        {disabled ? 'Waiting for AI analysis' : 'Get diagnosis'}
      </button>
    </form>
  );
};

export default SymptomForm;
