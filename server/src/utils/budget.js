import { DEFAULT_ALERT_THRESHOLD } from '../constants.js';

/**
 * Classify spend against a monthly budget.
 *  - no_budget: the project has no budget (0), so there is nothing to compare against
 *  - over:      spend is above the budget
 *  - warning:   spend has reached the alert threshold (e.g. 80%) but not exceeded the budget
 *  - ok:        below the threshold
 */
export function getBudgetStatus(spentCents, budgetCents, thresholdPct = DEFAULT_ALERT_THRESHOLD) {
  if (!budgetCents) return 'no_budget';
  if (spentCents > budgetCents) return 'over';
  if ((spentCents / budgetCents) * 100 >= thresholdPct) return 'warning';
  return 'ok';
}

/** Percent of budget used, rounded to one decimal place; null when there is no budget. */
export function budgetUsedPct(spentCents, budgetCents) {
  if (!budgetCents) return null;
  return Math.round((spentCents / budgetCents) * 1000) / 10;
}
