import { MAX_AMOUNT } from './constants.js';

/**
 * Client-side checks that mirror the API's rules, so most mistakes are caught
 * before a request is sent. The server validates again: these are for fast
 * feedback, not for security. Each function returns { field: message } for
 * invalid fields, or an empty object.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validate a money input (string from a form). Returns an error message or null. */
export function amountError(raw, { required = true } = {}) {
  const value = String(raw ?? '').trim();
  if (value === '') return required ? 'Required' : null;
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return 'Enter a positive amount with up to 2 decimals';
  if (Number(value) > MAX_AMOUNT) return `Cannot exceed ${MAX_AMOUNT.toLocaleString('en-US')}`;
  return null;
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
}

export function validateRegister({ name, email, password }) {
  const errors = validateLogin({ email, password });
  if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (password) {
    if (password.length < 8) errors.password = 'Password must be at least 8 characters';
    else if (password.length > 72) errors.password = 'Password must be at most 72 characters';
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
      errors.password = 'Password must contain a letter and a number';
  }
  return errors;
}

export function validateProject({ name, description, monthlyBudget, alertThreshold }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Name is required';
  else if (name.trim().length > 80) errors.name = 'Name must be at most 80 characters';
  if (description.trim().length > 500)
    errors.description = 'Description must be at most 500 characters';

  const budget = amountError(monthlyBudget);
  if (budget) errors.monthlyBudget = budget;

  const threshold = Number(alertThreshold);
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
    errors.alertThreshold = 'Enter a whole number between 1 and 100';
  }
  return errors;
}

export function validateResource({ name, provider, category, service, region }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Name is required';
  else if (name.trim().length > 100) errors.name = 'Name must be at most 100 characters';
  if (!provider) errors.provider = 'Choose a provider';
  if (!category) errors.category = 'Choose a category';
  if (service.trim().length > 60) errors.service = 'Service must be at most 60 characters';
  if (region.trim().length > 40) errors.region = 'Region must be at most 40 characters';
  return errors;
}
