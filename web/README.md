# Counterpick web app

The website version of the counter assistant: a static page plus one serverless function (`api/counters.js`).

## Run it locally

```bash
cd web
npm install
npm run data     # reads ../data/matchups_aggregated_1000.csv, writes server-data/matchups.json
npm run dev
```

Run `npm run data` again whenever the notebook makes a new CSV (pass a path to use a different file). `npm test` checks that the scores match `logic/scoring.py`; it needs the Python `.venv`.

`npm run images` rebuilds the web-sized art from the full-size renders in `../data/champs`. You only need it when a new champion comes out.

## Deploy to Vercel

The match data is ignored by Git, so deploy from your computer with the Vercel CLI. A deployment triggered by a GitHub push would not include the data.

```bash
cd web
npx vercel          # preview
npx vercel --prod   # live
```

`.vercelignore` replaces `.gitignore` for the CLI, which is how `server-data` gets uploaded. The data stays on the server: visitors only receive the picks and records for the draft they enter.

Before sharing the link widely, register the app in the [Riot Developer Portal](https://developer.riotgames.com/), because public products need Riot's approval.

## How it differs from the command line version

- It only suggests champions with at least 10 recorded games in your role. The command line version can suggest champions from other lanes when a matchup has little data.
- Champions already picked by either team are left out.
