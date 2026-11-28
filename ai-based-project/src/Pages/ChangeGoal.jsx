import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useUserGoal } from '../context/UserGoalContext.jsx';
import { COMPANY_CATEGORIES, ONBOARDING_ROLES } from '../data/mockData.js';
import { MBA_SPECIALIZATIONS } from '../utils/mbaCatalog.js';

const CHIPS = [
  { key: 'track', label: 'Interview Track', icon: 'category' },
  { key: 'targetRole', label: 'Target Role', icon: 'work' },
  { key: 'companies', label: 'Target Companies', icon: 'business' },
  { key: 'weakestArea', label: 'Priority Focus (Weakest Area)', icon: 'target' },
  { key: 'strongestArea', label: 'Strongest Area', icon: 'verified' },
  { key: 'experienceLevel', label: 'Experience Level', icon: 'signal_cellular_alt' },
  { key: 'interviewDate', label: 'Interview Date', icon: 'calendar_month' },
  { key: 'schedule', label: 'Practice Schedule', icon: 'schedule' },
];

const LEVELS = ['Entry', 'Mid', 'Senior', 'Lead'];
const SCHEDULES = ['Light', 'Regular', 'Intensive'];
const TECH_AREAS = ['DSA', 'System Design', 'Behavioral', 'Communication', 'All Equal'];
const MBA_AREAS = ['Strategy & Case', 'Marketing', 'Finance', 'Behavioral', 'Communication'];

const Pill = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all active:scale-95 ${
      active
        ? 'bg-violet-600 border-violet-500 text-white'
        : 'bg-white/5 border-white/10 text-gray-400 hover:border-violet-500/30 hover:text-white'
    }`}
  >
    {children}
  </button>
);

const EditField = ({ fieldKey, value, onChange, goalContext, draft, updateDraft }) => {
  const [companyInput, setCompanyInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [activeCat, setActiveCat] = useState(COMPANY_CATEGORIES[0].id);

  if (fieldKey === 'track') {
    const activeTrack = value || 'tech';
    const activeSpec = draft?.mbaSpecialization ?? goalContext?.mbaSpecialization ?? 'marketing';
    return (
      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Pill active={activeTrack === 'tech'} onClick={() => onChange('tech')}>
            Tech / Software Engineering
          </Pill>
          <Pill active={activeTrack === 'mba'} onClick={() => onChange('mba')}>
            MBA / Business
          </Pill>
        </div>
        {activeTrack === 'mba' && (
          <div className="flex flex-wrap gap-2 pt-1">
            {MBA_SPECIALIZATIONS.map((s) => (
              <Pill
                key={s.key}
                active={activeSpec === s.key}
                onClick={() => updateDraft('mbaSpecialization', s.key)}
              >
                {s.label}
              </Pill>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (fieldKey === 'targetRole') {
    return (
      <div className="relative mt-4">
        <input
          value={value || ''}
          onChange={(e) => {
            onChange(e.target.value);
            setSuggestions(
              e.target.value.length > 1
                ? ONBOARDING_ROLES.filter((r) =>
                    r.toLowerCase().includes(e.target.value.toLowerCase())
                  ).slice(0, 5)
                : []
            );
          }}
          placeholder="e.g. Software Engineer"
          className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:border-violet-500/50 outline-none transition-all placeholder-gray-600"
        />
        {suggestions.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-neutral-900 border border-white/10 rounded-xl overflow-hidden shadow-xl">
            {suggestions.map((r) => (
              <button
                type="button"
                key={r}
                onClick={() => {
                  onChange(r);
                  setSuggestions([]);
                }}
                className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (fieldKey === 'companies') {
    const companies = Array.isArray(value) ? value : [];
    const toggleCompany = (c) => {
      if (companies.includes(c)) onChange(companies.filter((x) => x !== c));
      else onChange([...companies, c]);
    };
    const addCompany = (c) => {
      const t = c.trim();
      if (t && !companies.includes(t)) onChange([...companies, t]);
      setCompanyInput('');
    };
    const catObj = COMPANY_CATEGORIES.find((c) => c.id === activeCat) || COMPANY_CATEGORIES[0];

    return (
      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {COMPANY_CATEGORIES.map((cat) => (
            <button
              type="button"
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${
                activeCat === cat.id
                  ? 'bg-white/12 text-white border border-white/20'
                  : 'bg-white/[0.03] text-gray-500 hover:text-gray-300 border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {catObj.companies.map((c) => {
            const active = companies.includes(c);
            return (
              <button
                type="button"
                key={c}
                onClick={() => toggleCompany(c)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-violet-600/25 border-violet-400 text-white'
                    : 'bg-white/[0.03] border-white/10 text-gray-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {active ? `✓ ${c}` : `+ ${c}`}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <input
            value={companyInput}
            onChange={(e) => setCompanyInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCompany(companyInput);
              }
            }}
            placeholder="Or type another company + Enter"
            className="flex-1 bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:border-violet-500/50 outline-none transition-all placeholder-gray-600"
          />
          <button
            type="button"
            onClick={() => addCompany(companyInput)}
            className="px-4 py-2 rounded-xl bg-violet-600/20 border border-violet-500/20 text-violet-300 font-bold text-sm hover:bg-violet-600/35 transition-colors"
          >
            Add
          </button>
        </div>
      </div>
    );
  }

  if (fieldKey === 'weakestArea' || fieldKey === 'strongestArea') {
    const activeTrack = draft?.track ?? goalContext?.track ?? 'tech';
    const opts = activeTrack === 'mba' ? MBA_AREAS : TECH_AREAS;
    return (
      <div className="flex flex-wrap gap-2 mt-4">
        {opts.map((a) => (
          <Pill key={a} active={value === a} onClick={() => onChange(a)}>
            {a}
          </Pill>
        ))}
      </div>
    );
  }

  if (fieldKey === 'experienceLevel') {
    return (
      <div className="flex flex-wrap gap-2 mt-4">
        {LEVELS.map((l) => (
          <Pill key={l} active={value === l} onClick={() => onChange(l)}>
            {l}
          </Pill>
        ))}
      </div>
    );
  }

  if (fieldKey === 'interviewDate') {
    return (
      <input
        type="date"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="mt-4 bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:border-violet-500/50 outline-none transition-all w-full"
      />
    );
  }

  if (fieldKey === 'schedule') {
    return (
      <div className="flex gap-2 mt-4 flex-wrap">
        {SCHEDULES.map((s) => (
          <Pill key={s} active={value === s} onClick={() => onChange(s)}>
            {s}
          </Pill>
        ))}
      </div>
    );
  }

  return null;
};

const formatValue = (key, val) => {
  if (!val || (Array.isArray(val) && val.length === 0)) return '—';
  if (key === 'track') return val === 'mba' ? 'MBA / Business' : 'Tech / Software';
  if (Array.isArray(val)) return val.join(', ');
  return String(val);
};

const ChangeGoal = () => {
  const navigate = useNavigate();
  const { goal, setGoal } = useUserGoal();
  const [screen, setScreen] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [draft, setDraft] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const toggleChip = (key) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        const d = { ...draft };
        delete d[key];
        setDraft(d);
      } else {
        next.add(key);
        setDraft((p) => ({ ...p, [key]: goal[key] }));
      }
      return next;
    });
  };

  const updateDraft = (key, val) => setDraft((p) => ({ ...p, [key]: val }));

  const handleConfirm = async () => {
    if (selected.size === 0) return;
    setIsSaving(true);
    await setGoal(draft);
    setIsSaving(false);
    setSaved(true);
    setTimeout(() => navigate('/dashboard'), 1200);
  };

  if (saved) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
            <span aria-hidden="true" className="material-symbols-outlined text-emerald-400 text-3xl">
              check_circle
            </span>
          </div>
          <h2 className="text-xl font-black text-white mb-2">Goal Updated!</h2>
          <p className="text-gray-400 text-sm">Returning to dashboard…</p>
        </motion.div>
      </div>
    );
  }

  return (
    <main className="text-white px-4 md:px-8 max-w-3xl mx-auto pt-8 pb-32">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-violet-400 mb-2">
            Editing Active Goal {goal?.label ? `· ${goal.label}` : ''}
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight">
            Update Your <span className="text-white/25">Goal.</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/onboarding?mode=add')}
          className="px-4 py-2.5 rounded-xl bg-violet-600/15 border border-violet-500/30 text-violet-300 text-xs font-bold hover:bg-violet-600/25 transition-colors flex items-center gap-1.5 self-start"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">add</span>
          Add Another Goal
        </button>
      </motion.div>

      <div className="flex items-center gap-3 mb-8">
        {['What changed?', 'Confirm'].map((s, i) => (
          <React.Fragment key={s}>
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center border ${
                  screen > i + 1
                    ? 'bg-emerald-500 border-emerald-400 text-white'
                    : screen === i + 1
                      ? 'bg-violet-600 border-violet-500 text-white'
                      : 'bg-white/5 border-white/10 text-gray-500'
                }`}
              >
                {screen > i + 1 ? '✓' : i + 1}
              </div>
              <span className={`text-xs font-bold ${screen === i + 1 ? 'text-white' : 'text-gray-500'}`}>
                {s}
              </span>
            </div>
            {i < 1 && <div className="flex-1 h-px bg-white/10" />}
          </React.Fragment>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {screen === 1 && (
          <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <p className="text-gray-400 text-sm mb-6">
              Select what you'd like to update on this goal.
            </p>
            <div className="space-y-3">
              {CHIPS.map((chip) => (
                <div
                  key={chip.key}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    selected.has(chip.key)
                      ? 'border-violet-500/40 bg-violet-600/5'
                      : 'border-white/[0.06] bg-[#111111]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleChip(chip.key)}
                    className="w-full flex items-center justify-between px-6 py-4 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className="material-symbols-outlined text-violet-400 text-lg">
                        {chip.icon}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-white">{chip.label}</p>
                        <p className="text-[11px] text-gray-500">{formatValue(chip.key, goal[chip.key])}</p>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`material-symbols-outlined text-gray-500 transition-transform ${
                        selected.has(chip.key) ? 'rotate-180 text-violet-400' : ''
                      }`}
                    >
                      expand_more
                    </span>
                  </button>
                  <AnimatePresence>
                    {selected.has(chip.key) && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-6">
                          <EditField
                            fieldKey={chip.key}
                            value={draft[chip.key] ?? goal[chip.key]}
                            onChange={(v) => updateDraft(chip.key, v)}
                            goalContext={goal}
                            draft={draft}
                            updateDraft={updateDraft}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>

            <div className="flex gap-3 mt-8">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-gray-300 text-sm font-bold hover:bg-white/10 transition-all"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setScreen(2)}
                className="flex-1 py-3 rounded-xl bg-violet-600 text-white text-sm font-bold hover:bg-violet-500 active:scale-95 transition-all"
              >
                Next →
              </button>
            </div>
          </motion.div>
        )}

        {screen === 2 && (
          <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <p className="text-gray-400 text-sm mb-6">Review your changes before saving.</p>

            {selected.size === 0 ? (
              <div className="rounded-2xl border border-white/[0.06] bg-[#111111] p-8 text-center">
                <p className="text-gray-400 text-sm">No fields selected. Go back and pick something to change.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {CHIPS.filter((c) => selected.has(c.key)).map((chip) => (
                  <div key={chip.key} className="rounded-2xl border border-white/[0.06] bg-[#111111] p-5">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">
                      {chip.label}
                    </p>
                    <div className="flex items-center gap-4">
                      <div className="flex-1 p-3 rounded-xl bg-black/30 border border-white/5">
                        <p className="text-[10px] text-gray-500 mb-1">Before</p>
                        <p className="text-sm text-gray-400 line-through">
                          {formatValue(chip.key, goal[chip.key])}
                        </p>
                      </div>
                      <span aria-hidden="true" className="material-symbols-outlined text-violet-500">
                        arrow_forward
                      </span>
                      <div className="flex-1 p-3 rounded-xl bg-violet-600/10 border border-violet-500/20">
                        <p className="text-[10px] text-violet-400 mb-1">After</p>
                        <p className="text-sm text-white font-bold">
                          {formatValue(chip.key, draft[chip.key])}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-3 mt-8">
              <button
                type="button"
                onClick={() => setScreen(1)}
                className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-gray-300 text-sm font-bold hover:bg-white/10 transition-all"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={selected.size === 0 || isSaving}
                className="flex-1 py-3 rounded-xl bg-violet-600 text-white text-sm font-black hover:bg-violet-500 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSaving ? 'Saving…' : 'Update My Plan →'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};

export default ChangeGoal;
