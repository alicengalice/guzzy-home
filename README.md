# Guzzy Home

Guzzy Home is a private household dashboard for the small things that need a shared place: plans, everyday tasks, notes, and movie nights.

## Features

- **Home dashboard:** add dated tasks under household chores, grocery trips, or admin and operations; mark them complete when they are done.
- **Shared notes:** keep short household notes in one place.
- **Movies and shows:** search OMDb, save a title to a watchlist, and drag it between **Watchlist**, **Watching**, and **Watched**.
- **Private household data:** each signed-in user works inside a household, with Supabase Row Level Security (RLS) limiting data access to its members.
- **Simple sign-in:** entering `admin` uses the email stored in `ADMIN_EMAIL`; an email address may also be submitted directly.

## Architecture

```mermaid
flowchart LR
	Browser[Browser\nReact dashboard] --> UI[Next.js App Router\npage.tsx]
	UI --> Auth[Auth API routes]
	UI --> Dashboard[Dashboard API route]
	UI --> Search[Movie search API route]

	Auth --> SupabaseAuth[Supabase Auth\nSession cookies]
	Dashboard --> Database[(Supabase Postgres\nRLS-protected household data)]
	Search --> OMDb[OMDb API]

	SupabaseAuth --> Database
```

## Components

| Component | Responsibility |
| --- | --- |
| `src/app/page.tsx` | Client dashboard, sign-in screen, task and note forms, movie shelves, drag-and-drop interactions. |
| `src/app/api/auth` | Signs users in/out and checks the current session. First successful sign-in initializes a household. |
| `src/app/api/dashboard/route.ts` | Household-scoped CRUD for media, tasks, and notes. |
| `src/app/api/movies/search/route.ts` | Protected server-side proxy to OMDb movie and series search. |
| `src/lib/supabase` and `src/proxy.ts` | Supabase SSR clients and session-cookie refresh. |
| `supabase/migrations` | Postgres tables, household initialization function, indexes, grants, and RLS policies. |

## Household Data

```mermaid
erDiagram
	PROFILES ||--o{ HOUSEHOLD_MEMBERS : joins
	HOUSEHOLDS ||--o{ HOUSEHOLD_MEMBERS : has
	HOUSEHOLDS ||--o{ MEDIA_ITEMS : stores
	HOUSEHOLDS ||--o{ TASKS : stores
	HOUSEHOLDS ||--o{ NOTES : stores
```

`profiles` is linked to a Supabase Auth user. A household owns its media items, tasks, and notes. The initial login creates a profile and an empty household when the user has not joined one yet.

## Local Setup

1. Create a Supabase project.
2. In Supabase **SQL Editor**, run [supabase/migrations/202609300001_initial_household.sql](supabase/migrations/202609300001_initial_household.sql).
3. In Supabase **Authentication -> Users**, create an email/password user.
4. Copy `.env.example` to `.env.local` and provide the values below. `ADMIN_EMAIL` must match the user created in Supabase.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
OMDB_API_KEY=your_omdb_api_key
ADMIN_EMAIL=your_supabase_login_email
```

5. Install and run the app:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, sign in as `admin` with the Supabase user's password, and the app will create the initial household.

## Vercel Deployment

1. Import the GitHub repository into Vercel.
2. Add the same four environment variables in **Project Settings -> Environment Variables** for Production. Add them for Preview too if you want preview deployments to connect to Supabase.
3. Push a commit to `main`; Vercel builds and deploys the production site automatically.

No custom domain is required. Vercel provides a `*.vercel.app` production address.

## Credits

- <a href="https://www.flaticon.com/free-icons/y2k" title="y2k icons">Y2k icons created by Eklip Studio - Flaticon</a>
- <a href="https://www.flaticon.com/free-icons/y2k" title="y2k icons">Y2k icons created by Magnific - Flaticon</a>
- <a href="https://www.flaticon.com/free-icons/writing" title="writing icons">Writing icons created by Magnific - Flaticon</a>

## Quality Checks

```bash
npm run lint
npm run build
```
