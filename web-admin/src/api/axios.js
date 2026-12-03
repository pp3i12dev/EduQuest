import axios from 'axios';

// Producción: configurar VITE_API_URL=https://api.tu-dominio.com/api en frontend.
const api = axios.create({ baseURL: (import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:3000/api')).replace(/\/$/, '') });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
}, error => Promise.reject(error));
// Los errores de transporte de Axios vienen en inglés; no mostrarlos al usuario.
api.interceptors.response.use(response => response, error => {
  if (!error.response) error.message = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
    ? 'El servidor tardó demasiado en responder. Intentá nuevamente.'
    : 'No se pudo conectar con el servidor. Verificá tu conexión.';
  else if (typeof error.response.data?.message !== 'string') error.message = `No se pudo completar la operación (HTTP ${error.response.status}).`;
  return Promise.reject(error);
});
export default api;
