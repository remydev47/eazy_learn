"use client";

import { useState } from "react";

export default function ProfileForm({
  firstname: initialFirst,
  lastname: initialLast,
}: {
  firstname: string;
  lastname: string;
}) {
  const [firstname, setFirstname] = useState(initialFirst);
  const [lastname, setLastname] = useState(initialLast);
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [nameLoading, setNameLoading] = useState(false);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwLoading, setPwLoading] = useState(false);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setNameMsg(null);
    setNameLoading(true);
    try {
      const res = await fetch("/api/profile/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstname, lastname }),
      });
      setNameMsg(res.ok
        ? { ok: true, text: "Name updated. It'll show everywhere after your next sign-in." }
        : { ok: false, text: "Couldn't update your name. Please try again." });
    } finally {
      setNameLoading(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    if (password.length < 8) return setPwMsg({ ok: false, text: "Password must be at least 8 characters." });
    if (password !== confirm) return setPwMsg({ ok: false, text: "Passwords don't match." });
    setPwLoading(true);
    try {
      const res = await fetch("/api/profile/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (res.ok) {
        setPwMsg({ ok: true, text: "Password updated." });
        setPassword("");
        setConfirm("");
      } else if (data.error === "policy") {
        setPwMsg({ ok: false, text: data.message || "Password doesn't meet the required policy." });
      } else {
        setPwMsg({ ok: false, text: "Password must be at least 8 characters." });
      }
    } catch {
      setPwMsg({ ok: false, text: "Something went wrong. Please try again." });
    } finally {
      setPwLoading(false);
    }
  }

  const input =
    "block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A6EF5]/30 focus:border-[#1A6EF5]";
  const btn =
    "inline-flex items-center justify-center gap-2 bg-[#1A6EF5] hover:bg-blue-600 disabled:opacity-60 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors";

  return (
    <div className="space-y-6">
      {/* Name */}
      <form onSubmit={saveName} className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Your name</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="firstname" className="block text-sm font-medium text-slate-700 mb-1.5">First name</label>
            <input id="firstname" className={input} value={firstname} onChange={(e) => setFirstname(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="lastname" className="block text-sm font-medium text-slate-700 mb-1.5">Last name</label>
            <input id="lastname" className={input} value={lastname} onChange={(e) => setLastname(e.target.value)} required />
          </div>
        </div>
        {nameMsg && (
          <p className={`mt-3 text-sm ${nameMsg.ok ? "text-emerald-600" : "text-rose-600"}`}>{nameMsg.text}</p>
        )}
        <div className="mt-5">
          <button type="submit" disabled={nameLoading} className={btn}>{nameLoading ? "Saving…" : "Save name"}</button>
        </div>
      </form>

      {/* Password */}
      <form onSubmit={savePassword} className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-1">Change password</h2>
        <p className="text-sm text-slate-500 mb-4">At least 8 characters, with a mix of letters, a number and a symbol.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="np" className="block text-sm font-medium text-slate-700 mb-1.5">New password</label>
            <input id="np" type="password" autoComplete="new-password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <div>
            <label htmlFor="cp" className="block text-sm font-medium text-slate-700 mb-1.5">Confirm password</label>
            <input id="cp" type="password" autoComplete="new-password" className={input} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" />
          </div>
        </div>
        {pwMsg && (
          <p className={`mt-3 text-sm ${pwMsg.ok ? "text-emerald-600" : "text-rose-600"}`}>{pwMsg.text}</p>
        )}
        <div className="mt-5">
          <button type="submit" disabled={pwLoading} className={btn}>{pwLoading ? "Updating…" : "Update password"}</button>
        </div>
      </form>
    </div>
  );
}
