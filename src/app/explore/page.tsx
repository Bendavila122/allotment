"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPosts, supabase } from "@/lib/supabase";
import { STAGES, STAGE_LABEL, bedColour, type Post, type Stage } from "@/lib/types";

const PAGE = 12;

/** A flat drawing of the plant at its growth stage, for feed cards. */
function PlantArt({ stage, colour }: { stage: Stage; colour: string }) {
  const lvl = Math.max(0, STAGES.indexOf(stage as (typeof STAGES)[number]));
  const top = [150, 118, 74, 58, 52][lvl];
  const leaves = [0, 2, 4, 6, 6][lvl];
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <ellipse cx="100" cy="176" rx="80" ry="14" fill="#3e2716" />
      <path d="M22 176 Q100 138 178 176Z" fill="#6b4329" />
      {lvl === 0 ? (
        <>
          <ellipse cx="100" cy="158" rx="11" ry="8" fill="#d9a86c" />
          <path d="M101 151 q2-9 11-12" stroke="#5fbf6e" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={`M100 168 Q95 ${(168 + top) / 2} 100 ${top}`} stroke="#2e8b3e" strokeWidth="6" fill="none" strokeLinecap="round" />
          {Array.from({ length: leaves }, (_, i) => {
            const y = 160 - (i + 1) * ((160 - top) / (leaves + 1));
            const s = i % 2 ? 1 : -1;
            const k = 1 - i * 0.08;
            return <path key={i} d={`M100 ${y} q${32 * s * k} -4 ${44 * s * k} -24 q${-30 * s * k} -6 ${-44 * s * k} 24Z`} fill={i % 2 ? "#3fa34d" : "#4fbf5c"} />;
          })}
          {lvl >= 3 &&
            [0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx={100 + Math.cos((a * Math.PI) / 180) * 15} cy={top - 6 + Math.sin((a * Math.PI) / 180) * 15} r="12" fill={colour} />
            ))}
          {lvl >= 3 && <circle cx="100" cy={top - 6} r="8" fill="#ffd166" />}
          {lvl === 4 &&
            [[64, 110], [138, 96], [70, 80], [134, 130]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill={colour} stroke="#00000022" />)}
        </>
      )}
    </svg>
  );
}

function ago(iso: string) {
  const d = (Date.now() - new Date(iso).getTime()) / 864e5;
  if (d < 1) return "today";
  if (d < 2) return "yesterday";
  if (d < 30) return `${Math.floor(d)} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function Card({ post }: { post: Post }) {
  const colour = bedColour(post.bed);
  const pct = post.tasks_total ? Math.round((post.tasks_done / post.tasks_total) * 100) : 0;
  const inspire = () => {
    try {
      localStorage.setItem("allotment.inspire", JSON.stringify({ name: "", idea: `Inspired by "${post.name}": ${post.idea}`.slice(0, 600), bed: post.bed }));
    } catch {}
    location.href = "/";
  };
  return (
    <article className="relative flex h-[100dvh] snap-start snap-always items-center justify-center overflow-hidden" style={{ background: `radial-gradient(120% 80% at 50% 30%, ${colour}55, #0e2416 70%)` }}>
      <div className="absolute inset-x-0 top-[10%] mx-auto h-[46vh] max-h-[460px] w-[min(80vw,460px)]">
        <PlantArt stage={post.stage} colour={colour} />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-5 pb-8 pt-24 sm:px-10">
        <div className="mx-auto flex max-w-2xl items-end gap-4">
          <div className="min-w-0 flex-1">
            <p className="mb-2 flex flex-wrap items-center gap-2 text-sm text-white/75">
              <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1">
                <span className="h-2 w-2 rounded-full" style={{ background: colour }} />
                {post.bed}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1">{STAGE_LABEL[post.stage]}</span>
              <span>Updated {ago(post.updated_at)}</span>
            </p>
            <h2 className="font-display text-4xl leading-tight sm:text-5xl">{post.name}</h2>
            {post.idea && <p className="mt-2 line-clamp-4 max-w-[60ch] text-base text-white/85">{post.idea}</p>}
            {post.tasks_total > 0 && (
              <div className="mt-4 max-w-sm">
                <div className="mb-1 flex justify-between text-xs text-white/70">
                  <span>Progress</span>
                  <span>{post.tasks_done} of {post.tasks_total} steps done</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: colour }} />
                </div>
              </div>
            )}
          </div>
          <button onClick={inspire} className="btn-gold flex-none rounded-2xl px-4 py-3 text-sm font-semibold leading-tight">
            Plant my
            <br />
            own version
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Explore() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [state, setState] = useState<"loading" | "idle" | "end" | "error">("loading");
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const more = useCallback(async () => {
    if (busy.current || !supabase) return;
    busy.current = true;
    try {
      const next = await fetchPosts(posts.length, PAGE);
      setPosts((p) => [...p, ...next.filter((n) => !p.some((x) => x.id === n.id))]);
      setState(next.length < PAGE ? "end" : "idle");
    } catch {
      setState("error");
    } finally {
      busy.current = false;
    }
  }, [posts.length]);

  useEffect(() => {
    if (!supabase) setState("end");
    else more();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = sentinel.current;
    if (!el || state !== "idle") return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && more(), { rootMargin: "200%" });
    io.observe(el);
    return () => io.disconnect();
  }, [state, more]);

  return (
    <main className="fixed inset-0 overflow-y-auto overscroll-contain bg-[#0e2416] text-white snap-y snap-mandatory">
      <header className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="glass pointer-events-auto flex h-11 items-center rounded-xl px-4 text-sm font-semibold">← My garden</Link>
        <h1 className="glass rounded-xl px-4 py-2 font-display text-xl">Explore</h1>
      </header>
      {posts.map((p) => (
        <Card key={p.id} post={p} />
      ))}
      {(state === "end" || state === "error") && (
        <section className="flex h-[100dvh] snap-start flex-col items-center justify-center px-6 text-center">
          <h2 className="font-display text-3xl">{posts.length ? "You're all caught up" : "Explore is just sprouting"}</h2>
          <p className="mt-2 max-w-md text-white/70">
            {state === "error"
              ? "Couldn't load the feed just now. Try again in a moment."
              : posts.length
                ? "That's every public idea for now. Plant one of your own and share it."
                : "When gardeners share their ideas, they appear here as an endless feed to scroll for inspiration."}
          </p>
          <Link href="/" className="btn-gold mt-6 rounded-xl px-5 py-3 font-semibold">Go to my garden</Link>
        </section>
      )}
      {state === "loading" && <div className="grid h-[100dvh] place-items-center font-display text-2xl text-white/70">Loading ideas…</div>}
      <div ref={sentinel} className="h-px" />
    </main>
  );
}
