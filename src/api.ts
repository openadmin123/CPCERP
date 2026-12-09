import axios from 'axios';

export const reportClientError = (
  source: string,
  message: string,
  details: { stack?: string; url?: string; method?: string; status?: number } = {}
) => {
  try {
    const saved = localStorage.getItem('erp_logged_in_user');
    const user = saved ? JSON.parse(saved) : null;
    const token = user?.token || user?.id;
    if (!token) return;

    void fetch('/api/errors', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        source: source.slice(0, 80),
        message: message.slice(0, 1000),
        stack: details.stack?.slice(0, 4000),
        url: details.url?.slice(0, 300),
        method: details.method?.slice(0, 20),
        status: details.status
      }),
      keepalive: true
    }).catch(() => {});
  } catch {
    // Error reporting must not interfere with the original application error.
  }
};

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
    reportClientError('api', error.message || 'API request failed', {
      stack: error.stack,
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status
    });
    if (error.response && error.response.status === 401 && !error.config?.url?.includes('/login')) {
       localStorage.removeItem('erp_logged_in_user');
       window.location.reload();
    }
    return Promise.reject(error);
  }
);

export default api;
