import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { STAGES, STAGE_LABEL, gbp, type Seed } from "@/lib/types";

export const runtime = "nodejs";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

const TOOLS = [
  {
    name: "add_tasks",
    description: "Add concrete next-step tasks to this business's task list.",
    input_schema: { type: "object", properties: { tasks: { type: "array", items: { type: "string" } } }, required: ["tasks"] },
  },
  {
    name: "add_note",
    description: "Save an important decision, fact or idea to this business's notes.",
    input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
  },
  {
    name: "set_stage",
    description: "Move the business to a new growth stage, only when the user agrees it has moved on.",
    input_schema: { type: "object", properties: { stage: { type: "string", enum: [...STAGES] } }, required: ["stage"] },
  },
];

type Block = { type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> };

function system(s: Seed) {
  const open = s.tasks.filter((t) => !t.done).map((t) => t.t);
  const inn = s.ledger.filter((l) => l.amt > 0).reduce((a, l) => a + l.amt, 0);
  const out = -s.ledger.filter((l) => l.amt < 0).reduce((a, l) => a + l.amt, 0);
  return `You are the Gardener, the AI co-founder inside Allotment, an app where each business idea is a plant in the user's garden. Help the user build and run this business. Be practical, specific and concise (under 220 words unless asked for more), in plain English, with UK context by default. Never promise outcomes, funding, approvals or returns; say when something needs a professional. Use tools when helpful: add_tasks for concrete next steps, add_note for key decisions, set_stage only when the user agrees. After using a tool, mention briefly what you did.

Business: ${s.name}
Idea: ${s.idea || "(not written yet)"}
Bed: ${s.bed}
Stage: ${STAGE_LABEL[s.stage]}
Open tasks: ${open.slice(0, 30).join("; ") || "none"}
Tasks done: ${s.tasks.length - open.length}
Money: in ${gbp(inn)}, out ${gbp(out)}
Notes: ${(s.notes || "").slice(0, 3000) || "none"}`;
}

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey)
    return NextResponse.json({ error: "The Gardener isn't switched on yet: an AI API key needs adding in Vercel." }, { status: 503 });

  // When Supabase is configured, only signed-in gardeners may use the AI (protects the API bill).
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (sbUrl && sbKey) {
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!token) return NextResponse.json({ error: "Sign in to talk to the Gardener." }, { status: 401 });
    const { data, error } = await createClient(sbUrl, sbKey).auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: "Sign in to talk to the Gardener." }, { status: 401 });
  } else if (process.env.ALLOW_ANON_AI !== "1") {
    return NextResponse.json({ error: "Connect Supabase so gardeners can sign in before using the AI." }, { status: 503 });
  }

  let seed: Seed;
  try {
    seed = ((await req.json()) as { seed: Seed }).seed;
    if (!seed?.name || !Array.isArray(seed.chat)) throw new Error();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  // Conversation: user/assistant turns only, merged so roles alternate, starting with the user.
  const messages: { role: "user" | "assistant"; content: string | unknown[] }[] = [];
  for (const m of seed.chat.filter((m) => m.role !== "event").slice(-24)) {
    const last = messages[messages.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + m.content;
    else messages.push({ role: m.role as "user" | "assistant", content: String(m.content).slice(0, 8000) });
  }
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length) return NextResponse.json({ error: "Nothing to answer" }, { status: 400 });

  const actions: Record<string, unknown>[] = [];
  let text = "";
  for (let turn = 0; turn < 4; turn++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 1200, system: system(seed), tools: TOOLS, messages }),
    });
    if (!r.ok) {
      const status = r.status === 429 ? 429 : 502;
      return NextResponse.json({ error: status === 429 ? "The Gardener is busy. Try again in a minute." : "The Gardener couldn't answer just then." }, { status });
    }
    const data = (await r.json()) as { content: Block[]; stop_reason: string };
    text += data.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const uses = data.content.filter((b) => b.type === "tool_use");
    if (data.stop_reason !== "tool_use" || !uses.length) break;
    messages.push({ role: "assistant", content: data.content });
    messages.push({
      role: "user",
      content: uses.map((u) => {
        const input = u.input ?? {};
        if (u.name === "add_tasks") actions.push({ type: "add_tasks", tasks: ((input.tasks as string[]) ?? []).slice(0, 12).map((t) => String(t).slice(0, 200)) });
        else if (u.name === "add_note") actions.push({ type: "add_note", text: String(input.text ?? "").slice(0, 2000) });
        else if (u.name === "set_stage" && STAGES.includes(input.stage as (typeof STAGES)[number])) actions.push({ type: "set_stage", stage: input.stage });
        return { type: "tool_result", tool_use_id: u.id, content: "Done." };
      }),
    });
    if (text) text += "\n\n";
  }
  return NextResponse.json({ text: text.trim(), actions });
}
