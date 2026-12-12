// Tiny fetch wrapper: throws ApiError carrying the server's field-level messages.
export class ApiError extends Error {
  constructor(message, fields, status) { super(message); this.fields = fields ?? {}; this.status = status; }
}

export async function api(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check that it is running.', {}, 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error?.message ?? `Request failed (${res.status})`, data?.error?.fields, res.status);
  return data;
}
