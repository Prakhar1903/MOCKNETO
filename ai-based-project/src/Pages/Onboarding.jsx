import React, { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useUserGoal } from '../context/UserGoalContext.jsx';
import { COMPANY_CATEGORIES, ONBOARDING_ROLES } from '../data/mockData.js';
import { MBA_SPECIALIZATIONS } from '../utils/mbaCatalog.js';
import API from '../api.jsx';

const STEPS = ['Your Goal & Targets', 'Focus & Schedule'];

const GOAL_TYPES = [
  { id: 'job', icon: 'work', title: 'Job Interview', desc: 'Targeting a new role at a company' },
  { id: 'promotion', icon: 'trending_up', title: 'Promotion', desc: 'Preparing for an internal review' },
  { id: 'switch', icon: 'swap_horiz', title: 'Career Switch', desc: 'Moving into a new field or role' },
  { id: 'campus', icon: 'school', title: 'Campus Placement', desc: 'Preparing for college placement drives' },
  { id: 'exploring', icon: 'explore', title: 'Just Exploring', desc: 'Practice without a fixed target' },
];

const LEVELS = ['Entry', 'Mid', 'Senior', 'Lead'];
const TECH_AREAS = ['DSA', 'System Design', 'Behavioral', 'Communication', 'All Equal'];
const MBA_AREAS = ['Strategy & Case', 'Marketing', 'Finance', 'Behavioral', 'Communication'];
const SCHEDULES = [
  { id: 'Light', label: 'Light', sub: '1–2x / week' },
  { id: 'Regular', label: 'Regular', sub: '3–4x / week' },
  { id: 'Intensive', label: 'Intensive', sub: 'Daily' },
];
const LENGTHS = ['15', '30', '45'];

const Pill = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all active:scale-95 ${
      active
        ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20'
        : 'bg-white/5 border-white/10 text-gray-400 hover:border-violet-500/40 hover:text-white'
    }`}
  >
    {children}
  </button>
);

const LivePreview = ({ step1, step2, companyInput }) => {
  const goalIcon = GOAL_TYPES.find((g) => g.id === step1.goalType)?.icon || 'person';
  const rolePreview =
    step1.track === 'mba'
      ? `MBA · ${MBA_SPECIALIZATIONS.find((s) => s.key === step1.mbaSpecialization)?.label || 'General'}`
      : step1.goalType === 'campus'
        ? 'Campus Placement'
        : step1.targetRole || '—';

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      className="hidden md:flex flex-col gap-4 sticky top-8 self-start w-full max-w-xs"
    >
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Live Profile</p>
      <div className="rounded-3xl bg-neutral-900/60 border border-white/10 p-6 backdrop-blur-xl space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center">
          <span aria-hidden="true" className="material-symbols-outlined text-white text-2xl">
            {goalIcon}
          </span>
        </div>
        <div>
          <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Track & Role</p>
          <p className="text-white font-bold text-sm">{rolePreview}</p>
        </div>
        {step1.goalType !== 'campus' && step1.goalType !== 'exploring' && (
          <div>
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Experience</p>
            <p className="text-white font-bold text-sm">{step1.experienceLevel || '—'}</p>
          </div>
        )}
        <div>
          <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Target Companies</p>
          <div className="flex flex-wrap gap-1.5">
            {step1.companies.length > 0 || companyInput ? (
              <>
                {step1.companies.map((c) => (
                  <span
                    key={c}
                    className="px-2 py-0.5 rounded-lg bg-violet-500/15 border border-violet-500/20 text-violet-300 text-[10px] font-bold"
                  >
                    {c}
                  </span>
                ))}
                {companyInput && (
                  <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-gray-400 text-[10px] font-bold opacity-60">
                    {companyInput}
                  </span>
                )}
              </>
            ) : (
              <span className="text-gray-600 text-xs">—</span>
            )}
          </div>
        </div>
        {step2.weakestArea && (
          <div>
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Priority Focus</p>
            <p className="text-amber-300 font-bold text-sm">{step2.weakestArea}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
};

const Step1 = ({ data, onChange, companyInput, setCompanyInput }) => {
  const [roleSuggestions, setRoleSuggestions] = useState([]);
  const [activeCat, setActiveCat] = useState(COMPANY_CATEGORIES[0].id);

  const handleRoleInput = (v) => {
    onChange('targetRole', v);
    setRoleSuggestions(
      v.length > 1
        ? ONBOARDING_ROLES.filter((r) => r.toLowerCase().includes(v.toLowerCase())).slice(0, 5)
        : []
    );
  };

  const toggleCompany = (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (data.companies.includes(trimmed)) {
      onChange('companies', data.companies.filter((x) => x !== trimmed));
    } else {
      onChange('companies', [...data.companies, trimmed]);
    }
  };

  const addCompany = (c) => {
    const trimmed = c.trim();
    if (trimmed && !data.companies.includes(trimmed)) {
      onChange('companies', [...data.companies, trimmed]);
    }
    setCompanyInput('');
  };

  const currentCatObj =
    COMPANY_CATEGORIES.find((c) => c.id === activeCat) || COMPANY_CATEGORIES[0];

  return (
    <div className="space-y-7">
      {/* Goal Selection */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">What's your goal?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {GOAL_TYPES.map((g) => (
            <button
              type="button"
              key={g.id}
              onClick={() => onChange('goalType', g.id)}
              className={`p-4 rounded-2xl border text-left transition-all active:scale-95 flex items-start gap-3 ${
                data.goalType === g.id
                  ? 'bg-violet-600/20 border-violet-500/45 shadow-lg shadow-violet-500/10'
                  : 'bg-white/[0.03] border-white/10 hover:border-white/20'
              }`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-2xl text-violet-400 mt-0.5">
                {g.icon}
              </span>
              <div>
                <p className="text-sm font-bold text-white">{g.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{g.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Career Track (Tech vs MBA) */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">Interview Track</p>
        <div className="flex flex-wrap gap-2">
          <Pill
            active={data.track === 'tech'}
            onClick={() => onChange('track', 'tech')}
          >
            Tech / Software Engineering
          </Pill>
          <Pill
            active={data.track === 'mba'}
            onClick={() => {
              onChange('track', 'mba');
              if (!data.targetRole || data.targetRole === 'Software Engineer') {
                onChange('targetRole', 'Management Trainee');
              }
            }}
          >
            MBA / Business & Management
          </Pill>
        </div>

        {data.track === 'mba' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {MBA_SPECIALIZATIONS.map((s) => (
              <Pill
                key={s.key}
                active={data.mbaSpecialization === s.key}
                onClick={() => onChange('mbaSpecialization', s.key)}
              >
                {s.label}
              </Pill>
            ))}
          </div>
        )}
      </div>

      {/* Role & Level (shown for non-campus/non-exploring or optionally) */}
      {data.goalType !== 'campus' && data.goalType !== 'exploring' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="relative">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2.5">Target Role</p>
            <input
              value={data.targetRole}
              onChange={(e) => handleRoleInput(e.target.value)}
              placeholder={data.track === 'mba' ? 'e.g. Product / Brand Manager' : 'e.g. Software Engineer'}
              className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:border-violet-500/50 outline-none transition-all placeholder-gray-600"
            />
            {roleSuggestions.length > 0 && (
              <div className="absolute z-10 mt-1 w-full bg-neutral-900 border border-white/10 rounded-xl overflow-hidden shadow-xl">
                {roleSuggestions.map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => {
                      onChange('targetRole', r);
                      setRoleSuggestions([]);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2.5">Experience Level</p>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <Pill
                  key={l}
                  active={data.experienceLevel === l}
                  onClick={() => onChange('experienceLevel', l)}
                >
                  {l}
                </Pill>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Categorized Quick-Pick Companies */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
            Target Companies <span className="text-gray-600 normal-case font-normal">(tap to select multiple)</span>
          </p>
          {data.companies.length > 0 && (
            <span className="text-[11px] font-bold text-violet-400">
              {data.companies.length} selected
            </span>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {COMPANY_CATEGORIES.map((cat) => (
            <button
              type="button"
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                activeCat === cat.id
                  ? 'bg-white/12 text-white border border-white/20'
                  : 'bg-white/[0.03] text-gray-500 hover:text-gray-300 border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Quick-Pick Company Pills */}
        <div className="flex flex-wrap gap-2 mb-4">
          {currentCatObj.companies.map((c) => {
            const active = data.companies.includes(c);
            return (
              <button
                type="button"
                key={c}
                onClick={() => toggleCompany(c)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-violet-600/25 border-violet-400/60 text-white'
                    : 'bg-white/[0.03] border-white/10 text-gray-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {active ? `✓ ${c}` : `+ ${c}`}
              </button>
            );
          })}
        </div>

        {/* Custom company input */}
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
            placeholder="Or add another company + Enter"
            className="flex-1 bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:border-violet-500/50 outline-none transition-all placeholder-gray-600"
          />
          <button
            type="button"
            onClick={() => addCompany(companyInput)}
            className="px-4 py-2 rounded-xl bg-violet-600/20 border border-violet-500/25 text-violet-300 font-black text-sm hover:bg-violet-600/35 transition-colors"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
};

const Step2 = ({ data, onChange, step1 }) => {
  const [uploadState, setUploadState] = useState('idle');
  const [isDragging, setIsDragging] = useState(false);
  const [hasSavedResume, setHasSavedResume] = useState(false);
  const areas = step1.track === 'mba' ? MBA_AREAS : TECH_AREAS;

  React.useEffect(() => {
    let cancelled = false;
    API.get('/me')
      .then((res) => {
        if (cancelled) return;
        const text = res.data?.user?.resumeText;
        if (text && text.trim().length > 10) {
          setHasSavedResume(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFile = async (file) => {
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadState('error');
      return;
    }
    setUploadState('uploading');
    try {
      const form = new FormData();
      form.append('resume', file);
      await API.post('/upload-resume', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setHasSavedResume(true);
      setUploadState('success');
      onChange('resumeName', file.name);
    } catch {
      setUploadState('error');
    }
  };

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">Strongest Area</p>
          <div className="flex flex-wrap gap-2">
            {areas.map((a) => (
              <Pill
                key={a}
                active={data.strongestArea === a}
                onClick={() => {
                  onChange('strongestArea', a);
                  if (data.weakestArea === a) onChange('weakestArea', '');
                }}
              >
                {a}
              </Pill>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">Area to Improve Most</p>
          <div className="flex flex-wrap gap-2">
            {areas
              .filter((a) => a !== data.strongestArea)
              .map((a) => (
                <Pill
                  key={a}
                  active={data.weakestArea === a}
                  onClick={() => onChange('weakestArea', a)}
                >
                  {a}
                </Pill>
              ))}
          </div>
        </div>
      </div>

      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">Practice Pace</p>
        <div className="grid grid-cols-3 gap-3">
          {SCHEDULES.map((s) => (
            <button
              type="button"
              key={s.id}
              onClick={() => onChange('schedule', s.id)}
              className={`p-3.5 rounded-2xl border text-center transition-all active:scale-95 ${
                data.schedule === s.id
                  ? 'bg-violet-600/20 border-violet-500/40'
                  : 'bg-white/[0.03] border-white/10 hover:border-white/20'
              }`}
            >
              <p className="text-sm font-bold text-white">{s.label}</p>
              <p className="text-[10px] text-gray-500 mt-0.5">{s.sub}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">Session Length</p>
          <div className="flex gap-2">
            {LENGTHS.map((l) => (
              <Pill key={l} active={data.sessionLength === l} onClick={() => onChange('sessionLength', l)}>
                {l} min
              </Pill>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">
            Target Interview Date <span className="text-gray-600 normal-case font-normal">(optional)</span>
          </p>
          <input
            type="date"
            value={data.interviewDate || ''}
            onChange={(e) => onChange('interviewDate', e.target.value)}
            className="bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:border-violet-500/50 outline-none transition-all w-full"
          />
        </div>
      </div>

      {/* Compact Optional Resume Upload */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2.5">
          Resume PDF <span className="text-gray-600 normal-case font-normal">(optional — for tailored questions)</span>
        </p>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFile(e.dataTransfer.files[0]);
          }}
          onClick={() => document.getElementById('onboarding-resume-input')?.click()}
          className={`border-2 border-dashed rounded-2xl p-4 flex items-center justify-between gap-4 cursor-pointer transition-all ${
            isDragging
              ? 'border-violet-500 bg-violet-500/10'
              : uploadState === 'success' || (uploadState === 'idle' && hasSavedResume)
                ? 'border-emerald-500/30 hover:border-emerald-400/50 bg-emerald-500/[0.04]'
                : 'border-white/10 hover:border-violet-500/40 bg-black/20'
          }`}
        >
          <input
            id="onboarding-resume-input"
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files[0])}
          />
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={`material-symbols-outlined text-2xl ${
                uploadState === 'error'
                  ? 'text-rose-400'
                  : uploadState === 'success' || (uploadState === 'idle' && hasSavedResume)
                    ? 'text-emerald-400'
                    : 'text-violet-400'
              }`}
            >
              {uploadState === 'success' || (uploadState === 'idle' && hasSavedResume)
                ? 'check_circle'
                : uploadState === 'error'
                  ? 'error'
                  : 'upload_file'}
            </span>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">
                {uploadState === 'uploading'
                  ? 'Uploading & parsing PDF…'
                  : uploadState === 'success'
                    ? data.resumeName || 'Resume ready for personalized questions'
                    : uploadState === 'error'
                      ? 'Upload failed. Try a valid PDF.'
                      : hasSavedResume
                        ? 'Saved CV on file — Ready for tailored questions'
                        : 'Click or drop your resume PDF (can also upload later)'}
              </p>
              {uploadState === 'idle' && hasSavedResume && (
                <p className="text-[11px] text-emerald-400/80 mt-0.5">
                  Your previously uploaded resume is already linked to your profile.
                </p>
              )}
            </div>
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider text-violet-400 shrink-0">
            {uploadState === 'success' || hasSavedResume ? 'Replace' : 'Browse'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/10">
        <div>
          <p className="text-sm font-bold text-white">Practice Reminders</p>
          <p className="text-xs text-gray-500 mt-0.5">Get nudged when you fall behind schedule</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            className="sr-only peer"
            checked={Boolean(data.notifications)}
            onChange={(e) => onChange('notifications', e.target.checked)}
          />
          <div className="w-12 h-6 rounded-full bg-neutral-800 border border-white/5 peer-checked:bg-violet-600 relative transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-5 after:h-5 after:rounded-full after:bg-gray-400 after:transition-all peer-checked:after:translate-x-[22px] peer-checked:after:bg-white" />
        </label>
      </div>
    </div>
  );
};

const LoadingScreen = () => {
  const [phase, setPhase] = useState(0);
  const messages = [
    'Saving your interview profile…',
    'Matching target companies & focus tracks…',
    'Preparing your personalized dashboard…',
  ];

  React.useEffect(() => {
    const interval = setInterval(() => setPhase((p) => (p + 1) % messages.length), 600);
    return () => clearInterval(interval);
  }, [messages.length]);

  return (
    <div className="fixed inset-0 bg-[#060606] flex flex-col items-center justify-center z-50">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center text-3xl mb-8 mx-auto shadow-2xl shadow-violet-500/30">
          <span aria-hidden="true" className="material-symbols-outlined text-white text-4xl">
            psychology
          </span>
        </div>
        <h2 className="text-2xl font-black text-white mb-3">Building your plan</h2>
        <AnimatePresence mode="wait">
          <motion.p
            key={phase}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="text-gray-400 text-sm mb-10"
          >
            {messages[phase]}
          </motion.p>
        </AnimatePresence>
        <div className="w-64 h-1.5 bg-white/10 rounded-full overflow-hidden mx-auto">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '100%' }}
            transition={{ duration: 1.0, ease: 'easeInOut' }}
            className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400"
          />
        </div>
      </motion.div>
    </div>
  );
};

const Onboarding = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isAddMode = searchParams.get('mode') === 'add';
  const targetDest = location.state?.next || '/dashboard';
  const { setGoal, addGoal } = useUserGoal();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [companyInput, setCompanyInput] = useState('');

  const [step1, setStep1] = useState({
    goalType: null,
    track: 'tech',
    mbaSpecialization: 'marketing',
    targetRole: '',
    experienceLevel: '',
    companies: [],
  });

  const [step2, setStep2] = useState({
    strongestArea: '',
    weakestArea: '',
    schedule: 'Regular',
    sessionLength: '30',
    interviewDate: '',
    resumeName: '',
    notifications: true,
  });

  const update1 = (k, v) => setStep1((p) => ({ ...p, [k]: v }));
  const update2 = (k, v) => setStep2((p) => ({ ...p, [k]: v }));

  const canProceedStep0 =
    Boolean(step1.goalType) &&
    (step1.goalType === 'campus' ||
      step1.goalType === 'exploring' ||
      (Boolean(step1.targetRole.trim()) && Boolean(step1.experienceLevel)));

  const commitPendingCompany = () => {
    const trimmed = companyInput.trim();
    if (!trimmed) return step1.companies;
    const nextCompanies = step1.companies.includes(trimmed)
      ? step1.companies
      : [...step1.companies, trimmed];
    setStep1((p) => ({ ...p, companies: nextCompanies }));
    setCompanyInput('');
    return nextCompanies;
  };

  const handleFinish = async () => {
    const committedCompanies = commitPendingCompany();
    setLoading(true);
    const fullGoal = {
      ...step1,
      companies: committedCompanies,
      ...step2,
      onboardingComplete: true,
    };
    const saveOp = isAddMode ? addGoal(fullGoal) : setGoal(fullGoal);
    await Promise.all([
      saveOp,
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);
    navigate(targetDest, { replace: true });
  };

  const handleSkipAll = async () => {
    if (isAddMode) {
      navigate(targetDest, { replace: true });
      return;
    }
    setLoading(true);
    await setGoal({ goalType: 'exploring', track: 'tech', onboardingComplete: true });
    navigate(targetDest, { replace: true });
  };

  if (loading) return <LoadingScreen />;

  return (
    <div className="min-h-screen bg-[#060606] text-white" style={{ fontFamily: 'Inter, sans-serif' }}>
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-violet-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[10%] right-[-5%] w-[30%] h-[30%] bg-indigo-600/8 blur-[100px] rounded-full" />
      </div>

      {/* Progress bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-white/5">
        <motion.div
          animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          transition={{ duration: 0.35 }}
          className="h-full bg-gradient-to-r from-violet-600 to-cyan-400"
        />
      </div>

      {/* Header */}
      <div className="relative z-10 px-6 pt-8 pb-4 flex items-center gap-4 max-w-5xl mx-auto">
        <div className="w-8 h-8 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center">
          <span aria-hidden="true" className="material-symbols-outlined text-violet-400 text-base">
            psychology
          </span>
        </div>
        <span className="font-black text-white tracking-tight">Mockneto</span>
        <div className="ml-auto flex items-center gap-2">
          {STEPS.map((s, i) => (
            <div
              key={s}
              className={`text-[10px] font-bold uppercase tracking-widest ${
                i === step ? 'text-violet-400' : i < step ? 'text-emerald-400' : 'text-gray-600'
              }`}
            >
              {i < step ? '✓ ' : `${i + 1}. `}
              {s}
              {i < STEPS.length - 1 && <span className="ml-2 text-gray-700">·</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Main content */}
      <div className="relative z-10 px-6 pb-32 max-w-5xl mx-auto flex gap-12">
        <div className="flex-1 min-w-0">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="mb-7 mt-3">
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-violet-400 mb-2">
              {isAddMode ? `Add Prep Goal · Step ${step + 1} of ${STEPS.length}` : `Step ${step + 1} of ${STEPS.length}`}
            </p>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
              {isAddMode && step === 0 ? 'Add Another Goal' : STEPS[step]}
            </h1>
          </motion.div>

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22 }}
            >
              {step === 0 ? (
                <Step1
                  data={step1}
                  onChange={update1}
                  companyInput={companyInput}
                  setCompanyInput={setCompanyInput}
                />
              ) : (
                <Step2 data={step2} onChange={update2} step1={step1} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="w-72 flex-shrink-0 pt-4">
          <LivePreview step1={step1} step2={step2} companyInput={companyInput} />
        </div>
      </div>

      {/* Bottom nav */}
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/5 bg-[#060606]/90 backdrop-blur-xl px-6 py-4 flex items-center justify-between gap-4">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep(0)}
            className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-gray-300 text-sm font-bold hover:bg-white/10 transition-all active:scale-95"
          >
            ← Back
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleSkipAll()}
            className="px-4 py-3 rounded-xl text-sm font-bold text-gray-500 hover:text-gray-200 transition-colors"
          >
            {isAddMode ? 'Cancel' : 'Skip setup →'}
          </button>
        )}

        <div className="flex items-center gap-3 ml-auto">
          {step === 0 ? (
            <button
              type="button"
              onClick={() => {
                commitPendingCompany();
                setStep(1);
              }}
              disabled={!canProceedStep0}
              className="px-8 py-3 rounded-xl bg-violet-600 text-white text-sm font-bold hover:bg-violet-500 active:scale-95 transition-all shadow-lg shadow-violet-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Continue →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleFinish()}
              className="px-8 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-sm font-black hover:opacity-90 active:scale-95 transition-all shadow-xl shadow-violet-500/20"
            >
              {isAddMode ? 'Save & Switch Goal →' : 'Build My Plan →'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
