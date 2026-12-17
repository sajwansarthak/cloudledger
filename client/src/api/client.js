/**
 * Thin wrapper around fetch for the CloudLedger API.
 *  - sends and parses JSON
 *  - includes the session cookie
 *  - turns error responses into ApiError, which carries the HTTP status and the
 *    server's field-level validation details
 */
const API_BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`;

export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  /** Server validation errors as { fieldName: message }, keeping the first per field. */
  get fieldErrors() {
    const errors = {};
    for (const { field, message } of this.details) {
      if (field && !errors[field]) errors[field] = message;
    }
    return errors;
  }
}

let handleUnauthorized = null;

/** Register a callback for 401s, so an expired session signs the user out everywhere. */
export function onUnauthorized(callback) {
  handleUnauthorized = callback;
  return () => {
    if (handleUnauthorized === callback) handleUnauthorized = null;
  };
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      signal,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error?.message ?? `Request failed with status ${response.status}`;
    const error = new ApiError(response.status, message, data?.error?.details ?? []);
    if (response.status === 401) handleUnauthorized?.(path);
    throw error;
  }
  return data;
}

export async function requestBlob(path) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { credentials: 'include' });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = data?.error?.message ?? `Request failed with status ${response.status}`;
    const error = new ApiError(response.status, message, data?.error?.details ?? []);
    if (response.status === 401) handleUnauthorized?.(path);
    throw error;
  }

  const filename =
    response.headers.get('Content-Disposition')?.match(/filename="?([^";]+)"?/i)?.[1] ??
    'cost-history.csv';
  return { blob: await response.blob(), filename };
}
