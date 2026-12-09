import test from 'node:test';
import assert from 'node:assert/strict';

const SEVERITY_PENALTIES = {
  critical: 35,
  high: 20,
  medium: 10,
  low: 4,
};

function computeRiskScore(issues = [], { budgetOverrun = false, scheduleConflict = false, durationViolation = false } = {}) {
  let score = 0;

  for (const issue of issues) {
    score += SEVERITY_PENALTIES[issue.severity] ?? 0;
  }

  if (budgetOverrun) score += 20;
  if (scheduleConflict) score += 20;
  if (durationViolation) score += 15;

  return Math.max(0, Math.min(100, score));
}

function getRemainingBudget(totalBudget, allocations = []) {
  const spent = allocations.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  return totalBudget - spent;
}

function hasScheduleOverlap(slots = []) {
  const sorted = [...slots].sort((a, b) => a.startMin - b.startMin);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].startMin < sorted[i - 1].endMin) {
      return true;
    }
  }
  return false;
}

test('computeRiskScore caps at 100 and sums severities', () => {
  const score = computeRiskScore([
    { severity: 'critical' },
    { severity: 'high' },
    { severity: 'medium' },
    { severity: 'low' },
  ]);
  assert.equal(score, 69);

  const capped = computeRiskScore([{ severity: 'critical' }, { severity: 'critical' }, { severity: 'critical' }]);
  assert.equal(capped, 100);
});

test('getRemainingBudget calculates INR balance and detects overspend', () => {
  const remaining = getRemainingBudget(50000, [
    { category: 'Venue', amount: 15000 },
    { category: 'Food', amount: 22000 },
  ]);
  assert.equal(remaining, 13000);
  assert.equal(getRemainingBudget(10000, [{ category: 'Decor', amount: 12500 }]) < 0, true);
});

test('hasScheduleOverlap flags overlapping slots and allows back-to-back slots', () => {
  assert.equal(
    hasScheduleOverlap([
      { startMin: 540, endMin: 660 },
      { startMin: 660, endMin: 720 },
    ]),
    false
  );

  assert.equal(
    hasScheduleOverlap([
      { startMin: 540, endMin: 660 },
      { startMin: 630, endMin: 720 },
    ]),
    true
  );
});