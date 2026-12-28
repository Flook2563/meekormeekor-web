export const API_URL =
  process.env.NEXT_PUBLIC_API_URL !== undefined && process.env.NEXT_PUBLIC_API_URL !== ''
    ? process.env.NEXT_PUBLIC_API_URL
    : typeof window !== 'undefined' && window.location.port === '3000'
      ? 'http://localhost:4000'
      : '';

export const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL !== undefined && process.env.NEXT_PUBLIC_SOCKET_URL !== ''
    ? process.env.NEXT_PUBLIC_SOCKET_URL
    : typeof window !== 'undefined' && window.location.port === '3000'
      ? 'http://localhost:4000'
      : undefined;

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { guestToken?: string | null; adminToken?: string | null } = {}
): Promise<T> {
  const { guestToken, adminToken, headers, ...rest } = options;
  const mergedHeaders: Record<string, string> = {
    ...(rest.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(headers as Record<string, string> | undefined)
  };
  if (guestToken) mergedHeaders['x-guest-token'] = guestToken;
  if (adminToken) mergedHeaders['Authorization'] = `Bearer ${adminToken}`;

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: mergedHeaders,
    credentials: 'include'
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}
