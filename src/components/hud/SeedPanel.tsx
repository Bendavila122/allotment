"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { askGardener, useGarden, type Tab } from "@/lib/store";
import { STAGES, STAGE_LABEL, bedColour, gbp, isWilting, uid, type Seed } from "@/lib/types";

const TABS: [Tab, string][] = [
  ["gardener", "Gardener"],
  ["tasks", "Tasks"],
  ["money", "Money"],
  ["notes", "Notes"],
];
const PLANNED = ["Banking", "Payments", "Referrals", "Website builder", "Legal & formation", "Hiring"];
const STARTERS = ["Turn this into a 30-day plan", "Who are my first 10 customers?", "What will it cost to start?", "Poke holes in this idea", "Suggest names and a tagline"];

export default function SeedPanel() {
  const id = useGarden((s) => s.selected);
  const seed = useGarden((s) => (s.selected ? s.seeds[s.selected] : null));
  const tab = useGarden((s) => s.tab);
  if (!id || !seed) return null;
  const g = useGarden.getState();
  const idx = STAGES.indexOf(seed.stage as (typeof STAGES)[number]);
  return (
    <aside className="glass pointer-events-auto absolute inset-x-2 bottom-2 top-[42vh] flex flex-col overflow-hidden rounded-2xl sm:inset-x-auto sm:right-4 sm:top-20 sm:bottom-24 sm:w-[440px]">
      <div className="border-b border-white/10 p-4">
        <div className="flex items-start gap-3">
          <span className="mt-2 h-3 w-3 flex-none rounded-full" style={{ background: bedColour(seed.bed) }} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-2xl leading-tight">{seed.name}</h2>
            <p className="text-sm text-white/60">
              {seed.bed} · {STAGE_LABEL[seed.stage]}
              {seed.public && <span className="text-[#ffd166]"> · Public</span>}
              {isWilting(seed) && <span className="text-[#74c0fc]"> · needs water</span>}
            </p>
          </div>
          <button onClick={() => g.overview()} aria-label="Close" className="h-11 w-11 flex-none rounded-xl text-2xl text-white/70 hover:bg-white/10">
            ×
          </button>
        </div>
        {seed.idea && <p className="mt-2 line-clamp-2 text-sm text-white/75">{seed.idea}</p>}
        <ol className="mt-3 grid grid-cols-5 gap-1" aria-label="Growth stage">
          {STAGES.map((st, i) => (
            <li key={st}>
              <button
                onClick={() => g.update(seed.id, (s) => void (s.stage = st))}
                className={`h-10 w-full rounded-lg text-[11px] ${st === seed.stage ? "bg-[#2f9e44] font-semibold" : i <= idx ? "bg-[#2f9e44]/35" : "bg-white/10"}`}
              >
                {STAGE_LABEL[st]}
              </button>
            </li>
          ))}
        </ol>
        <div className="mt-3 flex gap-1 overflow-x-auto">
          {TABS.map(([k, n]) => (
            <button key={k} onClick={() => g.setTab(k)} className={`h-10 flex-none rounded-lg px-3 text-sm ${tab === k ? "bg-white/20 font-semibold" : "text-white/70 hover:bg-white/10"}`}>
              {n}
            </button>
          ))}
          <details className="relative ml-auto flex-none">
            <summary className="flex h-10 cursor-pointer list-none items-center rounded-lg px-3 text-sm text-white/70 hover:bg-white/10">More</summary>
            <div className="glass-solid absolute right-0 z-10 mt-1 w-56 rounded-xl p-2 text-sm">
              <button onClick={() => g.setModal({ kind: "edit", id: seed.id })} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10">Edit details</button>
              <button onClick={() => g.update(seed.id, (s) => void (s.stage = s.stage === "compost" ? "seed" : "compost"))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10">
                {seed.stage === "compost" ? "Replant" : "Move to compost"}
              </button>
              <ShareButton seed={seed} />
              <DeleteButton id={seed.id} />
              <p className="px-3 pb-1 pt-3 text-xs text-white/50">Coming to Allotment</p>
              {PLANNED.map((p) => (
                <div key={p} className="flex justify-between px-3 py-1.5 text-white/50">
                  {p} <small className="rounded-full border border-white/20 px-2">Planned</small>
                </div>
              ))}
            </div>
          </details>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-4">
        {tab === "gardener" && <Gardener seed={seed} />}
        {tab === "tasks" && <Tasks seed={seed} />}
        {tab === "money" && <Money seed={seed} />}
        {tab === "notes" && <Notes seed={seed} />}
      </div>
    </aside>
  );
}

function ShareButton({ seed }: { seed: Seed }) {
  const user = useGarden((s) => s.user);
  const g = useGarden.getState();
  return (
    <button
      onClick={() => {
        if (!user) {
          g.notify("Sign in to share ideas on Explore.");
          g.setModal({ kind: "auth" });
          return;
        }
        g.update(seed.id, (s) => void (s.public = !s.public));
        g.notify(seed.public ? "Now private. Removed from Explore." : "Shared on Explore: name, idea and progress only.");
      }}
      className="block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10"
    >
      {seed.public ? "Make private" : "Share on Explore"}
    </button>
  );
}

function DeleteButton({ id }: { id: string }) {
  const [sure, setSure] = useState(false);
  return (
    <button onClick={() => (sure ? useGarden.getState().remove(id) : setSure(true))} className={`block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10 ${sure ? "text-[#ff8787]" : ""}`}>
      {sure ? "Click again to delete forever" : "Delete"}
    </button>
  );
}

/** Minimal, safe markdown: paragraphs, bullet lists, **bold**, headings. No HTML injection. */
function Md({ text }: { text: string }) {
  const inline = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
  return (
    <>
      {text.split(/\n{2,}/).map((block, i) => {
        const lines = block.split("\n");
        if (lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l)))
          return (
            <ul key={i} className="my-1 list-disc space-y-0.5 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*([-*•]|\d+\.)\s+/, ""))}</li>
              ))}
            </ul>
          );
        if (/^#{1,4}\s/.test(block)) return <h4 key={i} className="mt-2 font-semibold">{inline(block.replace(/^#+\s/, ""))}</h4>;
        return (
          <p key={i} className="my-1 whitespace-pre-line">
            {inline(block)}
          </p>
        );
      })}
    </>
  );
}

function Gardener({ seed }: { seed: Seed }) {
  const thinking = useGarden((s) => s.thinking === seed.id);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [seed.chat.length, thinking]);
  const send = (t: string) => {
    if (!t.trim() || thinking) return;
    askGardener(seed.id, t);
    setText("");
  };
  return (
    <>
      <div ref={box} className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {!seed.chat.length && (
          <p className="py-6 text-center text-sm text-white/60">
            The Gardener is your AI co-founder. It knows this business&apos;s tasks, money and notes, and can add tasks and notes for you.
          </p>
        )}
        {seed.chat.map((m, i) =>
          m.role === "event" ? (
            <p key={i} className="text-center text-xs text-white/50">{m.content}</p>
          ) : (
            <div key={i} className={`max-w-[92%] rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "ml-auto whitespace-pre-wrap bg-[#2f9e44]" : "bg-white/10"}`}>
              {m.role === "assistant" ? <Md text={m.content} /> : m.content}
            </div>
          ),
        )}
        {thinking && <div className="w-fit animate-pulse rounded-2xl bg-white/10 px-3 py-2 text-sm text-white/70">Thinking…</div>}
      </div>
      <div className="my-2 flex gap-1.5 overflow-x-auto pb-1">
        {STARTERS.map((s) => (
          <button key={s} onClick={() => send(s)} className="h-9 flex-none rounded-full border border-white/20 px-3 text-xs hover:bg-white/10">
            {s}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex gap-2"
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
          rows={2}
          aria-label="Message the Gardener"
          placeholder={`Ask about ${seed.name}…`}
          className="field flex-1 resize-none py-2"
        />
        <button disabled={thinking} className="btn-gold rounded-xl px-4 font-semibold disabled:opacity-50">Send</button>
      </form>
    </>
  );
}

function Tasks({ seed }: { seed: Seed }) {
  const [t, setT] = useState("");
  const g = useGarden.getState();
  const done = seed.tasks.filter((x) => x.done).length;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!t.trim()) return;
          g.update(seed.id, (s) => void s.tasks.push({ id: uid(), t: t.trim().slice(0, 200), done: false }));
          setT("");
        }}
        className="flex gap-2"
      >
        <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Add a task" aria-label="New task" className="field flex-1" />
        <button className="btn-gold rounded-xl px-4 font-semibold">Add</button>
      </form>
      {seed.tasks.length > 0 && (
        <>
          <p className="mt-3 text-xs text-white/60">{done} of {seed.tasks.length} done</p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-[#40c057] transition-all" style={{ width: `${(done / seed.tasks.length) * 100}%` }} />
          </div>
        </>
      )}
      <ul className="mt-2">
        {seed.tasks.map((x) => (
          <li key={x.id} className="flex items-center gap-2 border-b border-white/10">
            <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" checked={x.done} onChange={(e) => g.update(seed.id, (s) => void (s.tasks.find((k) => k.id === x.id)!.done = e.target.checked))} className="h-5 w-5 accent-[#40c057]" />
              <span className={x.done ? "text-white/40 line-through" : ""}>{x.t}</span>
            </label>
            <button onClick={() => g.update(seed.id, (s) => void (s.tasks = s.tasks.filter((k) => k.id !== x.id)))} aria-label="Delete task" className="h-11 w-11 rounded-lg text-xl text-white/40 hover:bg-white/10">
              ×
            </button>
          </li>
        ))}
      </ul>
      {!seed.tasks.length && (
        <button onClick={() => (g.setTab("gardener"), askGardener(seed.id, "Turn this into a 30-day plan and add the steps as tasks"))} className="mt-6 w-full rounded-xl border border-white/20 py-3 text-sm hover:bg-white/10">
          Ask the Gardener to plan it
        </button>
      )}
    </div>
  );
}

function Money({ seed }: { seed: Seed }) {
  const [label, setLabel] = useState("");
  const [amt, setAmt] = useState("");
  const [dir, setDir] = useState("1");
  const inn = seed.ledger.filter((l) => l.amt > 0).reduce((a, l) => a + l.amt, 0);
  const out = seed.ledger.filter((l) => l.amt < 0).reduce((a, l) => a + l.amt, 0);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="grid grid-cols-3 gap-2">
        {[["In", inn, "text-[#69db7c]"], ["Out", -out, ""], ["Net", inn + out, "text-[#ffd166]"]].map(([l, v, c]) => (
          <div key={l as string} className="rounded-xl bg-white/10 p-3">
            <span className="text-xs text-white/60">{l}</span>
            <b className={`block whitespace-nowrap font-display text-xl ${c}`}>{gbp(v as number)}</b>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const a = Math.abs(parseFloat(amt));
          if (!a || !label.trim()) return;
          useGarden.getState().update(seed.id, (s) => void s.ledger.push({ id: uid(), label: label.trim().slice(0, 80), amt: Math.round(a * 100) / 100 * +dir, d: Date.now() }));
          setLabel("");
          setAmt("");
        }}
        className="mt-3 flex flex-wrap gap-2"
      >
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="What for" aria-label="Description" className="field min-w-[140px] flex-1" />
        <input value={amt} onChange={(e) => setAmt(e.target.value)} type="number" step="0.01" min="0" placeholder="£" aria-label="Amount in pounds" className="field w-24" />
        <select value={dir} onChange={(e) => setDir(e.target.value)} aria-label="Direction" className="field">
          <option value="1">In</option>
          <option value="-1">Out</option>
        </select>
        <button className="btn-gold rounded-xl px-4 font-semibold">Add</button>
      </form>
      <p className="mt-3 text-xs text-white/50">Built-in banking will fill this in automatically later. For now, log money by hand.</p>
      <table className="mt-2 w-full text-sm">
        <tbody>
          {[...seed.ledger].reverse().map((l) => (
            <tr key={l.id} className="border-b border-white/10">
              <td className="whitespace-nowrap py-2 pr-2 text-xs text-white/50">{new Date(l.d).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</td>
              <td className="py-2">{l.label}</td>
              <td className={`whitespace-nowrap py-2 text-right tabular-nums ${l.amt > 0 ? "text-[#69db7c]" : ""}`}>{gbp(l.amt)}</td>
              <td className="w-10 text-right">
                <button onClick={() => useGarden.getState().update(seed.id, (s) => void (s.ledger = s.ledger.filter((k) => k.id !== l.id)))} aria-label="Delete entry" className="h-10 w-10 rounded-lg text-white/40 hover:bg-white/10">
                  ×
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Notes({ seed }: { seed: Seed }) {
  const [v, setV] = useState(seed.notes);
  const [state, setState] = useState("Saves as you type. The Gardener reads these.");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setV(seed.notes), [seed.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="mb-2 text-xs text-white/60">{state}</p>
      <textarea
        value={v}
        aria-label="Notes"
        onChange={(e) => {
          const val = e.target.value;
          setV(val);
          setState("Saving…");
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            useGarden.getState().update(seed.id, (s) => void (s.notes = val));
            setState("Saved");
          }, 700);
        }}
        className="field min-h-0 flex-1 resize-none py-3 leading-relaxed"
        placeholder="Decisions, contacts, anything worth keeping"
      />
    </>
  );
}
