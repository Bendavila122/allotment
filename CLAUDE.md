# Allotment: notes for Claude Code

Owner: Ben (Capitara Ltd). Vercel account: bendavila12 (Hobby plan, free). Allotment is a separate product from Capitara; keep its data out of Capitara's Supabase organisation.

## First-time setup (do these in order, asking Ben to complete any sign-in prompts himself)
1. `npm install`, then `npm run build` to confirm it builds.
2. **GitHub**: if `gh` is missing, install it (`brew install gh`). Run `gh auth login` (Ben signs in in the browser). Then:
   `git init -b main && git add -A && git commit -m "Initial Allotment" && gh repo create allotment --private --source . --push`
3. **Supabase** (Ben's new personal account, free tier): Ben creates a project at supabase.com/dashboard (region London, eu-west-2). Run `supabase/migrations/0001_init.sql` in the SQL editor (or `npx supabase link` + `npx supabase db push`). Copy the Project URL and anon/publishable key.
4. **Vercel**: `npx vercel login`, then `npx vercel link` (create project "allotment"), and connect the GitHub repo so every push deploys (`npx vercel git connect`).
5. **Environment variables** (never commit them; `.env*` is git-ignored):
   - Local: create `.env.local` from `.env.example`.
   - Vercel: `npx vercel env add NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ANTHROPIC_API_KEY` (production + preview + development). Ben approved AI API use on 27 Nov 2026.
   - Do NOT set `ALLOW_ANON_AI=1` on Vercel; with Supabase connected, only signed-in users can use the AI.
6. Supabase → Authentication → URL configuration: Site URL = the Vercel production URL; add it and `http://localhost:3000` to Redirect URLs.
7. `npx vercel --prod` and check the live site.

## Project map
- `src/components/world/*`: 3D garden (React Three Fiber). Bed = raised bed per plot; Plant = procedural plant by stage; Scenery = island, trees, shed, pond, clouds; World = canvas, camera fly-to rig, day/night, label projection.
- `src/components/hud/*`: DOM overlay. Hud (top bar, Today's rounds, dock, hotkeys), SeedPanel (Gardener/Tasks/Money/Notes), Modals (plant/edit, sign-in), Labels (screen-space name tags).
- `src/lib/store.ts`: Zustand store, local persistence, cloud sync, `askGardener`.
- `src/lib/supabase.ts`: client, seeds sync, Explore posts.
- `src/app/api/gardener/route.ts`: Anthropic Messages API with tools (add_tasks, add_note, set_stage).
- `src/app/explore/page.tsx`: public vertical feed.
- `supabase/migrations/`: schema + RLS. `seeds` is private per user; `posts` is public and holds safe fields only (never notes, money or chats).

## Rules
- Don't use drei `<Html>` for labels (it crashed on mobile with React 19); use the Labels layer.
- No paid services, ads spend or plan upgrades without Ben's explicit approval.
- Explore needs moderation/reporting before any public launch.
