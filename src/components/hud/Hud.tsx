"use client";
import { useEffect, useMemo } from "react";
import { useGarden } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { STAGE_LABEL, bedColour, gbp, isWilting, net, openTasks } from "@/lib/types";
import SeedPanel from "./SeedPanel";
import Labels from "./Labels";
import { AuthModal, PlantModal } from "./Modals";

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 29V14" stroke="#9fd8a8" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M16 17C9 17 6 12 6 6c7 0 10 5 10 11Z" fill="#5fbf6e" />
      <path d="M16 14c0-6 4-10 10-10 0 6-4 10-10 10Z" fill="#f2a52b" />
    </svg>
  );
}

function TopBar() {
  const seeds = useGarden((s) => s.seeds);
  const user = useGarden((s) => s.user);
  const sky = useGarden((s) => s.sky);
  const live = Object.values(seeds).filter((s) => s.stage !== "compost");
  const totalNet = Object.values(seeds).reduce((a, s) => a + net(s), 0);
  const todo = live.reduce((a, s) => a + openTasks(s).length, 0);
  const blooming = live.filter((s) => s.stage === "blooming" || s.stage === "harvest").length;
  const g = useGarden.getState;
  return (
    <header className="pointer-events-auto relative z-10 flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
      <button onClick={() => g().overview()} className="glass flex items-center gap-2 rounded-2xl px-3 py-2 font-display text-xl font-bold">
        <Logo /> <span className="hidden sm:inline">Allotment</span>
      </button>
      <a href="/explore" className="glass flex h-11 items-center rounded-xl px-4 text-sm font-semibold">Explore</a>
      <div className="glass hidden items-center gap-5 rounded-2xl px-4 py-2 text-xs text-white/70 md:flex">
        <Stat n={live.length} l="planted" />
        <Stat n={blooming} l="blooming" />
        <Stat n={todo} l="to do" />
        <Stat n={gbp(totalNet)} l="net" gold />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <button onClick={() => g().cycleSky()} className="glass h-11 rounded-xl px-3 text-sm" title="Sky: follows your clock, or pin day or night">
          <span className="sm:hidden">{sky === "auto" ? "Live" : sky === "day" ? "Day" : "Night"}</span>
          <span className="hidden sm:inline">{sky === "auto" ? "Sky: live" : sky === "day" ? "Sky: day" : "Sky: night"}</span>
        </button>
        {supabase && (
          <button onClick={() => g().setModal({ kind: "auth" })} className="glass h-11 rounded-xl px-4 text-sm">
            {user ? `☁ ${user.email ?? "Synced"}` : "Sign in to save"}
          </button>
        )}
        <button onClick={() => g().setModal({ kind: "plant", plot: -1 })} className="btn-gold h-11 rounded-xl px-5 font-semibold">
          Plant a seed
        </button>
      </div>
    </header>
  );
}
function Stat({ n, l, gold }: { n: number | string; l: string; gold?: boolean }) {
  return (
    <span>
      <b className={`block text-base font-semibold whitespace-nowrap ${gold ? "text-[#ffd166]" : "text-white"}`}>{n}</b>
      {l}
    </span>
  );
}

/** Today's rounds: one list of what needs doing across every business. */
function Rounds() {
  const seeds = useGarden((s) => s.seeds);
  const selected = useGarden((s) => s.selected);
  const items = useMemo(() => {
    const live = Object.values(seeds).filter((s) => s.stage !== "compost");
    const water = live.filter(isWilting).map((s) => ({ key: "w" + s.id, seed: s, text: `Water ${s.name}: untouched for a week`, kind: "water" as const }));
    const tasks = live.flatMap((s) => openTasks(s).slice(0, 2).map((t) => ({ key: t.id, seed: s, text: t.t, kind: "task" as const })));
    return [...water, ...tasks].slice(0, 7);
  }, [seeds]);
  if (selected || !items.length) return null;
  return (
    <aside className="glass pointer-events-auto absolute left-4 top-20 hidden w-[300px] rounded-2xl p-4 lg:block">
      <h2 className="font-display text-lg">Today&apos;s rounds</h2>
      <p className="mb-2 text-xs text-white/60">Across all your businesses</p>
      <ul className="space-y-1">
        {items.map((i) => (
          <li key={i.key}>
            <button onClick={() => useGarden.getState().select(i.seed.id, i.kind === "task" ? "tasks" : "gardener")} className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/10">
              <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ background: i.kind === "water" ? "#4dabf7" : bedColour(i.seed.bed) }} />
              <span>
                <span className="block leading-snug">{i.text}</span>
                <span className="text-xs text-white/50">{i.seed.name}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** Hotbar: every business, one key away (1–9). */
function Dock() {
  const seeds = useGarden((s) => s.seeds);
  const selected = useGarden((s) => s.selected);
  const live = Object.values(seeds).filter((s) => s.stage !== "compost").sort((a, b) => a.plot - b.plot);
  const compost = Object.values(seeds).filter((s) => s.stage === "compost");
  if (!live.length && !compost.length)
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center px-4">
        <div className="glass rounded-2xl px-5 py-3 text-center">
          <p className="font-display text-xl">Every business starts as a seed</p>
          <p className="text-sm text-white/70">Click any empty bed to plant your first idea. Drag to look around.</p>
        </div>
      </div>
    );
  return (
    <nav className={`pointer-events-auto absolute inset-x-0 bottom-4 justify-center px-3 ${selected ? "hidden sm:flex" : "flex"}`}>
      <div className="glass flex max-w-full gap-1.5 overflow-x-auto rounded-2xl p-1.5">
        {live.map((s, i) => (
          <button
            key={s.id}
            onClick={() => useGarden.getState().select(s.id)}
            className={`flex min-h-11 flex-none items-center gap-2 rounded-xl px-3 text-sm ${selected === s.id ? "bg-white/20" : "hover:bg-white/10"}`}
            title={`${s.name} · ${STAGE_LABEL[s.stage]}`}
          >
            {i < 9 && <kbd className="rounded bg-black/30 px-1.5 text-[11px] text-white/60">{i + 1}</kbd>}
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: bedColour(s.bed) }} />
            <span className="max-w-[140px] truncate">{s.name}</span>
            {isWilting(s) && <span className="h-2 w-2 rounded-full bg-[#74c0fc]" title="Needs water" />}
          </button>
        ))}
        {compost.map((s) => (
          <button key={s.id} onClick={() => useGarden.getState().select(s.id)} className="flex min-h-11 flex-none items-center gap-2 rounded-xl px-3 text-sm text-white/50 hover:bg-white/10">
            <span className="text-xs">Compost:</span> <span className="max-w-[110px] truncate">{s.name}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

function Toast() {
  const toast = useGarden((s) => s.toast);
  if (!toast) return null;
  return (
    <div role="status" className="glass pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 rounded-xl px-4 py-2 text-sm">
      {toast}
    </div>
  );
}

export default function Hud() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(el.tagName)) return;
      const g = useGarden.getState();
      if (e.key === "Escape") {
        if (g.modal) g.setModal(null);
        else g.overview();
      } else if (/^[1-9]$/.test(e.key)) {
        const live = Object.values(g.seeds).filter((s) => s.stage !== "compost").sort((a, b) => a.plot - b.plot);
        const s = live[+e.key - 1];
        if (s) g.select(s.id);
      } else if (e.key.toLowerCase() === "p" && !g.modal) {
        e.preventDefault();
        g.setModal({ kind: "plant", plot: -1 });
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col text-white">
      <Labels />
      <TopBar />
      <Rounds />
      <SeedPanel />
      <Dock />
      <Toast />
      <PlantModal />
      <AuthModal />
    </div>
  );
}
