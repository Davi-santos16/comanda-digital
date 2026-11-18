import axios from 'axios';

export const TOKEN_STORAGE_KEY = '@comanda-digital:token';
export const USER_STORAGE_KEY = '@comanda-digital:user';
export const COMPANY_SLUG_STORAGE_KEY = '@comanda-digital:company-slug';

export type UserRole = 'MASTER' | 'ADMIN' | 'WAITER' | 'KITCHEN' | 'CASHIER';

export interface AuthUser {
  id: string;
  companyId?: string | null;
  name: string;
  email: string | null;
  pin: string | null;
  role: UserRole;
  active: boolean;
}

interface JwtPayload {
  sub?: string;
  role?: UserRole;
  companyId?: string | null;
  exp?: number;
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
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export function getStoredAuthUser(): AuthUser | null {
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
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

  const rawUser = sessionStorage.getItem(USER_STORAGE_KEY);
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
    pin: null,
    role: payload.role,
    active: true,
  };
}

export function getDefaultRouteByRole(role: UserRole): string {
  switch (role) {
    case 'MASTER':
      return '/admin/empresas';
    case 'ADMIN':
      return '/empresa/produtos';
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
});

axiosServices.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);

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