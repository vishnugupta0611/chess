const sessionKey = "chess:session";
export function newId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const h = Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
export function sessionToken() { return typeof window === "undefined" ? "" : localStorage.getItem(sessionKey) || ""; }
export async function api<T = any>(
  path: string,
  body?: unknown,
  method?: string,
): Promise<T> {
  let response: Response;
  const token = sessionToken();
  try { response = await fetch("/api/v1/" + path, {
    method: method || (body === undefined ? "GET" : "POST"),
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  }); } catch { throw new Error("Can’t connect right now. Please check your connection and try again."); }
  const data = await response
    .json()
    .catch(() => ({ error: "Chess server unavailable." }));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  if (typeof data.sessionToken === "string") localStorage.setItem(sessionKey, data.sessionToken);
  if (path === "auth/logout" || (path === "account" && method === "DELETE")) localStorage.removeItem(sessionKey);
  return data;
}
export async function guest() {
  return api("auth/guest", {});
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : "Please try again.";
}
