const API_BASE = 'http://localhost:3001/api';

function getHeaders() {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...getHeaders(), ...options.headers },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Auth
export const authApi = {
  login: (username, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  me: () => request('/auth/me'),
  updateProfile: (data) => request('/auth/me', { method: 'PUT', body: JSON.stringify(data) }),
};

// Transactions
export const transactionsApi = {
  create: (data) => request('/transactions', { method: 'POST', body: JSON.stringify(data) }),
  list: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/transactions?${qs}`);
  },
  summary: () => request('/transactions/summary'),
};

// Score & Analytics
export const scoreApi = {
  get: (userId) => request(`/score${userId ? `/${userId}` : ''}`),
  analytics: (userId) => request(`/analytics${userId ? `/${userId}` : ''}`),
};

// Customers (bank employee)
export const customersApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/customers?${qs}`);
  },
  profile: (id) => request(`/customers/${id}`),
  dashboardStats: () => request('/customers/dashboard/stats'),
};

// Loans
export const loansApi = {
  apply: (data) => request('/loans/apply', { method: 'POST', body: JSON.stringify(data) }),
  requests: () => request('/loans/requests'),
  decide: (id, data) => request(`/loans/${id}/decide`, { method: 'POST', body: JSON.stringify(data) }),
  history: (userId) => request(`/loans/history${userId ? `/${userId}` : ''}`),
  eligibility: () => request('/loans/eligibility'),
};

// Chat
export const chatApi = {
  send: (message) => request('/chat', { method: 'POST', body: JSON.stringify({ message }) }),
};

// Alerts
export const alertsApi = {
  list: () => request('/alerts'),
};
