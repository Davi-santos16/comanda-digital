import axios from 'axios';

export const TOKEN_STORAGE_KEY = '@comanda-digital:token';

const axiosServices = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3333',
});

axiosServices.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);

  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

axiosServices.interceptors.response.use(
  (response) => response,
  (error) =>
    Promise.reject(
      (error.response && error.response.data) || {
        message: 'Erro de comunicação com o servidor',
      },
    ),
);

export default axiosServices;