import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import API from '../api.jsx';
import {
  DEFAULT_GOAL,
  normalizeGoalPayload,
  upsertActiveGoal,
  appendNewGoal,
  activateSavedGoal,
  removeSavedGoal,
} from '../utils/goalUtils.js';

// ─── Storage helpers ──────────────────────────────────────────────────────────

const LS_KEYS = {
  MODE: 'mockneto_dashboard_mode',
  GOAL: 'mockneto_goal',
  FILTERS: 'mockneto_explore_filters',
  BOOKMARKS: 'mockneto_bookmarks',
  EXPLORE_DATES: 'mockneto_explore_dates',
  NUDGE_DISMISSED: 'mockneto_nudge_dismissed',
};

const safeRead = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const safeWrite = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

// ─── Default values ───────────────────────────────────────────────────────────

const DEFAULT_FILTERS = {
  search: '',
  category: 'All',       // 'All' | 'DSA' | 'System Design' | 'Behavioral' | 'Strategy' | 'HR'
  difficulty: 'All',     // 'All' | 'Easy' | 'Medium' | 'Hard'
  format: 'All',         // 'All' | 'Chat' | 'Voice' | 'Video'
  duration: 'All',       // 'All' | '15' | '30' | '45'
  sidebarFilter: null,   // { type: 'company'|'role'|'topic', value: string } | null
};

// ─── Context ──────────────────────────────────────────────────────────────────

const UserGoalContext = createContext(null);

export const UserGoalProvider = ({ children }) => {
  // Dashboard mode
  const [dashboardMode, setDashboardModeState] = useState(
    () => safeRead(LS_KEYS.MODE, 'guided')
  );

  // Goal data (normalized multi-goal shape keeping active goal at top-level)
  const [goal, setGoalState] = useState(
    () => normalizeGoalPayload(safeRead(LS_KEYS.GOAL, DEFAULT_GOAL))
  );

  const persistGoalState = useCallback(async (nextNormalized) => {
    safeWrite(LS_KEYS.GOAL, nextNormalized);
    setGoalState(nextNormalized);

    const storedUser = safeRead('user', null);
    if (storedUser) {
      safeWrite('user', {
        ...storedUser,
        settings: { ...(storedUser.settings || {}), goal: nextNormalized },
      });
    }

    try {
      await API.put('/me', {
        settings: { goal: nextNormalized },
      });
    } catch {
      // localStorage fallback preserved
    }
  }, []);

  // Explore filters
  const [exploreFilters, setExploreFiltersState] = useState(
    () => ({ ...DEFAULT_FILTERS, ...safeRead(LS_KEYS.FILTERS, {}) })
  );

  // Bookmarks (set of card IDs)
  const [bookmarks, setBookmarksState] = useState(
    () => new Set(safeRead(LS_KEYS.BOOKMARKS, []))
  );

  // Nudge state: tracks ISO date strings of days in explore mode
  const [exploreDates, setExploreDatesState] = useState(
    () => safeRead(LS_KEYS.EXPLORE_DATES, [])
  );
  const nudgeDismissed = safeRead(LS_KEYS.NUDGE_DISMISSED, false);

  // ── Hydrate goal from backend on mount ──────────────────────────────────────
  useEffect(() => {
    API.get('/me')
      .then(res => {
        const serverGoal = res.data?.user?.settings?.goal;
        if (serverGoal && typeof serverGoal === 'object') {
          const merged = normalizeGoalPayload({
            ...safeRead(LS_KEYS.GOAL, DEFAULT_GOAL),
            ...serverGoal,
          });
          setGoalState(merged);
          safeWrite(LS_KEYS.GOAL, merged);
          const storedUser = safeRead('user', null);
          if (storedUser) {
            safeWrite('user', {
              ...storedUser,
              settings: { ...(storedUser.settings || {}), goal: merged },
            });
          }
        }
      })
      .catch(() => {
        // Silently fall back to localStorage — no crash
      });
  }, []);

  // ── Track explore mode usage for nudge ──────────────────────────────────────
  useEffect(() => {
    if (dashboardMode === 'explore') {
      const today = new Date().toISOString().split('T')[0];
      setExploreDatesState(prev => {
        if (prev.includes(today)) return prev;
        const updated = [...prev, today];
        safeWrite(LS_KEYS.EXPLORE_DATES, updated);
        return updated;
      });
    }
  }, [dashboardMode]);

  // ── Computed: should show nudge ──────────────────────────────────────────────
  const shouldShowNudge =
    dashboardMode === 'explore' &&
    !nudgeDismissed &&
    exploreDates.length >= 3;

  // ─── Actions ──────────────────────────────────────────────────────────────

  const setDashboardMode = useCallback((mode) => {
    setDashboardModeState(mode);
    safeWrite(LS_KEYS.MODE, mode);
  }, []);

  const setGoal = useCallback(async (patch) => {
    const current = safeRead(LS_KEYS.GOAL, DEFAULT_GOAL);
    const next = upsertActiveGoal(current, patch);
    await persistGoalState(next);
  }, [persistGoalState]);

  const addGoal = useCallback(async (newGoalPatch) => {
    const current = safeRead(LS_KEYS.GOAL, DEFAULT_GOAL);
    const next = appendNewGoal(current, newGoalPatch);
    await persistGoalState(next);
  }, [persistGoalState]);

  const switchGoal = useCallback(async (goalId) => {
    const current = safeRead(LS_KEYS.GOAL, DEFAULT_GOAL);
    const next = activateSavedGoal(current, goalId);
    await persistGoalState(next);
  }, [persistGoalState]);

  const deleteGoal = useCallback(async (goalId) => {
    const current = safeRead(LS_KEYS.GOAL, DEFAULT_GOAL);
    const next = removeSavedGoal(current, goalId);
    await persistGoalState(next);
  }, [persistGoalState]);

  const setExploreFilters = useCallback((patch) => {
    setExploreFiltersState(prev => {
      const updated = { ...prev, ...patch };
      safeWrite(LS_KEYS.FILTERS, updated);
      return updated;
    });
  }, []);

  const resetExploreFilters = useCallback(() => {
    setExploreFiltersState(DEFAULT_FILTERS);
    safeWrite(LS_KEYS.FILTERS, DEFAULT_FILTERS);
  }, []);

  const toggleBookmark = useCallback((cardId) => {
    setBookmarksState(prev => {
      const next = new Set(prev);
      if (next.has(cardId)) {
        next.delete(cardId);
      } else {
        next.add(cardId);
      }
      safeWrite(LS_KEYS.BOOKMARKS, [...next]);
      return next;
    });
  }, []);

  const dismissNudge = useCallback(() => {
    safeWrite(LS_KEYS.NUDGE_DISMISSED, true);
    // Force re-render by re-checking — the nudgeDismissed is read inline,
    // so we trigger a mode "ping" to cause re-render
    setDashboardModeState(m => m);
  }, []);

  const clearOnboarding = useCallback(() => {
    // Used by "Re-run Full Onboarding" in Settings
    const cleaned = normalizeGoalPayload({
      ...safeRead(LS_KEYS.GOAL, DEFAULT_GOAL),
      onboardingComplete: false,
    });
    void persistGoalState(cleaned);
  }, [persistGoalState]);

  const value = {
    // Mode
    dashboardMode,
    setDashboardMode,
    // Multi-Goal State & Actions
    goal,
    savedGoals: goal.savedGoals || [],
    activeGoalId: goal.activeGoalId || null,
    setGoal,
    addGoal,
    switchGoal,
    deleteGoal,
    // Explore filters
    exploreFilters,
    setExploreFilters,
    resetExploreFilters,
    // Bookmarks
    bookmarks,
    toggleBookmark,
    // Nudge
    shouldShowNudge,
    dismissNudge,
    // Utilities
    clearOnboarding,
  };

  return (
    <UserGoalContext.Provider value={value}>
      {children}
    </UserGoalContext.Provider>
  );
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export const useUserGoal = () => {
  const ctx = useContext(UserGoalContext);
  if (!ctx) {
    throw new Error('useUserGoal must be used inside <UserGoalProvider>');
  }
  return ctx;
};

export default UserGoalContext;
