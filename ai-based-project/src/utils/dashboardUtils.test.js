import test from 'node:test';
import assert from 'node:assert';
import {
  normalizeSessionScore,
  computeDashboardStats,
  computeSkillBreakdown,
  computeScheduleRecommendation,
  buildDashboardNotifications,
  resolveSetupPrefill,
} from './dashboardUtils.js';

test('computeDashboardStats computes stats across all sessions instead of truncating first', () => {
  const fullHistory = [
    { _id: '1', score: 6, mode: 'chat', date: '2026-11-26T10:00:00Z' },
    { _id: '2', score: 7, mode: 'voice', date: '2026-11-25T10:00:00Z' },
    { _id: '3', score: 7, mode: 'chat', date: '2026-11-24T10:00:00Z' },
    { _id: '4', score: 10, mode: 'video', date: '2026-11-23T10:00:00Z' },
    { _id: '5', score: 10, mode: 'chat', date: '2026-11-22T10:00:00Z' },
    { _id: '6', score: 8, mode: 'voice', date: '2026-11-21T10:00:00Z' },
  ];

  assert.strictEqual(normalizeSessionScore(8), 80);
  const stats = computeDashboardStats(fullHistory, 0);
  assert.strictEqual(stats.totalSessions, 6);
  assert.strictEqual(stats.bestScore, 100);
  assert.strictEqual(stats.avgScore, 80);
  assert.strictEqual(stats.recentHistory.length, 5);
});

test('computeSkillBreakdown aggregates real mode scores and flags weakest when below 80%', () => {
  const skills = computeSkillBreakdown([
    { mode: 'chat', score: 9 },
    { mode: 'chat', score: 8 },
    { mode: 'voice', score: 5 },
    { dsaProblem: 'Two Sum', score: 8 },
  ]);

  assert.strictEqual(skills.length, 3);
  const voice = skills.find((s) => s.key === 'voice');
  assert.strictEqual(voice.value, 50);
  assert.strictEqual(voice.isWeakest, true);
  assert.strictEqual(skills.filter((s) => s.isWeakest).length, 1);
});

test('computeScheduleRecommendation computes real next session & interview date countdown', () => {
  const now = new Date(2026, 10, 27, 15, 0, 0); // Nov 27 2026 local
  const recTomorrow = computeScheduleRecommendation({
    schedule: 'Regular',
    latestSession: { date: '2026-11-26T10:00:00' },
    interviewDate: '2026-12-02',
    now,
  });
  assert.strictEqual(recTomorrow.nextLabel, 'Tomorrow');
  assert.strictEqual(recTomorrow.interviewCountdown, '5 days left');

  const recDue = computeScheduleRecommendation({
    schedule: 'Intensive',
    latestSession: { date: '2026-11-25T10:00:00' },
    now,
  });
  assert.strictEqual(recDue.urgency, 'due');
  assert.match(recDue.nextLabel, /^Today/);
});

test('buildDashboardNotifications alerts on missing CV and upcoming interview', () => {
  const items = buildDashboardNotifications({
    userData: { streak: { current: 4 } },
    goal: { schedule: 'Regular', interviewDate: '2026-12-01' },
    stats: { totalSessions: 0, latestSession: null },
    hasResume: false,
    now: new Date(2026, 10, 27, 12, 0, 0),
  });
  assert.ok(items.some((i) => i.id === 'missing-cv'));
  assert.ok(items.some((i) => i.id === 'interview-date'));
  assert.ok(items.some((i) => i.id === 'schedule-due'));
});

test('resolveSetupPrefill parses Explore state, URL params, and Target Company clicks', () => {
  const fromCard = resolveSetupPrefill({
    state: { topic: 'Twitter / Feed Design', difficulty: 'Hard', format: 'Voice' },
    goal: { companies: ['Stripe'] },
  });
  assert.strictEqual(fromCard.mode, 'voice');
  assert.strictEqual(fromCard.level, 'senior');
  assert.strictEqual(fromCard.company, 'Stripe');
  assert.strictEqual(fromCard.shouldJumpToReady, true);

  const fromSurprise = resolveSetupPrefill({
    search: '?topic=Binary+Trees&difficulty=Medium&format=Chat',
    goal: { companies: [] },
  });
  assert.strictEqual(fromSurprise.mode, 'chat');
  assert.strictEqual(fromSurprise.company, 'General Practice');
  assert.strictEqual(fromSurprise.shouldJumpToReady, true);

  const fromCompanyChip = resolveSetupPrefill({
    state: { company: 'Flipkart' },
    goal: { companies: ['Google', 'Flipkart'] },
  });
  assert.strictEqual(fromCompanyChip.company, 'Flipkart');
  assert.strictEqual(fromCompanyChip.shouldJumpToModeOnly, true);
});
