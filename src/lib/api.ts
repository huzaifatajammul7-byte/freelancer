const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!API_BASE) return normalized;
  return normalized.startsWith('/api/') || normalized === '/api'
    ? `${API_BASE}${normalized}`
    : normalized;
}

export async function apiFetch<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(resolveApiUrl(url), {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function uploadFileToServer(
  file: File,
  token: string
): Promise<{ name: string; url: string; size: number; mimeType: string }> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File must be smaller than 5 MB.');
  }

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Unable to read file.'));
    reader.readAsDataURL(file);
  });

  const res = await apiFetch<{ file: { name: string; url: string; size: number; mimeType: string } }>(
    '/api/uploads',
    {
      method: 'POST',
      token,
      body: {
        filename: file.name,
        mimeType: file.type,
        base64Data,
      },
    }
  );
  return {
    ...res.file,
    url: resolveApiUrl(res.file.url),
  };
}
