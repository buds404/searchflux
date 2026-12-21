# SearchFlux app (phase 1)

The product behind searchflux.netlify.app. It asks AI search engines the
questions a brand's buyers ask, several times each, and reports how often the
brand is named, who is named instead, which sites the engines cite, and the
top five fixes with drafts.

The marketing site in `../site` is separate and unaffected: Netlify only
publishes `site/`.

## Stack

Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Supabase (Postgres and
Auth), Prisma 7, Inngest for scheduled scans, Vitest.

## How it works

1. **Onboarding.** Brand, website, category, audience and up to five
   competitors. Buyer prompts are suggested (by Gemini when a key is set,
   from templates otherwise) and the owner picks up to 25.
2. **Scans.** Every active prompt runs 3 to 5 times on each engine. Each answer
   is stored verbatim with its query, engine, model, time, latency, cost and
   citations (`samples`, `mentions`, `citations`).
3. **Analysis** is plain code, not AI: whole-word name and domain matching,
   position order, and citation domains. See `src/lib/analysis`.
4. **Fixes.** Ranked by how many answers each could change: comparison page,
   outreach to sites that cite rivals, FAQ with FAQPage JSON-LD, an
   engine-specific checklist, and Organization JSON-LD. Unknown facts are left
   as `[bracketed]` blanks.
5. **Schedule.** Inngest re-runs every brand on Mondays at 6 AM Manila time.
   Without Inngest configured, manual scans run in-process.

## Engines and cost

| Engine | Status | Cost |
|---|---|---|
| Demo | On for every new brand | Free. Generated sample answers, clearly labelled |
| Gemini (Google Search grounding) | On when `GEMINI_API_KEY` is set | Free tier. Paced at about 9 calls a minute, with backoff on 429 |
| ChatGPT (OpenAI web search) | Off | Paid. Needs key, `OPENAI_MODEL` and `ENGINE_OPENAI_ENABLED=true` |
| Perplexity (Sonar) | Off | Paid. Needs key and `ENGINE_PERPLEXITY_ENABLED=true` |
| Google AI Overviews (SerpApi) | Off | Paid. Needs key and `ENGINE_AIO_ENABLED=true` |

A paid engine never runs from a key alone; its switch must also be true.

## Security

- **Tenant isolation in the database.** Row-level security policies
  (`prisma/migrations/*_row_level_security`) limit every row to the brand's
  owner. The app runs tenant queries through `asTenant()` in `src/lib/db.ts`,
  which switches to Supabase's `authenticated` role with the user's id for
  that transaction, so a missing `where` can't leak another tenant's data.
  Triggers also stop rows from pointing at another brand's runs or prompts.
- **Sessions** are verified with `supabase.auth.getClaims()` on every request.
- **Secrets** are read only on the server (`src/lib/env.ts`, `server-only`).
  Engine keys go in headers, not URLs. Nothing secret is committed;
  `.env*` is ignored except `.env.example`.
- **Headers.** Per-request CSP with a script nonce (`src/proxy.ts`), HSTS,
  `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy.
- **Input** is validated with Zod in every server action. Answers are
  rendered as text, never HTML. Citation links must be http(s) and open with
  `rel="noopener noreferrer nofollow"`.

## Setup

1. Create a Supabase project. In Authentication > URL configuration, set the
   site URL, and point the confirm-signup email template at
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
2. `cp .env.example .env.local` and fill in the Supabase values.
3. `npm install`
4. `npm run db:migrate` (uses `DIRECT_URL`)
5. `npm run dev` and open http://localhost:3000

Optional: add `GEMINI_API_KEY` from aistudio.google.com/apikey, then switch a
brand to live in its Settings. For the scheduler locally, run
`npx inngest-cli@latest dev` and set `INNGEST_DEV=1`.

## Deploy

Vercel works with the root directory set to `app/`. Add the same environment
variables, plus `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` from the
Inngest dashboard, and sync `https://<your-domain>/api/inngest` in Inngest.

## Checks

    npm run typecheck
    npm run lint
    npm test
