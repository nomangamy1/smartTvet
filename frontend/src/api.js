import axios from 'axios';

const API_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  // Prevent malformed headers like: Authorization: Bearer null/undefined
  if (typeof token === 'string' && token.trim().length > 0) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    delete config.headers.Authorization;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;

      const refresh = localStorage.getItem('refresh_token');
      if (typeof refresh !== 'string' || refresh.trim().length === 0) {
        localStorage.clear();
        if (window.location.pathname !== "/login") window.location.href = "/login";
        return Promise.reject(error);
      }

      try {
        const res = await axios.post(`${API_URL}/api/auth/token/refresh/`, { refresh });
        localStorage.setItem('access_token', res.data.access);
        original.headers.Authorization = `Bearer ${res.data.access}`;
        return api(original);
      } catch (err) {
        localStorage.clear();
        if (window.location.pathname !== "/login") window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

// This is what the Principal pages were looking for
export const authApi = {
  login: (email, password) => api.post('/auth/login/', { email, password }),
  logout: (refresh) => api.post('/auth/logout/', { refresh }),
  me: () => api.get('/auth/me/'),
  changePassword: (data) => api.post('/auth/change-password/', data),
  auditLogs: () => api.get('/auth/audit-logs/'),
  getSummary: () => api.get('/auth/dashboard/summary/'),
};

export default api;
