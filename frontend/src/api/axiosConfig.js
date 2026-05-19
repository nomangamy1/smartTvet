import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:8000/api/' });

// Interceptor to handle auto-refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refresh = localStorage.getItem('refreshToken');
      try {
        const { data } = await axios.post('http://localhost:8000/api/auth/token/refresh/', { refresh });
        localStorage.setItem('accessToken', data.access);
        api.defaults.headers.common['Authorization'] = `Bearer ${data.access}`;
        return api(originalRequest);
      } catch (e) {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);
export default api;
