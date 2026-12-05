const sessionKey = "chess:session";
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
