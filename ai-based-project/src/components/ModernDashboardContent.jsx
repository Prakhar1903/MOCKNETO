import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useUserGoal } from '../context/UserGoalContext.jsx';
import ExploreModeContent from './ExploreModeContent.jsx';
import API from '../api';
import {
  computeDashboardStats,
  computeScheduleRecommendation,
  computeSkillBreakdown,
} from '../utils/dashboardUtils.js';

// --- Shared Components & Animations ---

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: [0.23, 1, 0.32, 1], delay },
});

const BentoTile = ({ children, className = '', ...props }) => (
  <motion.div
    {...fadeUp(props.delay || 0)}
    whileHover={{ y: -4 }}
    className={`relative overflow-hidden rounded-[2rem] bg-neutral-900/50 backdrop-blur-xl border border-white/5 hover:border-violet-500/30 hover:shadow-[0_16px_40px_rgba(139,92,246,0.12)] transition-all duration-300 ${className}`}
  >
    {children}
  </motion.div>
);

// --- Sub-components (Tiles) ---

const ActionHeader = ({ userName, totalSessions, goal, latestSession, scheduleRec }) => {
  const navigate = useNavigate();
  const isFirstLogin = totalSessions === 0;
  const lastSessionLabel = latestSession
    ? [
        latestSession.company || latestSession.jobRole || String(latestSession.mode || 'Mock').toUpperCase(),
        latestSession.date ? new Date(latestSession.date).toLocaleDateString() : null,
      ]
        .filter(Boolean)
        .join(' • ')
    : 'Continue Practice';

  return (
    <BentoTile className="col-span-12 md:col-span-8 p-8 flex flex-col justify-center bg-white/5 backdrop-blur-2xl border-white/10 shadow-[0_0_40px_rgba(139,92,246,0.15)] overflow-hidden relative" delay={0.1}>
      <div className="absolute top-0 right-0 w-64 h-64 bg-violet-600/10 blur-[80px] rounded-full -mr-20 -mt-20 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-600/10 blur-[60px] rounded-full -ml-10 -mb-10 pointer-events-none" />
      
      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-4">
            {isFirstLogin ? 'Welcome, ' : 'Ready, '}
            <span className="text-white/40">{userName || 'there'}{!isFirstLogin && '?'}</span>
          </h1>
          <p className="text-gray-400 text-lg mb-8 max-w-md">
            {isFirstLogin 
              ? "Let's kick off your interview preparation journey."
              : "Your next session is ready whenever you are."}
          </p>
          
          <button 
            onClick={() => navigate('/interviewsetup', { state: { fromDashboardCTA: true } })}
            className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-violet-600 text-white font-bold tracking-tight hover:bg-violet-500 active:scale-95 transition-all shadow-xl shadow-violet-500/20 flex flex-col items-center justify-center leading-tight"
          >
            <span>{isFirstLogin ? "Start Today's Session →" : "Start Next Session →"}</span>
            {!isFirstLogin && <span className="text-[10px] text-white/75 font-bold uppercase tracking-widest mt-1">{lastSessionLabel}</span>}
          </button>
        </div>
        
        {goal?.interviewDate ? (
          <div className="flex flex-col gap-1.5 items-start md:items-end bg-black/20 p-4 rounded-2xl border border-white/5 backdrop-blur-md self-start md:self-auto w-full md:w-auto">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Countdown to Interview</span>
            <p className="text-base font-extrabold text-violet-300">
              {scheduleRec?.interviewCountdown || `Target: ${goal.interviewDate}`}
            </p>
            <p className="text-[11px] text-white/45">Target: {goal.interviewDate}</p>
          </div>
        ) : !isFirstLogin ? (
          <div className="flex flex-col gap-1.5 items-start md:items-end bg-black/20 p-4 rounded-2xl border border-white/5 backdrop-blur-md self-start md:self-auto w-full md:w-auto">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Suggested Pace</span>
            <p className="text-sm font-bold text-violet-300">{scheduleRec?.nextLabel || 'Today'}</p>
            <p className="text-[11px] text-white/45">{scheduleRec?.subLabel || 'Regular pace'}</p>
          </div>
        ) : null}
      </div>
    </BentoTile>
  );
};

const ReadinessGauge = ({ readinessScore = 0, hasSessions = false }) => {
  const navigate = useNavigate();
  const displayPct = hasSessions ? Math.max(0, Math.min(100, readinessScore)) : 0;

  return (
    <BentoTile className="col-span-12 md:col-span-4 p-8 flex flex-col items-center justify-center text-center" delay={0.15}>
      <div className="flex flex-col items-center">
        {/* Status Pill */}
        <div className={`mb-4 px-3 py-1 rounded-full border flex items-center gap-1.5 ${hasSessions ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-white/5 border-white/10'}`}>
          <span className={`material-symbols-outlined text-xs font-black ${hasSessions ? 'text-emerald-400' : 'text-gray-400'}`}>
            {hasSessions ? 'north_east' : 'schedule'}
          </span>
          <span className={`text-[10px] font-black uppercase tracking-widest ${hasSessions ? 'text-emerald-400' : 'text-gray-400'}`}>
            {hasSessions ? 'Live Benchmark' : 'Baseline Ready'}
          </span>
        </div>

        <div className="relative w-32 h-32 mb-4">
          <svg className="w-full h-full" viewBox="0 0 100 100">
            <circle className="text-white/5 stroke-current" strokeWidth="8" fill="transparent" r="42" cx="50" cy="50" />
            <motion.circle 
              className="text-violet-500 stroke-current drop-shadow-[0_0_12px_rgba(139,92,246,0.5)]" 
              strokeWidth="8" 
              strokeDasharray="264" 
              initial={{ strokeDashoffset: 264 }}
              animate={{ strokeDashoffset: 264 - (264 * displayPct) / 100 }}
              transition={{ duration: 1.1, ease: "easeOut", delay: 0.25 }}
              strokeLinecap="round" 
              fill="transparent" 
              r="42" 
              cx="50" 
              cy="50" 
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center flex-col">
            <span className="text-3xl font-black text-white">{hasSessions ? `${displayPct}%` : '—'}</span>
          </div>
        </div>
        <span className="text-[10px] font-black uppercase text-gray-500 mb-4 tracking-[0.2em]">Overall Readiness</span>
        
        <button 
          onClick={() => navigate(hasSessions ? '/reports' : '/interviewsetup')}
          className="text-[10px] font-bold text-violet-400 hover:text-white transition-colors flex items-center gap-1 group"
        >
          {hasSessions ? 'View Detailed Reports' : 'Take First Assessment'}
          <span className="material-symbols-outlined text-xs group-hover:translate-x-0.5 transition-transform">arrow_forward</span>
        </button>
      </div>
    </BentoTile>
  );
};

const MicroFeedbackStrip = ({
  streak,
  sessions,
  bestScore = 0,
  hasResume = false,
  onUploadCv,
  cvUploading = false,
  cvStatusMsg = '',
}) => {
  const isFirstLogin = sessions === 0;

  return (
    <motion.div 
      {...fadeUp(0.18)}
      className="col-span-12 flex flex-col items-start gap-2 py-4"
    >
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {isFirstLogin ? (
            <>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold uppercase tracking-widest text-gray-400 backdrop-blur-sm">
                <span className="material-symbols-outlined text-sm">local_fire_department</span>
                0-day streak
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold uppercase tracking-widest text-gray-400 backdrop-blur-sm">
                <span className="material-symbols-outlined text-sm">task_alt</span>
                0 sessions
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold uppercase tracking-widest text-gray-400 backdrop-blur-sm">
                <span className="material-symbols-outlined text-sm">grade</span>
                Average: —
              </div>
            </>
          ) : (
            <>
              {streak > 0 && (
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500/5 border border-orange-500/10 text-[11px] font-bold uppercase tracking-widest text-orange-400 backdrop-blur-sm">
                  <span className="material-symbols-outlined text-sm">local_fire_department</span>
                  {streak}-day streak
                </div>
              )}
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-violet-500/5 border border-violet-500/10 text-[11px] font-bold uppercase tracking-widest text-violet-400 backdrop-blur-sm">
                <span className="material-symbols-outlined text-sm">task_alt</span>
                {sessions} session{sessions === 1 ? '' : 's'}
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/5 border border-amber-500/10 text-[11px] font-bold uppercase tracking-widest text-amber-400 backdrop-blur-sm">
                <span className="material-symbols-outlined text-sm">grade</span>
                Best: {bestScore}%
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onUploadCv}
          disabled={cvUploading}
          className={`flex items-center gap-2 px-4 py-2 rounded-full border text-[11px] font-bold uppercase tracking-widest transition-all ${
            hasResume
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
              : 'bg-violet-600/20 border-violet-500/35 text-violet-200 hover:bg-violet-600/35'
          } disabled:opacity-50`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">
            {cvUploading ? 'hourglass_top' : hasResume ? 'check_circle' : 'upload_file'}
          </span>
          {cvUploading ? 'Uploading CV…' : hasResume ? 'CV Linked · Replace' : 'Upload CV (PDF)'}
        </button>
      </div>

      {cvStatusMsg && (
        <p className="text-[11px] text-emerald-300/90 px-2">{cvStatusMsg}</p>
      )}
      {isFirstLogin && (
        <p className="text-[10px] text-gray-500 px-2 mt-1">Complete your first session to unlock readiness metrics</p>
      )}
    </motion.div>
  );
};

const TodaysMissionWidget = ({ hasResume = false }) => {
  const navigate = useNavigate();
  const { goal } = useUserGoal();
  
  const isMba = goal?.track === 'mba';
  const isCampus = goal?.goalType === 'campus';
  const defaultTopic = isMba ? 'Case & Strategy' : isCampus ? 'Aptitude & DSA' : 'Binary Trees';
  const displayTopic = goal?.weakestArea || defaultTopic;

  return (
    <BentoTile 
      className="col-span-12 md:col-span-6 p-8 border-violet-500/20 shadow-[0_0_30px_rgba(139,92,246,0.1)] group relative overflow-hidden flex flex-col justify-between" 
      delay={0.2}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-violet-500/10 to-transparent pointer-events-none" />
      
      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-4">
          <span className="px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-[10px] font-black uppercase tracking-widest text-violet-400 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[12px]">flag</span> Today's Mission
          </span>
        </div>

        <h3 className="text-2xl font-bold text-white mb-2">{displayTopic}</h3>
        <p className="text-white/60 mb-6 text-sm leading-relaxed">
          {isMba
            ? "A focused business & leadership drill tailored to your MBA prep track."
            : isCampus 
              ? "A focused drill tailored for upcoming campus placement drives."
              : "A quick targeted drill based on your active prep goal."}
        </p>

        <div className="flex flex-wrap items-center gap-4 mb-8">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/40 border border-white/5 text-[10px] font-bold text-white/70 uppercase tracking-widest">
            <span className="material-symbols-outlined text-[14px]">timer</span> 15 MIN
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/40 border border-white/5 text-[10px] font-bold text-white/70 uppercase tracking-widest">
            <span className="material-symbols-outlined text-[14px]">signal_cellular_alt</span> ADAPTIVE
          </div>
          {hasResume && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-300 uppercase tracking-widest">
              <span aria-hidden="true" className="material-symbols-outlined text-[14px]">description</span> CV Linked
            </div>
          )}
        </div>
      </div>

      <button 
        onClick={() => navigate('/interviewsetup', { state: { fromDashboardCTA: true, defaultTopic: displayTopic } })}
        className="w-full py-4 rounded-xl bg-violet-600 text-white font-bold tracking-tight hover:bg-violet-500 shadow-xl shadow-violet-500/20 transition-all active:scale-[0.98] relative z-10 flex items-center justify-center gap-2"
      >
        Start Session <span className="material-symbols-outlined text-lg">arrow_forward</span>
      </button>
    </BentoTile>
  );
};

const DSACodingWidget = () => {
  const navigate = useNavigate();
  return (
    <BentoTile className="col-span-12 md:col-span-6 p-8 border-cyan-500/20 shadow-[0_0_30px_rgba(6,182,212,0.1)] group relative overflow-hidden flex flex-col justify-between" delay={0.22}>
      <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-transparent pointer-events-none" />
      
      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-4">
          <span className="px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-[10px] font-black uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[12px]">code</span> Skill Drill
          </span>
        </div>

        <h3 className="text-2xl font-bold text-white mb-2">DSA Coding Round</h3>
        <p className="text-white/60 mb-6 text-sm leading-relaxed">
          You need to focus on Data Structures and Algorithms. Jump into a coding round with test cases and AI review.
        </p>

        <div className="flex flex-wrap items-center gap-4 mb-8">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/40 border border-white/5 text-[10px] font-bold text-white/70 uppercase tracking-widest">
            <span className="material-symbols-outlined text-[14px]">timer</span> 30 MIN
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/40 border border-white/5 text-[10px] font-bold text-white/70 uppercase tracking-widest">
            <span className="material-symbols-outlined text-[14px]">terminal</span> LIVE EDITOR
          </div>
        </div>
      </div>

      <button 
        onClick={() => navigate('/dsa-round')}
        className="w-full py-4 rounded-xl bg-cyan-600 text-white font-bold tracking-tight hover:bg-cyan-500 shadow-xl shadow-cyan-500/20 transition-all active:scale-[0.98] relative z-10 flex items-center justify-center gap-2"
      >
        Start Coding Round <span className="material-symbols-outlined text-lg">arrow_forward</span>
      </button>
    </BentoTile>
  );
};

const YourFocusAreasWidget = () => {
  const navigate = useNavigate();
  const { goal } = useUserGoal();
  
  const areas = goal?.weakestArea ? [goal.weakestArea, ...(goal?.strongestArea ? [goal.strongestArea] : [])] : ['System Design', 'Behavioral'];

  return (
    <BentoTile className="col-span-12 md:col-span-6 p-8 flex flex-col justify-between" delay={0.25}>
      <div>
        <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500 mb-6">Your Focus Areas</h3>
        <div className="flex flex-col gap-3">
          {areas.map((area, idx) => (
            <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full ${idx === 0 ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'}`} />
                <span className="text-sm font-bold text-white">{area}</span>
              </div>
              <span className={`text-[10px] font-black uppercase tracking-widest ${idx === 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {idx === 0 ? 'High Priority' : 'Maintaining'}
              </span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
        <p className="text-[10px] text-gray-500 font-medium">These are based on your onboarding answers.</p>
        <button onClick={() => navigate('/change-goal')} className="text-[10px] font-bold text-violet-400 hover:text-white transition-colors uppercase tracking-widest flex items-center gap-1">
          Update <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
        </button>
      </div>
    </BentoTile>
  );
};

const buildQuickConfigFromGoal = (goal, hasResume = false) => {
  const levelMap = { entry: 'entry', mid: 'mid', senior: 'senior', lead: 'lead' };
  const rawLvl = String(goal?.experienceLevel || 'mid').toLowerCase();
  const focusRaw = String(goal?.weakestArea || '').toLowerCase();
  const focusArea = focusRaw.includes('system')
    ? 'system-design'
    : focusRaw.includes('behav') || focusRaw.includes('comm')
      ? 'behavioral'
      : 'technical';

  return {
    company: goal?.companies?.[0] || '',
    jobRole: goal?.targetRole || (goal?.track === 'mba' ? 'Management Trainee' : 'Software Engineer'),
    level: levelMap[rawLvl] || 'mid',
    focusArea,
    track: goal?.track || 'tech',
    mbaSpecialization: goal?.mbaSpecialization || 'marketing',
    useResumeQuestions: Boolean(hasResume),
  };
};

const PracticeLab = ({ hasResume = false }) => {
  const navigate = useNavigate();
  const { goal } = useUserGoal();
  const [activeTab, setActiveTab] = useState('Chat');
  
  const modes = [
    { name: 'Chat', icon: 'chat_bubble', path: '/chat-interview', desc: 'AI-driven text interviews with real-time feedback and behavioral analysis.' },
    { name: 'Video', icon: 'videocam', path: '/video-interview', desc: 'Practice facial expressions and body language with our AI video proctor.' },
    { name: 'Voice', icon: 'keyboard_voice', path: '/voice-interview', desc: 'Natural conversation practice with AI speech recognition and tone analysis.' }
  ];

  const current = modes.find(m => m.name === activeTab);
  const quickConfig = buildQuickConfigFromGoal(goal, hasResume);

  return (
    <BentoTile className="col-span-12 md:col-span-6 p-8 flex flex-col bg-neutral-800/60 border-white/10" delay={0.25}>
      <div className="flex items-center justify-between gap-2 mb-6">
        <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Practice Lab</h3>
        <button
          type="button"
          onClick={() => navigate('/interviewsetup', { state: { fromDashboardCTA: true } })}
          className="text-[10px] font-bold uppercase tracking-wider text-violet-400 hover:text-white transition-colors"
        >
          Customize →
        </button>
      </div>
      
      <div className="flex p-1.5 rounded-2xl bg-black/20 border border-white/5 mb-5 w-fit">
        {modes.map((mode) => (
          <button
            key={mode.name}
            onClick={() => setActiveTab(mode.name)}
            className={`relative px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === mode.name ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
          >
            {activeTab === mode.name && (
              <motion.div layoutId="lab-bg" className="absolute inset-0 bg-white/10 rounded-xl" />
            )}
            <span className="relative z-10 flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">{mode.icon}</span>
              {mode.name}
            </span>
          </button>
        ))}
      </div>

      <p className="text-xs text-white/55 mb-5">
        Tailored for <span className="text-white/90 font-semibold">{quickConfig.jobRole}</span>
        {quickConfig.company ? <> at <span className="text-violet-300 font-semibold">{quickConfig.company}</span></> : null}
        {hasResume ? <> <span className="text-emerald-400 font-semibold">&middot; CV linked</span></> : null}
      </p>

      <div className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col h-full justify-end"
          >
            <button 
              onClick={() => navigate(current.path, { state: { config: quickConfig } })}
              className="w-full py-4 rounded-2xl bg-violet-600 text-white font-bold tracking-tight hover:bg-violet-500 shadow-xl shadow-violet-500/10 transition-all active:scale-[0.98]"
            >
              Initialize {activeTab}
            </button>
          </motion.div>
        </AnimatePresence>
      </div>
    </BentoTile>
  );
};

const SkillInsights = ({ skillBreakdown = [], onStartPractice }) => {
  const weakest = skillBreakdown.find((s) => s.isWeakest) || skillBreakdown[skillBreakdown.length - 1];

  return (
    <BentoTile className="col-span-12 md:col-span-6 p-8 flex flex-col justify-between" delay={0.3}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-6">
          <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Mode & Skill Insights</h3>
          {skillBreakdown.length > 0 && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
              Live averages
            </span>
          )}
        </div>

        {skillBreakdown.length === 0 ? (
          <div className="py-10 px-4 rounded-2xl bg-black/20 border border-dashed border-white/10 text-center">
            <span aria-hidden="true" className="material-symbols-outlined text-3xl text-gray-600 mb-3 block">
              insights
            </span>
            <p className="text-sm font-semibold text-white/75 mb-1">No mode breakdown yet</p>
            <p className="text-xs text-gray-500 mb-4 max-w-xs mx-auto">
              Complete a Chat, Voice, Video, or DSA mock to compare your real scores across formats.
            </p>
            <button
              type="button"
              onClick={onStartPractice}
              className="text-xs font-bold text-violet-400 hover:text-white transition-colors"
            >
              Take your first mock →
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {skillBreakdown.map((skill) => (
              <div
                key={skill.key}
                className={`relative py-3.5 px-3 rounded-2xl transition-all ${
                  skill.isWeakest
                    ? 'bg-amber-500/5 border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.05)]'
                    : ''
                }`}
              >
                <div className="flex justify-between items-end mb-2.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-bold text-gray-200">{skill.label}</span>
                    <span className={`text-[10px] font-black uppercase tracking-wider ${skill.isWeakest ? 'text-amber-400' : 'text-gray-500'}`}>
                      {skill.trend}
                    </span>
                  </div>
                  <span className="text-sm font-black text-white">{skill.value}%</span>
                </div>
                <div className="h-2.5 w-full bg-white/5 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    whileInView={{ width: `${skill.value}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, delay: 0.15 }}
                    className={`h-full rounded-full ${
                      skill.isWeakest ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]' : skill.color
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {weakest && (
        <div className="mt-6 pt-5 border-t border-white/5">
          <p className="text-[11px] text-gray-400 font-medium leading-relaxed">
            <span aria-hidden="true" className="material-symbols-outlined text-xs align-bottom mr-1 text-violet-400">
              psychology
            </span>
            {weakest.isWeakest ? (
              <>
                Focus on <span className="text-amber-400 font-bold">{weakest.label}</span> to lift your overall readiness score.
              </>
            ) : (
              <>
                Consistent scores across practiced modes — challenge yourself with harder edge cases.
              </>
            )}
          </p>
        </div>
      )}
    </BentoTile>
  );
};

export const TargetCompaniesWidget = () => {
  const { goal } = useUserGoal();
  const navigate = useNavigate();
  const companies = goal?.companies || [];
  
  return (
    <BentoTile className="col-span-12 md:col-span-6 p-8 flex flex-col justify-between" delay={0.3}>
      <div>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-indigo-400">apartment</span>
          </div>
          <div>
            <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Target Companies</h3>
            <p className="text-sm font-bold text-white">Your placement goals</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mb-6">
          {companies.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => navigate('/interviewsetup', { state: { company: c } })}
              className="px-4 py-2 rounded-xl bg-black/30 hover:bg-indigo-500/15 border border-white/5 hover:border-indigo-400/40 flex items-center gap-2 transition-colors group"
            >
              <span className="text-sm font-bold text-gray-300 group-hover:text-white">{c}</span>
              <span aria-hidden="true" className="material-symbols-outlined text-xs text-gray-500 group-hover:text-indigo-300">
                arrow_outward
              </span>
            </button>
          ))}
          {companies.length === 0 && (
            <p className="text-sm text-gray-500">No companies selected during onboarding.</p>
          )}
        </div>
      </div>
      
      {companies.length > 0 && (
        <button
          type="button"
          onClick={() => navigate('/interviewsetup', { state: { company: companies[0] } })}
          className="w-fit text-[11px] font-bold text-indigo-400 hover:text-white transition-colors flex items-center gap-1 group"
        >
          Practice {companies[0]}-style questions
          <span className="material-symbols-outlined text-sm group-hover:translate-x-1 transition-transform">arrow_forward</span>
        </button>
      )}
    </BentoTile>
  );
};

export const RecommendedScheduleWidget = ({ scheduleRec }) => {
  const { goal } = useUserGoal();
  const navigate = useNavigate();
  const nextLabel = scheduleRec?.nextLabel || 'Today — Start your baseline';
  const subLabel = scheduleRec?.subLabel || `${goal?.schedule || 'Regular'} pace`;
  
  return (
    <BentoTile className="col-span-12 md:col-span-6 p-8 flex flex-col justify-between" delay={0.35}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
              <span className="material-symbols-outlined text-amber-400">calendar_month</span>
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Recommended Schedule</h3>
              <p className="text-sm font-bold text-white">{goal?.schedule || 'Regular'} Pace</p>
            </div>
          </div>
          <button onClick={() => navigate('/profile')} className="text-[10px] font-bold text-violet-400 hover:text-white transition-colors uppercase tracking-widest">
            Edit
          </button>
        </div>
        
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-black/30 border border-white/5">
          <span className="material-symbols-outlined text-gray-400">event_upcoming</span>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-0.5">
              Next Suggested Session &middot; {subLabel}
            </p>
            <p className="text-sm font-bold text-white">{nextLabel}</p>
          </div>
        </div>
      </div>
    </BentoTile>
  );
};

const ProgressTimeline = ({ history, totalSessions = 0, avgScore = 0 }) => {
  const [expandedIdx, setExpandedIdx] = useState(0);
  const navigate = useNavigate();

  const displayTimeline = (history && history.length > 0)
    ? history.map(s => {
        const rawScore = typeof s.score === 'number' ? s.score : 0;
        const normalizedScore = rawScore <= 10 ? rawScore * 10 : rawScore;
        const dateStr = s.date ? (new Date(s.date).toString() === 'Invalid Date' ? s.date : new Date(s.date).toLocaleDateString()) : 'Recent';
        return {
          id: s._id,
          date: dateStr,
          type: String(s.mode || s.track || 'Interview').toUpperCase(),
          title: s.company ? `${s.company} - ${s.jobRole || 'Interview'}` : (s.dsaProblem || 'DSA Problem Challenge'),
          score: normalizedScore,
          feedback: s.studyRecommendations && s.studyRecommendations.length > 0 
            ? s.studyRecommendations 
            : [s.overallFeedback].filter(Boolean),
          isReal: true,
        };
      })
    : [];

  const sessionCount = totalSessions > 0 ? totalSessions : displayTimeline.length;

  if (displayTimeline.length === 0) {
    return (
      <motion.section {...fadeUp(0.4)} className="col-span-12 mt-4 pb-20">
        <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500 mb-4 px-2">Your Progress</h3>
        <div className="p-8 rounded-3xl border border-white/5 border-dashed flex flex-col items-center justify-center text-center bg-black/20">
          <span className="material-symbols-outlined text-4xl text-gray-600 mb-4">timeline</span>
          <p className="text-sm text-gray-400 font-medium max-w-sm">Your progress timeline will appear after your first session.</p>
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section {...fadeUp(0.4)} className="col-span-12 mt-4 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 px-2 gap-4">
        <div>
          <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500 mb-2">Your Progress</h3>
          <div className="text-sm font-bold text-gray-400">{sessionCount} session{sessionCount !== 1 ? 's' : ''} &nbsp;&bull;&nbsp; <span className="text-emerald-400">avg {avgScore}%</span></div>
        </div>
        <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-gray-400 pb-1">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
            <span>Strong (&ge;80%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
            <span>Needs Focus (&lt;80%)</span>
          </div>
        </div>
      </div>
      <div className="relative ml-4 md:ml-8 border-l border-white/10 pl-8 md:pl-12 space-y-12">
        {displayTimeline.map((node, idx) => (
          <div key={idx} className="relative">
            {/* Connector Dot */}
            <div className={`absolute -left-[45px] md:-left-[61px] top-0 w-6 h-6 rounded-full border-4 border-[#060606] z-10 transition-colors duration-500 ${node.score >= 80 ? 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]' : 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]'}`} />
            
            <div 
              onClick={() => setExpandedIdx(expandedIdx === idx ? -1 : idx)}
              className={`group p-6 rounded-[2rem] border transition-all duration-300 cursor-pointer ${expandedIdx === idx ? 'bg-white/[0.03] border-white/10' : 'bg-transparent border-transparent hover:border-white/5 hover:bg-white/[0.01]'}`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 md:gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-violet-400 mb-1.5 block">{node.date} • {node.type}</span>
                    <h4 className="text-xl font-bold text-white group-hover:text-violet-300 transition-colors">{node.title}</h4>
                  </div>
                  <span className={`px-4 py-2 rounded-full text-[9px] font-black uppercase tracking-widest border w-fit ${node.score >= 80 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-amber-500/10 border-amber-500/20 text-amber-400'}`}>
                    {node.score >= 80 ? 'Strong Performance' : 'Needs Improvement'}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-2xl font-black text-white">{node.score}%</p>
                  </div>
                  <span className={`material-symbols-outlined text-gray-500 transition-transform duration-300 ${expandedIdx === idx ? 'rotate-180' : ''}`}>expand_more</span>
                </div>
              </div>

              <AnimatePresence>
                {expandedIdx === idx && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-6 mt-6 border-t border-white/5">
                      <p className="text-xs font-black uppercase tracking-widest text-gray-500 mb-4">AI Feedback</p>
                      <ul className="space-y-3 mb-6">
                        {node.feedback && node.feedback.length > 0 ? (
                          node.feedback.map((f, i) => (
                            <li key={i} className="flex items-start gap-3 text-sm text-gray-300 leading-relaxed">
                              <span className="w-1.5 h-1.5 rounded-full bg-violet-500 mt-1.5 flex-shrink-0" />
                              {f}
                            </li>
                          ))
                        ) : (
                          <li className="text-sm text-gray-400">No specific feedback comments loaded.</li>
                        )}
                      </ul>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          if (node.isReal && node.id) {
                            navigate(`/session/${node.id}`);
                          } else {
                            navigate('/reports');
                          }
                        }}
                        className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white transition-all active:scale-95 shadow-lg shadow-violet-600/25"
                      >
                        {node.isReal ? "Detailed Scorecard" : "View Reports"}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        ))}
      </div>
      {sessionCount > displayTimeline.length && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => navigate('/reports')}
            className="px-6 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 hover:text-white transition-colors"
          >
            View all {sessionCount} sessions →
          </button>
        </div>
      )}
    </motion.section>
  );
};

// --- Main Layout ---

const ModeToggle = ({ mode, setMode }) => (
  <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-black/20 border border-white/5 w-fit">
    {[['guided', 'explore_nearby', 'Guided'], ['explore', 'travel_explore', 'Explore']].map(([id, icon, label]) => (
      <button key={id} onClick={() => setMode(id)}
        className={`relative flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${mode === id ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}>
        {mode === id && (
          <motion.div layoutId="mode-bg" className="absolute inset-0 bg-white/10 rounded-xl" />
        )}
        <span className="material-symbols-outlined text-base relative z-10">{icon}</span>
        <span className="relative z-10">{label}</span>
      </button>
    ))}
  </div>
);

const GoalSwitcher = () => {
  const navigate = useNavigate();
  const { goal, savedGoals, activeGoalId, switchGoal, deleteGoal } = useUserGoal();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeLabel = goal?.label || goal?.targetRole || 'Active Prep Goal';

  return (
    <div ref={containerRef} className="relative z-30">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors text-left"
      >
        <span aria-hidden="true" className="material-symbols-outlined text-base text-violet-400">
          flag
        </span>
        <div className="max-w-[210px] sm:max-w-[280px] truncate">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/40 mr-1.5">Goal:</span>
          <span className="text-xs sm:text-sm font-bold text-white">{activeLabel}</span>
        </div>
        {savedGoals.length > 1 && (
          <span className="px-1.5 py-0.5 rounded-md bg-violet-500/20 text-violet-300 text-[10px] font-black">
            {savedGoals.length}
          </span>
        )}
        <span aria-hidden="true" className={`material-symbols-outlined text-base text-white/50 transition-transform ${open ? 'rotate-180' : ''}`}>
          expand_more
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#0e0e14] border border-white/15 shadow-2xl p-2 backdrop-blur-xl"
          >
            <p className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/35">
              Saved Prep Goals
            </p>
            <div className="space-y-1 max-h-60 overflow-y-auto custom-scrollbar">
              {(savedGoals.length > 0 ? savedGoals : [{ id: activeGoalId || 'default', label: activeLabel, targetRole: goal?.targetRole, weakestArea: goal?.weakestArea }]).map((g) => {
                const isActive = g.id === activeGoalId || savedGoals.length <= 1;
                return (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl transition-colors ${
                      isActive ? 'bg-violet-600/20 border border-violet-500/35' : 'hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        void switchGoal(g.id);
                        setOpen(false);
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                        {isActive && (
                          <span aria-hidden="true" className="material-symbols-outlined text-xs text-emerald-400">
                            check_circle
                          </span>
                        )}
                        <span className="truncate">{g.label || g.targetRole || 'Prep Goal'}</span>
                      </p>
                      {g.weakestArea && (
                        <p className="text-[10px] text-white/45 truncate mt-0.5">
                          Focus: {g.weakestArea}
                        </p>
                      )}
                    </button>

                    {savedGoals.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void deleteGoal(g.id)}
                        aria-label={`Delete goal ${g.label || 'entry'}`}
                        className="p-1 rounded-lg text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-sm">delete</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-white/10 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/change-goal');
                }}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-white/80 flex items-center justify-center gap-1.5"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-sm">edit</span>
                Edit Active
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/onboarding?mode=add');
                }}
                className="px-3 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/30 text-xs font-bold text-violet-200 flex items-center justify-center gap-1.5"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-sm">add</span>
                Add Goal
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const NudgeBanner = ({ onSwitch, onDismiss }) => (
  <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
    className="col-span-12 flex items-center justify-between gap-4 px-6 py-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-2">
    <div className="flex items-center gap-3">
      <span className="material-symbols-outlined text-amber-400">info</span>
      <p className="text-sm text-amber-200">You've been in Explore mode for a few days. Want to get back on track?</p>
    </div>
    <div className="flex items-center gap-3 flex-shrink-0">
      <button onClick={onSwitch} className="text-amber-400 text-xs font-black hover:text-white transition-colors">Switch to Guided →</button>
      <button onClick={onDismiss} className="text-gray-500 hover:text-gray-300 transition-colors">
        <span className="material-symbols-outlined text-base">close</span>
      </button>
    </div>
  </motion.div>
);

export const ModernDashboardContent = ({ className = '' }) => {
  const navigate = useNavigate();
  const [userData, setUserData] = useState(null);
  const [history, setHistory] = useState([]);
  const [cvUploading, setCvUploading] = useState(false);
  const [cvStatusMsg, setCvStatusMsg] = useState('');
  const cvInputRef = useRef(null);
  const { dashboardMode, setDashboardMode, shouldShowNudge, dismissNudge, goal } = useUserGoal();

  useEffect(() => {
    API.get('/me')
      .then(res => setUserData(res.data?.user))
      .catch(err => console.error("Error fetching user", err));

    const token = localStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };
    fetch('/api/interview/history', { credentials: 'include', headers })
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.history)) {
          setHistory(data.history);
        }
      })
      .catch(err => console.error("Error fetching history", err));
  }, []);

  const stats = computeDashboardStats(history, userData?.totalSessions || 0);
  const skillBreakdown = computeSkillBreakdown(history);
  const scheduleRec = computeScheduleRecommendation({
    schedule: goal?.schedule,
    latestSession: stats.latestSession,
    interviewDate: goal?.interviewDate,
  });
  const hasSavedResume = Boolean(userData?.resumeText && userData.resumeText.trim().length > 10);

  const handleCvFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setCvStatusMsg('Please choose a PDF file for your resume.');
      return;
    }
    setCvUploading(true);
    setCvStatusMsg('');
    try {
      const form = new FormData();
      form.append('resume', file);
      await API.post('/upload-resume', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const meRes = await API.get('/me').catch(() => null);
      if (meRes?.data?.user) {
        setUserData(meRes.data.user);
      } else {
        setUserData((prev) => ({ ...(prev || {}), resumeText: 'uploaded-resume-placeholder-text' }));
      }
      window.dispatchEvent(new Event('mockneto-resume-updated'));
      setCvStatusMsg(`Saved "${file.name}" — CV questions enabled across all modes.`);
    } catch {
      setCvStatusMsg('Could not upload CV right now. Please try a valid PDF.');
    } finally {
      setCvUploading(false);
    }
  };

  return (
    <div className={`pt-8 px-4 md:px-6 ${className}`}>
      <input
        ref={cvInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleCvFileChange}
      />

      {/* Mode toggle + Active Goal Switcher */}
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 mb-8">
        <ModeToggle mode={dashboardMode} setMode={setDashboardMode} />
        <GoalSwitcher />
      </div>

      <AnimatePresence mode="wait">
        {dashboardMode === 'guided' ? (
          <motion.main key="guided" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3 }} className="max-w-7xl mx-auto pb-20">
            <div className="grid grid-cols-12 gap-6">
              <ActionHeader
                userName={userData?.UserName}
                totalSessions={stats.totalSessions}
                goal={goal}
                latestSession={stats.latestSession}
                scheduleRec={scheduleRec}
              />
              <ReadinessGauge readinessScore={stats.avgScore} hasSessions={stats.totalSessions > 0} />
              <MicroFeedbackStrip
                streak={userData?.streak?.current || 0}
                sessions={stats.totalSessions}
                bestScore={stats.bestScore}
                hasResume={hasSavedResume}
                onUploadCv={() => cvInputRef.current?.click()}
                cvUploading={cvUploading}
                cvStatusMsg={cvStatusMsg}
              />
              <PracticeLab hasResume={hasSavedResume} />
              {(goal?.weakestArea?.toLowerCase()?.includes('dsa') || goal?.weakestArea?.toLowerCase()?.includes('data structures') || goal?.weakestArea?.toLowerCase()?.includes('algorithms') || goal?.weakestArea?.toLowerCase()?.includes('coding')) ? (
                <DSACodingWidget />
              ) : (
                <TodaysMissionWidget hasResume={hasSavedResume} />
              )}
              <SkillInsights
                skillBreakdown={skillBreakdown}
                onStartPractice={() => navigate('/interviewsetup', { state: { fromDashboardCTA: true } })}
              />
              <YourFocusAreasWidget />
              <TargetCompaniesWidget />
              <RecommendedScheduleWidget scheduleRec={scheduleRec} />
              <ProgressTimeline
                history={stats.recentHistory}
                totalSessions={stats.totalSessions}
                avgScore={stats.avgScore}
              />
            </div>
          </motion.main>
        ) : (
          <motion.div key="explore" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3 }}>
            {shouldShowNudge && (
              <div className="max-w-7xl mx-auto px-0 mb-2">
                <NudgeBanner onSwitch={() => setDashboardMode('guided')} onDismiss={dismissNudge} />
              </div>
            )}
            <ExploreModeContent />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ModernDashboardContent;
