"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const input =
  "w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-ink placeholder:text-muted/60 outline-none focus:border-mint";

export default function LoginPage() {
  const supabase = createClient();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { first_name: firstName, last_name: lastName } },
        });
        if (signUpError) throw signUpError;

        // No session means we are not logged in yet, so log in right away
        if (!data.session) {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (signInError) {
            throw new Error(
              "Account created, but Supabase still requires email confirmation. Turn off 'Confirm email' in Supabase, then log in."
            );
          }
        }

        // Save the name in the profiles table
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from("profiles")
            .upsert({ id: user.id, first_name: firstName, last_name: lastName });
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
      }

      // Full page load so the server sees the new login cookie
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-mint to-accent" />
          <span className="font-display text-2xl font-bold">DoseDrill</span>
        </div>

        <h1 className="font-display text-2xl font-bold">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mb-6 mt-1 text-muted">
          {mode === "login"
            ? "Log in to continue your drills."
            : "Sign up to start practicing."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="grid grid-cols-2 gap-3">
              <input className={input} placeholder="First name" value={firstName}
                onChange={(e) => setFirstName(e.target.value)} required />
              <input className={input} placeholder="Last name" value={lastName}
                onChange={(e) => setLastName(e.target.value)} required />
            </div>
          )}
          <input className={input} type="email" placeholder="Email" value={email}
            onChange={(e) => setEmail(e.target.value)} required />
          <input className={input} type="password" placeholder="Password (min 6 characters)"
            value={password} onChange={(e) => setPassword(e.target.value)}
            minLength={6} required />

          {error && <p className="text-sm text-gold">{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Please wait..." : mode === "login" ? "Log in" : "Sign up"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          {mode === "login" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            className="font-semibold text-mint hover:underline"
            onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}
          >
            {mode === "login" ? "Create an account" : "Log in"}
          </button>
        </p>
      </div>
    </main>
  );
}