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

export function saveAuthSession(token: string, user: AuthUser): void {
  setCookie(TOKEN_COOKIE_KEY, token, COOKIE_MAX_AGE_SECONDS);
  setCookie(USER_COOKIE_KEY, JSON.stringify(user), COOKIE_MAX_AGE_SECONDS);
}

export function clearAuthSession(): void {
  removeCookie(TOKEN_COOKIE_KEY);
  removeCookie(USER_COOKIE_KEY);
}

export function getStoredAuthUser(): AuthUser | null {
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
  (error) =>
    Promise.reject(
      (error.response && error.response.data) || {
        message: 'Erro de comunicação com o servidor',
      },
    ),
);

export default axiosServices;