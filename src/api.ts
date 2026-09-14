import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const saved = localStorage.getItem('erp_logged_in_user');
  if (saved) {
    try {
      const user = JSON.parse(saved);
      if (user && user.token) {
        config.headers.Authorization = `Bearer ${user.token}`;
      } else if (user && user.id) {
        config.headers.Authorization = `Bearer ${user.id}`;
      }
    } catch (e) {
      // parse error
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Network Error:', error);
    if (error.response && error.response.status === 401 && !error.config?.url?.includes('/login')) {
       localStorage.removeItem('erp_logged_in_user');
       window.location.reload();
    }
    return Promise.reject(error);
  }
);

export default api;
