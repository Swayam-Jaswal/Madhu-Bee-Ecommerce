// Thin fetch wrapper for the JSON API. Errors always arrive as
// { error: { code, message, details? } } (spec §4) and are thrown as ApiError.

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const GENERIC = 'Something went wrong. Try again.';

async function request(method, path, body, { signal } = {}) {
  let res;
  const file = body instanceof Blob;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': file ? body.type : 'application/json' } : {}),
      },
      body: file ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      "We couldn't reach the server. Check your connection and try again.",
    );
  }

  if (res.status === 204) return null;
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    const e = data?.error;
    if (res.status === 429 && !e)
      throw new ApiError(
        429,
        'RATE_LIMITED',
        'Too many attempts. Please try again in a few minutes.',
      );
    throw new ApiError(res.status, e?.code ?? 'INTERNAL_ERROR', e?.message ?? GENERIC, e?.details);
  }
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, undefined, opts),
  post: (path, body = {}, opts) => request('POST', path, body, opts),
  put: (path, body = {}, opts) => request('PUT', path, body, opts),
  patch: (path, body = {}, opts) => request('PATCH', path, body, opts),
  delete: (path, opts) => request('DELETE', path, undefined, opts),
};
