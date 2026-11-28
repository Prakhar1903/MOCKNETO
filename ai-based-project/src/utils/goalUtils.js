// Pure multi-goal state normalization and transition helpers (safe for Node tests + React context)

export const DEFAULT_GOAL = {
  goalType: null,          // 'job' | 'promotion' | 'switch' | 'campus' | 'exploring'
  track: 'tech',           // 'tech' | 'mba'
  mbaSpecialization: 'marketing',
  targetRole: '',
  experienceLevel: '',     // 'Entry' | 'Mid' | 'Senior' | 'Lead'
  companies: [],           // string[]
  interviewDate: '',
  currentRole: '',
  yearsOfExperience: 0,
  strongestArea: '',
  weakestArea: '',
  schedule: 'Regular',     // 'Light' | 'Regular' | 'Intensive'
  sessionLength: '30',     // '15' | '30' | '45'
  notifications: true,
  onboardingComplete: false,
};

const GOAL_FIELD_KEYS = Object.keys(DEFAULT_GOAL);

export function extractGoalFields(source = {}) {
  const out = {};
  for (const key of GOAL_FIELD_KEYS) {
    if (key in source && source[key] !== undefined) {
      out[key] = source[key];
    }
  }
  return out;
}

export function buildGoalLabel(g = {}) {
  const titlePart =
    g.track === 'mba'
      ? 'MBA Prep'
      : g.goalType === 'campus'
        ? 'Campus Placement'
        : g.targetRole || (g.goalType === 'exploring' ? 'General Prep' : 'Interview Prep');

  const companies = Array.isArray(g.companies) ? g.companies.filter(Boolean) : [];
  if (companies.length > 0) {
    const preview = companies.slice(0, 2).join(', ') + (companies.length > 2 ? ` +${companies.length - 2}` : '');
    return `${titlePart} · ${preview}`;
  }
  if (g.experienceLevel) {
    return `${titlePart} (${g.experienceLevel})`;
  }
  return titlePart;
}

function makeGoalId() {
  return `goal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Normalize single-goal legacy payloads or multi-goal payloads into a consistent state shape
 * while keeping top-level active goal fields intact for existing consumers.
 */
export function normalizeGoalPayload(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  let savedGoals = Array.isArray(input.savedGoals)
    ? input.savedGoals.filter((g) => g && typeof g === 'object')
    : [];

  const hasContent = Boolean(
    input.onboardingComplete ||
      input.goalType ||
      input.targetRole ||
      (Array.isArray(input.companies) && input.companies.length > 0)
  );

  if (savedGoals.length === 0 && hasContent) {
    const seeded = {
      ...DEFAULT_GOAL,
      ...extractGoalFields(input),
      id: input.activeGoalId || 'goal_default',
    };
    seeded.label = input.label || buildGoalLabel(seeded);
    savedGoals = [seeded];
  }

  savedGoals = savedGoals.map((g, idx) => {
    const clean = { ...DEFAULT_GOAL, ...extractGoalFields(g), id: g.id || `goal_${idx + 1}` };
    clean.label = buildGoalLabel(clean);
    return clean;
  });

  if (savedGoals.length === 0) {
    return {
      ...DEFAULT_GOAL,
      activeGoalId: null,
      savedGoals: [],
      onboardingComplete: Boolean(input.onboardingComplete),
    };
  }

  const active =
    savedGoals.find((g) => g.id === input.activeGoalId) || savedGoals[0];

  const onboardingDone =
    typeof input.onboardingComplete === 'boolean'
      ? input.onboardingComplete
      : Boolean(active.onboardingComplete);

  return {
    ...DEFAULT_GOAL,
    ...extractGoalFields(active),
    id: active.id,
    label: active.label,
    onboardingComplete: onboardingDone,
    activeGoalId: active.id,
    savedGoals,
  };
}

export function upsertActiveGoal(currentRaw, patch) {
  const normalized = normalizeGoalPayload(currentRaw);
  const existingList = normalized.savedGoals;

  if (existingList.length === 0) {
    const first = {
      ...DEFAULT_GOAL,
      ...extractGoalFields(patch),
      id: makeGoalId(),
      onboardingComplete: Boolean(patch?.onboardingComplete ?? normalized.onboardingComplete),
    };
    first.label = buildGoalLabel(first);
    return normalizeGoalPayload({
      ...first,
      activeGoalId: first.id,
      savedGoals: [first],
    });
  }

  const targetId = normalized.activeGoalId || existingList[0].id;
  const nextList = existingList.map((g) => {
    if (g.id !== targetId) return g;
    const merged = { ...g, ...extractGoalFields(patch) };
    merged.label = buildGoalLabel(merged);
    return merged;
  });

  const activeUpdated = nextList.find((g) => g.id === targetId) || nextList[0];
  return normalizeGoalPayload({
    ...activeUpdated,
    onboardingComplete:
      typeof patch?.onboardingComplete === 'boolean'
        ? patch.onboardingComplete
        : normalized.onboardingComplete,
    activeGoalId: targetId,
    savedGoals: nextList,
  });
}

export function appendNewGoal(currentRaw, newGoalPatch) {
  const normalized = normalizeGoalPayload(currentRaw);
  const created = {
    ...DEFAULT_GOAL,
    ...extractGoalFields(newGoalPatch),
    id: makeGoalId(),
    onboardingComplete: true,
  };
  created.label = buildGoalLabel(created);

  const nextList = [...normalized.savedGoals, created];
  return normalizeGoalPayload({
    ...created,
    onboardingComplete: true,
    activeGoalId: created.id,
    savedGoals: nextList,
  });
}

export function activateSavedGoal(currentRaw, goalId) {
  const normalized = normalizeGoalPayload(currentRaw);
  const found = normalized.savedGoals.find((g) => g.id === goalId);
  if (!found) return normalized;

  return normalizeGoalPayload({
    ...found,
    onboardingComplete: true,
    activeGoalId: found.id,
    savedGoals: normalized.savedGoals,
  });
}

export function removeSavedGoal(currentRaw, goalId) {
  const normalized = normalizeGoalPayload(currentRaw);
  if (normalized.savedGoals.length <= 1) return normalized;

  const nextList = normalized.savedGoals.filter((g) => g.id !== goalId);
  const nextActive =
    normalized.activeGoalId === goalId
      ? nextList[0]
      : nextList.find((g) => g.id === normalized.activeGoalId) || nextList[0];

  return normalizeGoalPayload({
    ...nextActive,
    onboardingComplete: normalized.onboardingComplete,
    activeGoalId: nextActive.id,
    savedGoals: nextList,
  });
}
