# Allotment

A living 3D garden for your ideas and businesses. Every idea is a seed in a raised bed; it grows from seed to harvest as the business does. Step into any plot to manage it with the Gardener, an AI co-founder, plus tasks, money and notes. **Explore** is an endless public feed of shared ideas for inspiration.

## Stack
- **Next.js 15** (App Router, TypeScript, Tailwind 4), hosted on **Vercel**
- **React Three Fiber + drei** for the 3D world (floating island, procedural plants, fly-to camera, live day/night)
- **Zustand** for state; device storage first, synced to **Supabase** when signed in
- **Supabase**: magic-link auth, `seeds` (private, RLS) and `posts` (public Explore feed, safe fields only)
- `/api/gardener`: server route that calls the Anthropic API with tools (add tasks, notes, change stage)

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in what you have
npm run dev
```

## Connect Supabase
1. Create a project at supabase.com (free tier is fine).
2. SQL editor → paste and run `supabase/migrations/0001_init.sql`.
3. Authentication → URL configuration → set Site URL to your Vercel URL and add it to Redirect URLs.
4. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel → Project → Settings → Environment Variables, then redeploy.

## Controls
Drag to orbit, scroll to zoom, click a bed to fly in, `1`–`9` jump between businesses, `P` plants a seed, `Esc` returns to the overview.

## Roadmap
Referrals, payments, built-in banking (via a regulated partner), boosted posts and promotions on Explore, likes/follows, a native mobile companion.
