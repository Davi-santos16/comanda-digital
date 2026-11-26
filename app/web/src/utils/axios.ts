import axios from 'axios';

export const TOKEN_COOKIE_KEY = 'comanda_digital_token';
export const USER_COOKIE_KEY = 'comanda_digital_user';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 dias

export type UserRole = 'MASTER' | 'ADMIN' | 'WAITER' | 'KITCHEN' | 'CASHIER';

export interface AuthUser {
  id: string;
  companyId?: string | null;
  name: string;
  email: string | null;
  role: UserRole;
  active: boolean;
}

interface JwtPayload {
  sub?: string;
  role?: UserRole;
  companyId?: string | null;
  exp?: number;
}

function setCookie(name: string, value: string, maxAgeSeconds: number): void {
  const encoded = encodeURIComponent(value);
  document.cookie = `${name}=${encoded}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Lax`;
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;

  const cookies = document.cookie.split('; ');
  const prefix = `${name}=`;

  for (const cookie of cookies) {
    if (cookie.startsWith(prefix)) {
      return decodeURIComponent(cookie.slice(prefix.length));
    }
  }

  return null;
}

function removeCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
}

function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );

    return JSON.parse(jsonPayload) as JwtPayload;
  } catch {
    return null;
  }
}

const authSessionClearedListeners = new Set<() => void>();

export function onAuthSessionCleared(listener: () => void): () => void {
  authSessionClearedListeners.add(listener);
  return () => {
    authSessionClearedListeners.delete(listener);
  };
}

function getValidatedTokenAndPayload(): {
  token: string;
  payload: JwtPayload & { sub: string; role: UserRole };
} | null {
  const token = getCookie(TOKEN_COOKIE_KEY);
  if (!token) return null;

  const payload = decodeJwtPayload(token);
  if (!payload || !payload.role || !payload.sub) {
    clearAuthSession();
    return null;
  }

  if (payload.exp && payload.exp * 1000 < Date.now()) {
    clearAuthSession();
    return null;
  }

  return {
    token,
    payload: {
      ...payload,
      sub: payload.sub,
      role: payload.role,
    },
  };
}

export function getAuthToken(): string | null {
  const validated = getValidatedTokenAndPayload();
  return validated ? validated.token : null;
}

export function saveAuthSession(token: string, user: AuthUser): void {
  setCookie(TOKEN_COOKIE_KEY, token, COOKIE_MAX_AGE_SECONDS);
  setCookie(USER_COOKIE_KEY, JSON.stringify(user), COOKIE_MAX_AGE_SECONDS);
}

export function clearAuthSession(): void {
  removeCookie(TOKEN_COOKIE_KEY);
  removeCookie(USER_COOKIE_KEY);
  authSessionClearedListeners.forEach((listener) => listener());
}

export function getStoredAuthUser(): AuthUser | null {
  const validated = getValidatedTokenAndPayload();
  if (!validated) return null;

  const { payload } = validated;
  const rawUser = getCookie(USER_COOKIE_KEY);
  if (rawUser) {
    try {
      const parsedUser = JSON.parse(rawUser) as AuthUser;
      return {
        ...parsedUser,
        id: payload.sub,
        role: payload.role,
        companyId: payload.companyId ?? parsedUser.companyId ?? null,
      };
    } catch {
      // Fallback to payload info if user JSON is invalid
    }
  }

  return {
    id: payload.sub,
    companyId: payload.companyId ?? null,
    name: payload.role,
    email: null,
    role: payload.role,
    active: true,
  };
}

export function getDefaultRouteByRole(role: UserRole): string {
  switch (role) {
    case 'MASTER':
      return '/admin/empresas';
    case 'ADMIN':
      return '/empresa/dashboard';
    case 'WAITER':
      return '/garcom/mesas';
    case 'KITCHEN':
      return '/cozinha';
    case 'CASHIER':
      return '/caixa';
  }
}

export interface ApiError {
  message?: string;
  statusCode?: number;
  issues?: Array<{ path: string; message: string }>;
}

const axiosServices = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3333',
  withCredentials: true,
});

axiosServices.interceptors.request.use((config) => {
  const token = getCookie(TOKEN_COOKIE_KEY);

  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

axiosServices.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const requestUrl = String(error.config?.url || '');
      if (!requestUrl.includes('/sessions')) {
        clearAuthSession();
        if (
          typeof window !== 'undefined' &&
          window.location.pathname !== '/auth/login'
        ) {
          window.location.replace('/auth/login');
        }
      }
    }

    const statusCode = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    const responseData = axios.isAxiosError(error)
      ? (error.response?.data as Record<string, unknown> | undefined)
      : undefined;

    return Promise.reject({
      message: 'Erro de comunicação com o servidor',
      ...responseData,
      statusCode,
    });
  },
);

export default axiosServices;