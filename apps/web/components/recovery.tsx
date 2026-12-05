"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, message } from "./client";
export function Recovery({ mode }: { mode: string }) {
  const [state, service] = useState<{
    available: boolean;
    verified: boolean;
  } | null>(null);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [token, setToken] = useState(""),
    [note, say] = useState(""),
    [done, finish] = useState(false);
  useEffect(() => {
    if (location.hash) {
      setToken(location.hash.slice(1));
      history.replaceState(null, "", location.pathname);
    }
  }, []);
  useEffect(() => {
    if (mode === "add")
      api("auth/recovery")
        .then(service)
        .catch(() => {});
  }, [mode]);
  if (mode === "add" && state && !state.available)
    return (
      <div className="panel">
        <h2>Account recovery</h2>
        <p>Email delivery is unavailable. Keep your password safe.</p>
      </div>
    );
  const reset = mode === "reset-password",
    verify = mode === "verify-email",
    forgot = mode === "forgot-password";
  return (
    <form
      className="panel fields"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(
            "auth/" +
              (reset
                ? "password/reset"
                : verify
                  ? "email/verify"
                  : forgot
                    ? "password/forgot"
                    : "email/request"),
            reset ? { token, password } : verify ? { token } : { email },
          );
          say(
            reset
              ? "Password changed. Sign in again."
              : verify
                ? "Recovery email verified."
                : forgot
                  ? "If the address is verified, check your inbox."
                  : "Check your inbox for a verification link.",
          );
          finish(true);
        } catch (e) {
          say(message(e));
        }
      }}
    >
      <h2>
        {reset
          ? "Choose a new password"
          : verify
            ? "Verify recovery email"
            : forgot
              ? "Recover your account"
              : state?.verified
                ? "Change verified recovery email"
                : "Add recovery email"}
      </h2>
      {!done && (
        <>
          {reset ? (
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={15}
                maxLength={256}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          ) : (
            !verify && (
              <label>
                Email address
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )
          )}
          <button className="primary">
            {reset
              ? "Reset password"
              : verify
                ? "Confirm address"
                : "Send link"}
          </button>
        </>
      )}
      <p role="status">{note}</p>
      <Link href="/profile">Back to profile →</Link>
    </form>
  );
}
