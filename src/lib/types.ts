export type Stage = "seed" | "sprout" | "growing" | "blooming" | "harvest" | "compost";
export const STAGES = ["seed", "sprout", "growing", "blooming", "harvest"] as const;
export const STAGE_LABEL: Record<Stage, string> = {
  seed: "Seed",
  sprout: "Sprouting",
  growing: "Growing",
  blooming: "Blooming",
  harvest: "Harvest",
  compost: "Compost",
};

export const BEDS: Record<string, string> = {
  Business: "#f2a52b",
  "Side hustle": "#ff6b4a",
  Product: "#e64980",
  Personal: "#4dabf7",
  Other: "#ffd43b",
};
export const bedColour = (bed: string) => BEDS[bed] ?? BEDS.Other;

export type Task = { id: string; t: string; done: boolean };
export type Entry = { id: string; label: string; amt: number; d: number };
export type Msg = { role: "user" | "assistant" | "event"; content: string };

export type Seed = {
  id: string;
  name: string;
  idea: string;
  bed: string;
  stage: Stage;
  plot: number;
  tasks: Task[];
  ledger: Entry[];
  notes: string;
  chat: Msg[];
  created: number;
  updated: number;
  /** Shared to the public Explore feed (name, idea, stage and progress only). */
  public?: boolean;
};

export type Post = {
  id: string;
  name: string;
  idea: string;
  bed: string;
  stage: Stage;
  tasks_done: number;
  tasks_total: number;
  created_at: string;
  updated_at: string;
};

export const DAY = 864e5;
export const isWilting = (s: Seed) =>
  s.stage !== "harvest" && s.stage !== "compost" && Date.now() - s.updated > 7 * DAY;
export const net = (s: Seed) => s.ledger.reduce((a, l) => a + l.amt, 0);
export const openTasks = (s: Seed) => s.tasks.filter((t) => !t.done);

export const gbp = (n: number) =>
  (n < 0 ? "−" : "") +
  "£" +
  Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/* Garden layout: beds in rows of 4, spaced on a grid centred on the island. */
export const COLS = 4;
export const SPACING = 3.4;
export const plotCount = (seeds: Seed[]) => {
  const live = seeds.filter((s) => s.stage !== "compost");
  const maxPlot = Math.max(-1, ...live.map((s) => s.plot));
  return Math.max(12, Math.ceil((Math.max(live.length, maxPlot + 1) + 1) / COLS) * COLS);
};
export const plotPosition = (i: number, total: number): [number, number, number] => {
  const rows = Math.ceil(total / COLS);
  const r = Math.floor(i / COLS);
  const c = i % COLS;
  return [(c - (COLS - 1) / 2) * SPACING, 0, (r - (rows - 1) / 2) * SPACING];
};
export const islandRadius = (total: number) => {
  const rows = Math.ceil(total / COLS);
  return Math.max(13, Math.hypot(((COLS - 1) / 2) * SPACING, ((rows - 1) / 2) * SPACING) + 7);
};

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 3) | 8).toString(16);
      });
