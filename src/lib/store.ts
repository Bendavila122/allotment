"use client";
import { create } from "zustand";
import { deletePost, deleteSeedRemote, pushPost, pushSeed, supabase } from "./supabase";
import { plotCount, plotPosition, uid, type Msg, type Seed, type Stage } from "./types";

export type Tab = "gardener" | "tasks" | "money" | "notes";
type Modal = null | { kind: "plant"; plot: number; prefill?: { name: string; idea: string; bed: string } } | { kind: "edit"; id: string } | { kind: "auth" };
type Vec = [number, number, number];

type State = {
  seeds: Record<string, Seed>;
  selected: string | null;
  tab: Tab;
  modal: Modal;
  user: { id: string; email?: string } | null;
  toast: string | null;
  hovered: number | null;
  /** Where the camera should fly: a target to look at and an offset to sit at. */
  flight: { target: Vec; offset: Vec; n: number };
  thinking: string | null;
  sky: "auto" | "day" | "night";
  cycleSky: () => void;

  select: (id: string | null, tab?: Tab) => void;
  setTab: (t: Tab) => void;
  setModal: (m: Modal) => void;
  setHovered: (p: number | null) => void;
  notify: (m: string) => void;
  plant: (p: { name: string; idea: string; bed: string; plot: number }) => Seed;
  update: (id: string, fn: (s: Seed) => void) => void;
  remove: (id: string) => void;
  setUser: (u: State["user"]) => void;
  hydrate: (list: Seed[]) => void;
  setThinking: (id: string | null) => void;
  overview: () => void;
};

const LS = "allotment.v1.seeds";
const loadLocal = (): Record<string, Seed> => {
  if (typeof window === "undefined") return {};
  try {
    const arr = JSON.parse(localStorage.getItem(LS) || "[]") as Seed[];
    return Object.fromEntries(arr.filter((s) => s && s.id).map((s) => [s.id, s]));
  } catch {
    return {};
  }
};
const saveLocal = (seeds: Record<string, Seed>) => {
  try {
    localStorage.setItem(LS, JSON.stringify(Object.values(seeds)));
  } catch {}
};

const OVERVIEW_OFFSET: Vec = [15, 21, 19];
const CLOSE_OFFSET: Vec = [5.6, 6.2, 8.2];

export const useGarden = create<State>((set, get) => {
  const persist = (seed: Seed) => {
    saveLocal(get().seeds);
    const u = get().user;
    if (!u) return;
    pushSeed(seed, u.id, () => get().notify("Couldn't sync to the cloud. Saved on this device."));
    if (seed.public && seed.stage !== "compost") pushPost(seed, u.id);
  };
  const focusOn = (id: string | null): State["flight"] => {
    const n = get().flight.n + 1;
    const s = id ? get().seeds[id] : null;
    if (!s) return { target: [0, 0, 0], offset: OVERVIEW_OFFSET, n };
    const all = Object.values(get().seeds);
    const p = plotPosition(s.plot, plotCount(all));
    // On wide screens the panel sits on the right, so aim a little right of the bed to frame it on the left.
    const wide = typeof window !== "undefined" && window.innerWidth >= 900;
    const k = wide ? 2.1 : 0;
    const len = Math.hypot(CLOSE_OFFSET[0], CLOSE_OFFSET[2]);
    const right: Vec = [CLOSE_OFFSET[2] / len, 0, -CLOSE_OFFSET[0] / len];
    const narrow = typeof window !== "undefined" && window.innerWidth < 640;
    return { target: [p[0] + right[0] * k, narrow ? -0.6 : 0.8, p[2] + right[2] * k], offset: CLOSE_OFFSET, n };
  };

  return {
    seeds: {},
    selected: null,
    tab: "gardener",
    modal: null,
    user: null,
    toast: null,
    hovered: null,
    flight: { target: [0, 0, 0], offset: OVERVIEW_OFFSET, n: 0 },
    thinking: null,
    sky: "auto",
    cycleSky: () => set((st) => ({ sky: st.sky === "auto" ? "day" : st.sky === "day" ? "night" : "auto" })),

    select: (id, tab) =>
      set((st) => ({
        selected: id,
        tab: tab ?? (id === st.selected ? st.tab : "gardener"),
        flight: focusOn(id),
      })),
    overview: () => set({ selected: null, flight: focusOn(null) }),
    setTab: (tab) => set({ tab }),
    setModal: (modal) => set({ modal }),
    setHovered: (hovered) => set({ hovered }),
    notify: (toast) => {
      set({ toast });
      setTimeout(() => get().toast === toast && set({ toast: null }), 3800);
    },
    plant: ({ name, idea, bed, plot }) => {
      const taken = new Set(Object.values(get().seeds).filter((s) => s.stage !== "compost").map((s) => s.plot));
      let p = plot;
      if (p < 0 || taken.has(p)) {
        p = 0;
        while (taken.has(p)) p++;
      }
      const now = Date.now();
      const seed: Seed = { id: uid(), name, idea, bed, stage: "seed", plot: p, tasks: [], ledger: [], notes: "", chat: [], created: now, updated: now };
      set((st) => ({ seeds: { ...st.seeds, [seed.id]: seed } }));
      persist(seed);
      return seed;
    },
    update: (id, fn) => {
      const cur = get().seeds[id];
      if (!cur) return;
      const next: Seed = structuredClone(cur);
      fn(next);
      // Replanting from compost needs a free plot.
      if (cur.stage === "compost" && next.stage !== "compost") {
        const taken = new Set(Object.values(get().seeds).filter((s) => s.stage !== "compost").map((s) => s.plot));
        let p = 0;
        while (taken.has(p)) p++;
        next.plot = p;
      }
      next.updated = Date.now();
      set((st) => ({ seeds: { ...st.seeds, [id]: next } }));
      persist(next);
      // Leaving Explore: going private or to the compost heap takes the post down.
      if (cur.public && (!next.public || next.stage === "compost") && get().user) deletePost(id);
    },
    remove: (id) => {
      set((st) => {
        const seeds = { ...st.seeds };
        delete seeds[id];
        return { seeds, selected: st.selected === id ? null : st.selected };
      });
      saveLocal(get().seeds);
      if (get().user) {
        deleteSeedRemote(id);
        deletePost(id);
      }
    },
    setUser: (user) => set({ user }),
    hydrate: (list) => {
      const seeds = { ...get().seeds };
      for (const s of list) if (!seeds[s.id] || s.updated > seeds[s.id].updated) seeds[s.id] = s;
      set({ seeds });
      saveLocal(seeds);
    },
    setThinking: (thinking) => set({ thinking }),
  };
});

/** Load this device's garden, then (if signed in) merge with the cloud copy. */
export async function bootGarden() {
  const g = useGarden.getState();
  g.hydrate(Object.values(loadLocal()));
  if (!supabase) return;
  const sync = async (user: { id: string; email?: string } | null) => {
    useGarden.getState().setUser(user);
    if (!user) return;
    try {
      const { pullSeeds } = await import("./supabase");
      const remote = await pullSeeds();
      const remoteIds = new Set(remote.map((s) => s.id));
      useGarden.getState().hydrate(remote);
      // Upload anything planted on this device before signing in.
      const { seeds } = useGarden.getState();
      for (const s of Object.values(seeds)) if (!remoteIds.has(s.id)) pushSeed(s, user.id);
    } catch {
      useGarden.getState().notify("Couldn't load your cloud garden. Showing this device's copy.");
    }
  };
  const { data } = await supabase.auth.getSession();
  await sync(data.session?.user ? { id: data.session.user.id, email: data.session.user.email } : null);
  supabase.auth.onAuthStateChange((evt, session) => {
    if (evt === "SIGNED_IN" || evt === "SIGNED_OUT")
      sync(session?.user ? { id: session.user.id, email: session.user.email } : null);
  });
}

/** Ask the Gardener (server route) and apply any actions it takes. */
export async function askGardener(id: string, text: string) {
  const g = useGarden.getState();
  const seed = g.seeds[id];
  if (!seed || g.thinking || !text.trim()) return;
  g.update(id, (s) => s.chat.push({ role: "user", content: text.trim() }));
  g.setThinking(id);
  try {
    const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
    const cur = useGarden.getState().seeds[id];
    const res = await fetch("/api/gardener", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ seed: cur }),
    });
    const out = (await res.json()) as {
      text?: string;
      error?: string;
      actions?: { type: string; tasks?: string[]; text?: string; stage?: Stage }[];
    };
    if (!res.ok) throw new Error(out.error || "The Gardener couldn't answer.");
    useGarden.getState().update(id, (s) => {
      const events: Msg[] = [];
      for (const a of out.actions ?? []) {
        if (a.type === "add_tasks" && a.tasks?.length) {
          s.tasks.push(...a.tasks.map((t) => ({ id: uid(), t, done: false })));
          events.push({ role: "event", content: `Added ${a.tasks.length} task${a.tasks.length > 1 ? "s" : ""}` });
        } else if (a.type === "add_note" && a.text) {
          s.notes = (s.notes ? s.notes + "\n\n" : "") + a.text;
          events.push({ role: "event", content: "Saved a note" });
        } else if (a.type === "set_stage" && a.stage) {
          s.stage = a.stage;
          events.push({ role: "event", content: `Moved to ${a.stage}` });
        }
      }
      s.chat.push(...events, { role: "assistant", content: out.text || "…" });
      if (s.chat.length > 80) s.chat = s.chat.slice(-80);
    });
  } catch (e) {
    useGarden.getState().update(id, (s) => s.chat.push({ role: "event", content: (e as Error).message }));
  } finally {
    useGarden.getState().setThinking(null);
  }
}
