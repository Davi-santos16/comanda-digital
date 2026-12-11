const STORAGE_KEY_PREFIX = 'tavola:public-table-session:';

function buildStorageKey(slug: string): string {
  return `${STORAGE_KEY_PREFIX}${slug.trim().toLowerCase()}`;
}

export function getStoredTableSession(slug: string): string | null {
  if (typeof window === 'undefined' || !slug.trim()) return null;
  try {
    const token = window.localStorage.getItem(buildStorageKey(slug));
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

export function saveStoredTableSession(slug: string, token: string): void {
  if (typeof window === 'undefined' || !slug.trim() || !token.trim()) return;
  try {
    window.localStorage.setItem(buildStorageKey(slug), token.trim());
  } catch {
    // Modo privado / storage indisponível: mantém sessão apenas em memória
  }
}

export function clearStoredTableSession(slug: string): void {
  if (typeof window === 'undefined' || !slug.trim()) return;
  try {
    window.localStorage.removeItem(buildStorageKey(slug));
  } catch {
    // Ignora falha de acesso ao storage
  }
}
