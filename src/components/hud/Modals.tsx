"use client";
import { useEffect, useState, type ReactNode } from "react";
import { askGardener, useGarden } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { BEDS } from "@/lib/types";

function Sheet({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-30 grid place-items-center bg-black/50 p-4" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={label}>
      <div className="glass-solid w-full max-w-md rounded-2xl p-6">{children}</div>
    </div>
  );
}

export function PlantModal() {
  const modal = useGarden((s) => s.modal);
  const seeds = useGarden((s) => s.seeds);
  const editing = modal?.kind === "edit" ? seeds[modal.id] : null;
  const open = modal?.kind === "plant" || !!editing;
  const [name, setName] = useState("");
  const [idea, setIdea] = useState("");
  const [bed, setBed] = useState("Business");
  const [ai, setAi] = useState(true);

  useEffect(() => {
    if (!open) return;
    const pre = modal?.kind === "plant" ? modal.prefill : undefined;
    setName(editing?.name ?? pre?.name ?? "");
    setIdea(editing?.idea ?? pre?.idea ?? "");
    setBed(editing?.bed ?? pre?.bed ?? "Business");
  }, [open, editing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;
  const g = useGarden.getState();
  const close = () => g.setModal(null);
  return (
    <Sheet onClose={close} label={editing ? "Edit details" : "Plant a seed"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (editing) {
            g.update(editing.id, (s) => Object.assign(s, { name: name.trim(), idea: idea.trim(), bed }));
            close();
            return;
          }
          const s = g.plant({ name: name.trim(), idea: idea.trim(), bed, plot: modal?.kind === "plant" ? modal.plot : -1 });
          close();
          g.select(s.id);
          if (ai) askGardener(s.id, "I've just planted this idea. Give me an honest first take in a few lines, then the first 5 practical steps, and add them as tasks.");
        }}
        className="flex flex-col gap-4"
      >
        <h2 className="font-display text-2xl">{editing ? "Edit details" : "Plant a seed"}</h2>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Name
          <input autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weekend coffee cart" className="field" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          The idea, in a sentence or two
          <textarea rows={3} maxLength={600} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="What is it, who is it for, how will it make money?" className="field resize-none py-2" />
        </label>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Bed</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(BEDS).map(([b, c]) => (
              <button type="button" key={b} onClick={() => setBed(b)} className={`flex h-10 items-center gap-2 rounded-full border px-3 text-sm ${bed === b ? "border-white bg-white/15" : "border-white/20"}`}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
                {b}
              </button>
            ))}
          </div>
        </fieldset>
        {!editing && (
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} className="h-5 w-5 accent-[#40c057]" />
            Ask the Gardener for first steps
          </label>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} className="h-11 rounded-xl border border-white/20 px-4">Cancel</button>
          <button className="btn-gold h-11 rounded-xl px-5 font-semibold">{editing ? "Save" : "Plant it"}</button>
        </div>
      </form>
    </Sheet>
  );
}

export function AuthModal() {
  const open = useGarden((s) => s.modal?.kind === "auth");
  const user = useGarden((s) => s.user);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  if (!open || !supabase) return null;
  const close = () => useGarden.getState().setModal(null);
  return (
    <Sheet onClose={close} label="Sign in">
      {user ? (
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-2xl">Your garden is synced</h2>
          <p className="text-sm text-white/70">Signed in as {user.email}. Everything you plant is saved to your account and follows you to any device.</p>
          <div className="flex justify-end gap-2">
            <button onClick={() => supabase!.auth.signOut().then(close)} className="h-11 rounded-xl border border-white/20 px-4">Sign out</button>
            <button onClick={close} className="btn-gold h-11 rounded-xl px-5 font-semibold">Done</button>
          </div>
        </div>
      ) : sent ? (
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-2xl">Check your email</h2>
          <p className="text-sm text-white/70">We sent a sign-in link to {email}. Open it on this device to sync your garden.</p>
          <button onClick={close} className="btn-gold h-11 self-end rounded-xl px-5 font-semibold">OK</button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr("");
            const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } });
            if (error) setErr(error.message);
            else setSent(true);
          }}
        >
          <h2 className="font-display text-2xl">Save your garden</h2>
          <p className="text-sm text-white/70">Sign in with a one-time email link. Your garden then syncs across devices, and the Gardener AI switches on.</p>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-label="Email" className="field" />
          {err && <p className="text-sm text-[#ff8787]">{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className="h-11 rounded-xl border border-white/20 px-4">Cancel</button>
            <button className="btn-gold h-11 rounded-xl px-5 font-semibold">Send link</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
