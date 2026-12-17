import { request, requestBlob } from './client.js';

const withMonth = (month) => (month ? `?month=${encodeURIComponent(month)}` : '');

export const authApi = {
  me: () => request('/auth/me'),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (details) => request('/auth/register', { method: 'POST', body: details }),
  logout: () => request('/auth/logout', { method: 'POST' }),
};

export const dashboardApi = {
  get: (month) => request(`/dashboard${withMonth(month)}`),
};

export const projectsApi = {
  list: (month) => request(`/projects${withMonth(month)}`),
  get: (id, month) => request(`/projects/${id}${withMonth(month)}`),
  create: (data) => request('/projects', { method: 'POST', body: data }),
  update: (id, data) => request(`/projects/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
};

export const resourcesApi = {
  list: (projectId, month) => request(`/projects/${projectId}/resources${withMonth(month)}`),
  create: (projectId, data) =>
    request(`/projects/${projectId}/resources`, { method: 'POST', body: data }),
  update: (id, data) => request(`/resources/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/resources/${id}`, { method: 'DELETE' }),
  history: (id) => request(`/resources/${id}/costs`),
  exportHistory: (id) => requestBlob(`/resources/${id}/costs/export`),
};

export const costsApi = {
  saveMonth: (projectId, month, entries) =>
    request(`/projects/${projectId}/costs`, { method: 'PUT', body: { month, entries } }),
  remove: (id) => request(`/costs/${id}`, { method: 'DELETE' }),
};
