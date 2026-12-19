// Thin fetch wrapper. Auth lives in an HttpOnly cookie, so no tokens are ever stored in JS or localStorage.
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method, credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw Object.assign(new Error(json?.message || 'Something went wrong'), { status: res.status, errors: json?.errors });
  return json?.data;
}
export const fmtErr = (e) => e?.errors ? Object.values(e.errors).flat()[0] || e.message : e?.message || 'Something went wrong';
