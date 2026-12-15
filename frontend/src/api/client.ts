import type { DataSource, Portfolio } from '../types/portfolio';

/** Empty = same origin (Django serves the built SPA) or the Vite dev proxy. */
export const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
/** "static" skips the API entirely (e.g. GitHub Pages). "auto" tries the API, then falls back. */
const MODE = (import.meta.env.VITE_DATA_SOURCE ?? 'auto') as 'auto' | 'static';
const STATIC_URL = `${import.meta.env.BASE_URL}portfolio.json`;

export interface LoadResult {
  data: Portfolio;
  source: DataSource;
  version?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: ProblemDetail,
  ) {
    super(message);
  }
}

export interface ProblemDetail {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string>;
  retryAfterSeconds?: number;
}

async function fetchJson<T>(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<{ body: T; res: Response }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 5000);
  // Chain an outer signal (e.g. React effect cleanup) to our timeout controller.
  init.signal?.addEventListener('abort', () => controller.abort());
  try {
    const res = await fetch(url, { ...init, signal: controller.signal, headers: { Accept: 'application/json', ...init.headers } });
    const isJson = res.headers.get('content-type')?.includes('json');
    const body = isJson ? await res.json() : undefined;
    if (!res.ok) throw new ApiError(body?.detail ?? `HTTP ${res.status}`, res.status, body);
    if (!isJson) throw new ApiError('Expected JSON', res.status);
    return { body: body as T, res };
  } finally {
    clearTimeout(timer);
  }
}

export async function loadPortfolio(signal?: AbortSignal): Promise<LoadResult> {
  if (MODE !== 'static') {
    try {
      const { body, res } = await fetchJson<Portfolio>(`${API_BASE}/api/portfolio`, { signal, timeoutMs: 3500, cache: 'no-cache' });
      return { data: body, source: 'api', version: res.headers.get('X-Data-Version') ?? undefined };
    } catch (err) {
      if (signal?.aborted) throw err;
      console.info('[portfolio] API unavailable, using static snapshot', err);
    }
  }
  const { body } = await fetchJson<Portfolio>(STATIC_URL, { signal, cache: 'no-cache' });
  return { data: body, source: 'static' };
}

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
  website: string; // honeypot
}

export async function sendContact(payload: ContactPayload): Promise<{ id: string }> {
  const { body } = await fetchJson<{ id: string }>(`${API_BASE}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: 10000,
  });
  return body;
}

export interface ProbeResult {
  status: number;
  ok: boolean;
  clientMs: number;
  serverTime?: string;
  etag?: string;
  body: unknown;
}

/** Raw call used by the live API console: reports timing and headers, never throws on HTTP errors. */
export async function probe(path: string): Promise<ProbeResult> {
  const started = performance.now();
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* non-JSON body is shown verbatim */
  }
  return {
    status: res.status,
    ok: res.ok,
    clientMs: performance.now() - started,
    serverTime: res.headers.get('X-Response-Time') ?? undefined,
    etag: res.headers.get('ETag') ?? undefined,
    body,
  };
}

export function resumeHref(data: Portfolio, source: DataSource, download = false): string | null {
  const r = data.resume;
  if (!r) return null;
  if (r.url) return r.url;
  if (!r.file) return null;
  return source === 'api' ? `${API_BASE}/api/resume${download ? '?download=true' : ''}` : `${import.meta.env.BASE_URL}${r.file}`;
}
