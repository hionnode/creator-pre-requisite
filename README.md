# Creator pre-requisite

A daily practice desk for the month before you start posting. You make things every day, and the app shows one next step and keeps everything.

Each day has four steps: **collect** one thing and say why, **write** one rough page, **speak** the idea out loud, and **record** one take. On a bad day, one save and a 60-second take is enough.

It never writes for you, never posts anything, and never counts missed days.

## Run it on your computer

You need [Node](https://nodejs.org) 20 or later. There is nothing to install.

    npm start

Open http://localhost:4880. Only your computer can reach it. Your work is saved in `data/`, which git ignores, so back that folder up yourself or use **Bank > Download a backup**.

- `PORT=5000 npm start` uses another port.
- `DATA_DIR=/path/to/folder npm start` keeps your work somewhere else.

## Make it yours

The easiest way is an interview. Open this folder in an AI assistant and say: "Read INTERVIEW.md and interview me." It asks about your month, your topics and your taste, then builds your `data/` folder. You can also answer the questions by hand. See [INTERVIEW.md](INTERVIEW.md).

To set it up yourself, copy `public/config.json` to `data/config.json` and keep only the lines you want to change. You can set your dates, targets and writing ideas.

If you already have a writing tool or a recorder, put its address in `tools`. The app then shows a button for it. `start` is the command it suggests if that page doesn't open.

    { "tools": { "write": { "url": "http://localhost:8000/new", "start": "my-editor" } } }

Run `npm run check-data` to check your files.

Don't edit `public/config.json` with personal details, because that file is public.

## Put it on Cloudflare

    npx wrangler deploy

This uploads `public/` only. Your `data/` folder stays on your computer. The online version has no server or accounts, so each visitor's work stays in their own browser and doesn't move between devices. Use the backup to move it.

## Test

    npm test

## Licence

MIT. The fonts in `public/fonts/` are Space Grotesk and Space Mono, under the SIL Open Font Licence.
