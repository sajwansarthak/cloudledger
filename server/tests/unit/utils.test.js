import { describe, expect, it } from 'vitest';
import { budgetUsedPct, getBudgetStatus } from '../../src/utils/budget.js';
import { fromCents, hasAtMostTwoDecimals, percentChange, toCents } from '../../src/utils/money.js';
import { isValidMonth, monthRange, shiftMonth, toMonth } from '../../src/utils/month.js';

describe('getBudgetStatus', () => {
  it('returns no_budget when the budget is 0', () => {
    expect(getBudgetStatus(500, 0)).toBe('no_budget');
  });

  it('returns ok below the alert threshold', () => {
    expect(getBudgetStatus(79_99, 100_00, 80)).toBe('ok');
  });

  it('returns warning from the threshold up to and including the budget', () => {
    expect(getBudgetStatus(80_00, 100_00, 80)).toBe('warning');
    expect(getBudgetStatus(100_00, 100_00, 80)).toBe('warning');
  });

  it('returns over once spend exceeds the budget', () => {
    expect(getBudgetStatus(100_01, 100_00, 80)).toBe('over');
  });

  it('respects a custom threshold', () => {
    expect(getBudgetStatus(50_00, 100_00, 50)).toBe('warning');
  });
});

describe('budgetUsedPct', () => {
  it('rounds to one decimal place', () => {
    expect(budgetUsedPct(1, 3)).toBe(33.3);
  });

  it('is null without a budget', () => {
    expect(budgetUsedPct(100, 0)).toBeNull();
  });
});

describe('money helpers', () => {
  it('converts dollars to integer cents without float drift', () => {
    expect(toCents(0.29)).toBe(29); // 0.29 * 100 === 28.999999999999996
    expect(toCents(19.99)).toBe(1999);
    expect(fromCents(1999)).toBe(19.99);
  });

  it('sums exactly in cents where dollar floats would not', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(fromCents(toCents(0.1) + toCents(0.2))).toBe(0.3);
  });

  it('detects more than two decimal places', () => {
    expect(hasAtMostTwoDecimals(10.25)).toBe(true);
    expect(hasAtMostTwoDecimals(0.29)).toBe(true);
    expect(hasAtMostTwoDecimals(10.255)).toBe(false);
  });

  it('computes percent change and handles a zero baseline', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(100, 0)).toBeNull();
  });
});

describe('month helpers', () => {
  it('validates the YYYY-MM format', () => {
    expect(isValidMonth('2026-12')).toBe(true);
    expect(isValidMonth('2026-13')).toBe(false);
    expect(isValidMonth('2026-1')).toBe(false);
  });

  it('formats dates in UTC', () => {
    expect(toMonth(new Date(Date.UTC(2026, 0, 31, 23, 59)))).toBe('2026-01');
  });

  it('shifts across year boundaries', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('builds a range ending at the given month, oldest first', () => {
    expect(monthRange('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02']);
  });
});
