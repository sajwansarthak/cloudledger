import { describe, expect, it } from 'vitest';
import { niceTicks } from './chart.js';
import {
  formatAxisCurrency,
  formatChange,
  formatCurrency,
  formatMonth,
  formatMonthAbbrev,
} from './format.js';
import { shiftMonth } from './month.js';
import { amountError, validateProject, validateRegister, validateResource } from './validation.js';

describe('format', () => {
  it('formats US dollars', () => {
    expect(formatCurrency(1791.5)).toBe('$1,791.50');
    expect(formatCurrency(null)).toBe('$0.00');
  });

  it('formats axis ticks in full below 10,000 and compact above', () => {
    expect(formatAxisCurrency(2000, 5000)).toBe('$2,000');
    expect(formatAxisCurrency(20000, 50000)).toBe('$20K');
  });

  it('formats signed change with a real minus sign', () => {
    expect(formatChange(12.5)).toBe('+12.5%');
    expect(formatChange(-3)).toBe('−3%');
    expect(formatChange(0)).toBe('0%');
    expect(formatChange(null)).toBeNull();
  });

  it('formats months without timezone drift', () => {
    expect(formatMonth('2026-01')).toBe('January 2026');
    expect(formatMonth('2026-12', 'short')).toBe('Dec 2026');
    expect(formatMonthAbbrev('2026-07')).toBe('Jul');
  });
});

describe('month', () => {
  it('shifts across year boundaries', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });
});

describe('niceTicks', () => {
  it('produces round steps that cover the maximum', () => {
    expect(niceTicks(4212)).toEqual([0, 1000, 2000, 3000, 4000, 5000]);
    expect(niceTicks(2160)).toEqual([0, 500, 1000, 1500, 2000, 2500]);
    expect(niceTicks(87)).toEqual([0, 20, 40, 60, 80, 100]);
  });

  it('falls back to a default scale when there is no data', () => {
    expect(niceTicks(0)).toEqual([0, 25, 50, 75, 100]);
  });
});

describe('amountError', () => {
  it('accepts whole numbers and up to two decimals', () => {
    expect(amountError('0')).toBeNull();
    expect(amountError('19.99')).toBeNull();
    expect(amountError(' 42 ')).toBeNull();
  });

  it('rejects negatives, text, extra decimals and huge values', () => {
    expect(amountError('-1')).toMatch(/positive/);
    expect(amountError('abc')).toMatch(/positive/);
    expect(amountError('1.234')).toMatch(/2 decimals/);
    expect(amountError('99999999')).toMatch(/Cannot exceed/);
  });

  it('treats empty as missing only when required', () => {
    expect(amountError('')).toBe('Required');
    expect(amountError('', { required: false })).toBeNull();
  });
});

describe('form validation', () => {
  it('validates a project', () => {
    expect(
      validateProject({
        name: 'Shop',
        description: '',
        monthlyBudget: '100',
        alertThreshold: '80',
      }),
    ).toEqual({});
    expect(
      validateProject({ name: ' ', description: '', monthlyBudget: '', alertThreshold: '120' }),
    ).toEqual({
      name: 'Name is required',
      monthlyBudget: 'Required',
      alertThreshold: 'Enter a whole number between 1 and 100',
    });
  });

  it('validates registration password rules', () => {
    const base = { name: 'Ada', email: 'ada@example.com' };
    expect(validateRegister({ ...base, password: 'password1' })).toEqual({});
    expect(validateRegister({ ...base, password: 'password' }).password).toMatch(
      /letter and a number/,
    );
    expect(validateRegister({ ...base, email: 'nope', password: 'password1' }).email).toMatch(
      /valid email/,
    );
  });

  it('requires provider and category for a resource', () => {
    const errors = validateResource({
      name: 'db',
      provider: '',
      category: '',
      service: '',
      region: '',
    });
    expect(Object.keys(errors)).toEqual(['provider', 'category']);
  });
});
