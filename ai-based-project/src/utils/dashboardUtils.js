// Pure Dashboard calculation, scheduling, notification, and setup-prefill helpers

export function normalizeSessionScore(rawScore) {
  if (typeof rawScore !== 'number' || Number.isNaN(rawScore)) return 0;
  const pct = rawScore <= 10 ? rawScore * 10 : rawScore;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function computeDashboardStats(fullHistory = [], userTotalSessions = 0) {
  const safeHistory = Array.isArray(fullHistory) ? fullHistory : [];
  const totalSessions =
    safeHistory.length > 0 ? safeHistory.length : Number(userTotalSessions) || 0;

  const scores = safeHistory.map((s) => normalizeSessionScore(s?.score));
  const avgScore = scores.length
    ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length)
    : 0;
  const bestScore = scores.length ? Math.max(...scores) : 0;

  return {
    totalSessions,
    avgScore,
    bestScore,
    recentHistory: safeHistory.slice(0, 5),
    latestSession: safeHistory[0] || null,
  };
}

const MODE_META = {
  chat: { label: 'Chat Mock', color: 'bg-violet-500' },
  voice: { label: 'Voice Mock', color: 'bg-indigo-500' },
  video: { label: 'Video Mock', color: 'bg-cyan-500' },
  dsa: { label: 'DSA Coding', color: 'bg-emerald-500' },
};

/**
 * Computes average scores grouped by interview mode/type from real session history.
 */
export function computeSkillBreakdown(fullHistory = []) {
  const safeHistory = Array.isArray(fullHistory) ? fullHistory : [];
  if (safeHistory.length === 0) return [];

  const buckets = new Map();
  for (const session of safeHistory) {
    const rawMode = session?.dsaProblem
      ? 'dsa'
      : String(session?.mode || 'chat').trim().toLowerCase();
    const key = MODE_META[rawMode] ? rawMode : 'chat';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(normalizeSessionScore(session?.score));
  }

  const items = Array.from(buckets.entries()).map(([key, scores]) => {
    const value = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const count = scores.length;
    const meta = MODE_META[key] || { label: key.toUpperCase(), color: 'bg-violet-500' };
    return {
      key,
      label: meta.label,
      color: meta.color,
      value,
      count,
      isWeakest: false,
      trend: `${count} session${count === 1 ? '' : 's'} · ${
        value >= 80 ? 'Strong' : value >= 60 ? 'Solid' : 'Needs focus'
      }`,
    };
  });

  items.sort((a, b) => b.value - a.value);
  if (items.length >= 2) {
    const lowest = items[items.length - 1];
    if (lowest.value < 80) {
      lowest.isWeakest = true;
    }
  }
  return items;
}

const SCHEDULE_CADENCE_DAYS = {
  intensive: 1,
  regular: 2,
  light: 4,
};

function startOfDayMs(dateInput) {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    const [y, m, d] = dateInput.trim().split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function computeScheduleRecommendation({
  schedule = 'Regular',
  latestSession = null,
  interviewDate = '',
  now = new Date(),
} = {}) {
  const key = String(schedule || 'regular').trim().toLowerCase();
  const cadenceDays = SCHEDULE_CADENCE_DAYS[key] || 2;
  const todayMs = startOfDayMs(now);

  let nextLabel = 'Today — Start your baseline';
  let subLabel = `${schedule || 'Regular'} pace`;
  let urgency = 'due'; // 'due' | 'upcoming'

  const lastMs = latestSession?.date ? startOfDayMs(latestSession.date) : null;
  if (lastMs !== null && todayMs !== null) {
    const daysSince = Math.max(0, Math.round((todayMs - lastMs) / 86400000));
    const daysUntilNext = cadenceDays - daysSince;
    if (daysUntilNext <= 0) {
      nextLabel = 'Today — Ready for next drill';
      urgency = 'due';
    } else if (daysUntilNext === 1) {
      nextLabel = 'Tomorrow';
      urgency = 'upcoming';
    } else {
      nextLabel = `In ${daysUntilNext} days`;
      urgency = 'upcoming';
    }
  }

  let interviewCountdown = null;
  if (interviewDate && todayMs !== null) {
    const targetMs = startOfDayMs(interviewDate);
    if (targetMs !== null) {
      const diffDays = Math.round((targetMs - todayMs) / 86400000);
      interviewCountdown =
        diffDays < 0
          ? 'Target date passed'
          : diffDays === 0
            ? 'Today'
            : diffDays === 1
              ? '1 day left'
              : `${diffDays} days left`;
    }
  }

  return {
    nextLabel,
    subLabel,
    urgency,
    interviewCountdown,
  };
}

export function buildDashboardNotifications({
  userData = null,
  goal = {},
  stats = {},
  hasResume = false,
  now = new Date(),
} = {}) {
  const items = [];
  const totalSessions = stats?.totalSessions || 0;
  const scheduleRec = computeScheduleRecommendation({
    schedule: goal?.schedule,
    latestSession: stats?.latestSession,
    interviewDate: goal?.interviewDate,
    now,
  });

  if (!hasResume) {
    items.push({
      id: 'missing-cv',
      title: 'Upload your CV for personalized questions',
      body: 'Chat, Voice, and Video interviews will include questions tailored to your projects.',
      actionLabel: 'Upload CV',
      path: '/profile',
      icon: 'description',
      tone: 'violet',
    });
  }

  if (scheduleRec.interviewCountdown) {
    items.push({
      id: 'interview-date',
      title: `Interview countdown: ${scheduleRec.interviewCountdown}`,
      body: `Target date ${goal.interviewDate}. Stay sharp with a quick simulation.`,
      actionLabel: 'Start Mock',
      path: '/interviewsetup',
      icon: 'event',
      tone: 'amber',
    });
  }

  if (totalSessions === 0 || scheduleRec.urgency === 'due') {
    items.push({
      id: 'schedule-due',
      title: totalSessions === 0 ? 'Kick off your first mock interview' : 'Next practice session is due',
      body:
        totalSessions === 0
          ? 'Run a 15-minute baseline session to unlock readiness metrics.'
          : `${scheduleRec.subLabel} suggests practicing today.`,
      actionLabel: 'Practice Now',
      path: '/interviewsetup',
      icon: 'play_circle',
      tone: 'emerald',
    });
  }

  const streak = userData?.streak?.current || 0;
  if (streak > 0) {
    items.push({
      id: 'streak',
      title: `${streak}-day streak active`,
      body: 'Complete one short drill today to keep your momentum going.',
      actionLabel: 'Continue',
      path: '/interviewsetup',
      icon: 'local_fire_department',
      tone: 'orange',
    });
  }

  return items;
}

const DIFFICULTY_TO_LEVEL = {
  easy: 'entry',
  medium: 'mid',
  hard: 'senior',
};

export function resolveSetupPrefill({ state = null, search = '', goal = null } = {}) {
  const params = new URLSearchParams(search || '');
  const s = state && typeof state === 'object' ? state : {};

  const company = s.company || params.get('company') || '';
  const topic = s.defaultTopic || s.topic || params.get('topic') || '';
  const difficultyRaw = String(s.difficulty || params.get('difficulty') || '').toLowerCase();
  const formatRaw = String(s.format || params.get('format') || '').toLowerCase();
  const fromDashboardCTA = Boolean(s.fromDashboardCTA);

  const mode = ['chat', 'voice', 'video'].includes(formatRaw) ? formatRaw : '';
  const level = DIFFICULTY_TO_LEVEL[difficultyRaw] || '';
  const hasExplicitTopicOrFormat = Boolean(topic || mode || difficultyRaw);

  return {
    company: company || (hasExplicitTopicOrFormat ? goal?.companies?.[0] || 'General Practice' : ''),
    topic,
    level,
    mode,
    fromDashboardCTA,
    shouldJumpToReady: Boolean(fromDashboardCTA || (topic && mode)),
    shouldJumpToModeOnly: Boolean(company && !fromDashboardCTA && !mode),
  };
}
