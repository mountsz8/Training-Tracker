# Training Tracker

Web app to manage employee training records and certifications. Tracks expiration dates, sends alerts, and syncs in real-time across multiple users.

## What it does

- Employee registration with ID, department, and hire date
- Configurable training catalog (safety certs, equipment licenses, etc.)
- Expiration tracking with color-coded status (green/yellow/red)
- Required training enforcement per department
- Renewal with history
- Department transfers
- Batch training (apply the same training to multiple employees at once)
- Dashboard with charts
- Automatic backups
- Works offline (PWA)

## Stack

Vanilla HTML, CSS, and JS — no React, no bundler, no node_modules. Supabase handles the database (PostgreSQL), auth, and realtime sync. Deployed on Vercel.

## Project structure

```
index.html              → main page
styles.css              → styles
app.js                  → main logic, modals, CRUD
state.js                → centralized state management
storage.js              → Supabase sync + localStorage fallback
auth.example.js         → auth template (copy to auth.js)
config.example.js       → Supabase config template (copy to config.js)
seed-data.example.js    → seed data template (copy to seed-data.js)
sw.js                   → service worker (offline support)
manifest.json           → PWA manifest
vercel.json             → deploy config
supabase-schema.sql     → database schema
```

## Getting started

### Supabase setup

1. Create an account at [supabase.com](https://supabase.com) and a new project
2. In the SQL Editor, paste the contents of `supabase-schema.sql` and run it
3. Go to Authentication > Providers and disable "Confirm email"
4. In Project Settings > API, copy the URL and anon key

### Configure

```bash
cp config.example.js config.js
cp auth.example.js auth.js
cp seed-data.example.js seed-data.js
```

Open `config.js` and replace the placeholder values with your Supabase URL and anon key.

### Deploy

Upload the entire folder to [Vercel](https://vercel.com). Done.

### Seed data

If it's your first time, open the browser console and run `seedDatabase()` to insert the sample trainings and employees.

## How it works

The browser loads static files directly from Vercel. `storage.js` detects if Supabase is available — if so, it uses it as the source of truth with WebSocket sync. If offline, it falls back to localStorage.

All users share a single database record (`id='shared'`). When someone edits, Supabase notifies everyone in real-time. Conflicts are resolved by timestamp — newest data wins.

Auth uses the employee ID as an internal email (`id@company.local`). Rate limiting: 4 failed attempts locks the account for 2 hours.

## Security

- Passwords stored in Supabase Auth, never in code
- Row Level Security on the database
- `config.js` and `seed-data.js` are in `.gitignore`
- Automatic backups keep the last 10 snapshots

## .example files

These are templates. Copy them, rename (remove `.example`), and fill in real data. The actual files stay on your machine only.

## License

MIT
