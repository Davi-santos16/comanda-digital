import axios from 'axios';

export interface PublicApiError {
  message: string;
  statusCode?: number;
}

const publicAxios = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3333',
  withCredentials: false,
});

publicAxios.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const statusCode = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    const responseData = axios.isAxiosError(error)
      ? (error.response?.data as Record<string, unknown> | undefined)
      : undefined;

    const message =
      typeof responseData?.message === 'string' && responseData.message.trim()
        ? responseData.message
        : 'Não foi possível carregar os dados agora. Tente novamente.';

    const normalized: PublicApiError = {
      message,
      statusCode,
    };

    return Promise.reject(normalized);
  },
);

export default publicAxios;
