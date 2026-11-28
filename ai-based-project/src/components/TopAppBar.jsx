import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Profile from './Profile.jsx';
import API from '../api.jsx';
import { useUserGoal } from '../context/UserGoalContext.jsx';
import {
  buildDashboardNotifications,
  computeDashboardStats,
} from '../utils/dashboardUtils.js';

const TONE_STYLES = {
  violet: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  orange: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
};

const TopAppBar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { goal } = useUserGoal();
  const [open, setOpen] = useState(false);
  const [userData, setUserData] = useState(null);
  const [history, setHistory] = useState([]);
  const menuRef = useRef(null);

  const isInterviewMode = ['/chat-interview', '/video-interview', '/voice-interview'].includes(location.pathname);

  useEffect(() => {
    if (isInterviewMode) return undefined;
    const token = localStorage.getItem('token');
    if (!token) return undefined;

    let cancelled = false;
    const loadSignals = () => {
      API.get('/me')
        .then((res) => {
          if (!cancelled) setUserData(res.data?.user || null);
        })
        .catch(() => {});

      fetch('/api/interview/history', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && Array.isArray(data?.history)) {
            setHistory(data.history);
          }
        })
        .catch(() => {});
    };

    loadSignals();
    window.addEventListener('mockneto-resume-updated', loadSignals);
    window.addEventListener('user-updated', loadSignals);
    return () => {
      cancelled = true;
      window.removeEventListener('mockneto-resume-updated', loadSignals);
      window.removeEventListener('user-updated', loadSignals);
    };
  }, [isInterviewMode, location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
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

  if (isInterviewMode) return null;

  const hasResume = Boolean(userData?.resumeText && userData.resumeText.trim().length > 10);
  const stats = computeDashboardStats(history, userData?.totalSessions || 0);
  const notifications = buildDashboardNotifications({
    userData,
    goal,
    stats,
    hasResume,
  });

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 flex items-center justify-between px-6 bg-black/40 backdrop-blur-xl border-b border-white/5">
      {/* Left: Logo */}
      <NavLink to="/dashboard" className="flex items-center gap-2 group">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform duration-300">
          <span className="text-sm font-black italic">M</span>
        </div>
        <span className="text-xl font-bold tracking-tight text-white/90" style={{ fontFamily: 'Inter, sans-serif' }}>
          Mockneto
        </span>
      </NavLink>

      {/* Center: Command Palette Hint (Desktop only) */}
      <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-neutral-500 cursor-pointer hover:bg-white/10 transition-colors group"
           onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}>
        <span className="material-symbols-outlined text-[18px]">search</span>
        <span className="text-[11px] font-bold uppercase tracking-widest">Search...</span>
        <div className="flex items-center gap-1 ml-4">
          <span className="px-1.5 py-0.5 rounded bg-black/30 border border-white/10 text-[9px]">CTRL</span>
          <span className="px-1.5 py-0.5 rounded bg-black/30 border border-white/10 text-[9px]">K</span>
        </div>
      </div>

      {/* Right side actions */}
      <div className="flex items-center gap-4">
        <div className="relative" ref={menuRef}>
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={open}
            aria-haspopup="menu"
            className="relative w-9 h-9 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/5 transition-all"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24" }}>notifications</span>
            {notifications.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-violet-400 ring-2 ring-[#060606]" />
            )}
          </motion.button>

          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                role="menu"
                className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-[#101016]/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-3 z-50"
              >
                <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-white/10">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
                    Prep Reminders
                  </span>
                  <span className="text-[10px] font-bold text-violet-300">
                    {notifications.length} active
                  </span>
                </div>

                {notifications.length === 0 ? (
                  <p className="text-xs text-white/50 px-2 py-4 text-center">
                    You are all caught up for today!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpen(false);
                          navigate(item.path);
                        }}
                        className="w-full text-left p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 transition-colors flex items-start gap-3"
                      >
                        <span
                          aria-hidden="true"
                          className={`material-symbols-outlined text-base p-1.5 rounded-lg border shrink-0 ${
                            TONE_STYLES[item.tone] || TONE_STYLES.violet
                          }`}
                        >
                          {item.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white leading-snug">{item.title}</p>
                          <p className="text-[11px] text-white/50 leading-snug mt-0.5">{item.body}</p>
                          <span className="inline-block text-[10px] font-black uppercase tracking-wider text-violet-300 mt-1.5">
                            {item.actionLabel} →
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Profile Dropdown with Logout */}
        <Profile />
      </div>
    </header>
  );
};

export default TopAppBar;
