# Guzzy Home

A private shared space for household plans, notes, and movie nights.

## Stack

Next.js, Supabase Auth/Postgres, and OMDb.

## Setup

1. Create a Supabase project and run [supabase/migrations/202609300001_initial_household.sql](supabase/migrations/202609300001_initial_household.sql) in its SQL Editor.
2. Copy `.env.example` to `.env.local` and add the Supabase URL, publishable key, and OMDb key.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
OMDB_API_KEY=your_omdb_api_key
```

3. Create an email/password user in Supabase Authentication. The first sign-in creates the household.

```bash
npm install
npm run dev
```

Run `npm run lint` and `npm run build` before deploying.
