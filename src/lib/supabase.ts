import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Post, Seed } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Null when Supabase isn't configured: the app then runs on this device's storage only. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true } }) : null;

type Row = { id: string; data: Seed; updated_at: string };

export async function pullSeeds(): Promise<Seed[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("seeds").select("id,data,updated_at");
  if (error) throw error;
  return (data as Row[]).map((r) => ({ ...r.data, id: r.id }));
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** Debounced upsert, one pending write per seed. */
export function pushSeed(seed: Seed, userId: string, onError?: (e: unknown) => void) {
  if (!supabase) return;
  clearTimeout(timers.get(seed.id));
  timers.set(
    seed.id,
    setTimeout(async () => {
      timers.delete(seed.id);
      const { error } = await supabase!
        .from("seeds")
        .upsert({ id: seed.id, user_id: userId, data: seed, updated_at: new Date(seed.updated).toISOString() });
      if (error) onError?.(error);
    }, 500),
  );
}

export async function deleteSeedRemote(id: string) {
  if (!supabase) return;
  clearTimeout(timers.get(id));
  await supabase.from("seeds").delete().eq("id", id);
}

/* ---------- Explore feed ---------- */
const postTimers = new Map<string, ReturnType<typeof setTimeout>>();
export function pushPost(seed: Seed, userId: string) {
  if (!supabase || seed.stage === "compost") return;
  clearTimeout(postTimers.get(seed.id));
  postTimers.set(
    seed.id,
    setTimeout(() => {
      postTimers.delete(seed.id);
      supabase!.from("posts").upsert({
        id: seed.id,
        user_id: userId,
        name: seed.name.slice(0, 60),
        idea: seed.idea.slice(0, 600),
        bed: seed.bed,
        stage: seed.stage,
        tasks_done: seed.tasks.filter((t) => t.done).length,
        tasks_total: seed.tasks.length,
        updated_at: new Date(seed.updated).toISOString(),
      }).then(() => {});
    }, 800),
  );
}
export async function deletePost(id: string) {
  if (!supabase) return;
  clearTimeout(postTimers.get(id));
  await supabase.from("posts").delete().eq("id", id);
}
export async function fetchPosts(from: number, size = 12): Promise<Post[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("posts").select("*").order("updated_at", { ascending: false }).range(from, from + size - 1);
  if (error) throw error;
  return data as Post[];
}
