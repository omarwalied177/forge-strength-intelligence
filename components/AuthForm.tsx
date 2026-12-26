"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn, signUp, type ActionState } from "@/lib/actions";

export function AuthForm({ mode }: { mode: "in" | "up" }) {
  const action = mode === "in" ? signIn : signUp;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);

  return (
    <div className="auth">
      <div className="wordmark"><b>FORGE</b><span>AI</span></div>
      <div>
        <h1>{mode === "in" ? "Sign in" : "Create your account"}</h1>
        <p style={{ marginTop: 8 }}>
          {mode === "in"
            ? "Your training history, analytics and coaching live behind this door."
            : "One account, your own data. Everything on the dashboard is computed from the sets you log."}
        </p>
      </div>
      <form action={formAction}>
        {mode === "up" && (
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" autoComplete="name" required />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={8} required />
        </div>
        {state?.error && <p className="error">{state.error}</p>}
        <button className="btn btn-ember" type="submit" disabled={pending}>
          {pending ? "Working..." : mode === "in" ? "Sign in" : "Create account"}
        </button>
      </form>
      <p className="note">
        {mode === "in" ? (
          <>No account yet? <Link href="/signup" style={{ color: "var(--ink)" }}>Create one</Link>.</>
        ) : (
          <>Already training here? <Link href="/login" style={{ color: "var(--ink)" }}>Sign in</Link>.</>
        )}
      </p>
    </div>
  );
}
