const KEY = 'fw-pending-join-code';

export function stashJoinCodeFromHash(): void {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash.startsWith('join')) return;
  const q = hash.indexOf('?');
  if (q < 0) return;
  const code = new URLSearchParams(hash.slice(q + 1)).get('code');
  if (code?.trim()) {
    sessionStorage.setItem(KEY, code.trim().toUpperCase());
    window.location.hash = '';
  }
}

export function readPendingJoinCode(): string | null {
  const raw = sessionStorage.getItem(KEY);
  return raw?.trim() ? raw : null;
}

export function clearPendingJoinCode(): void {
  sessionStorage.removeItem(KEY);
}