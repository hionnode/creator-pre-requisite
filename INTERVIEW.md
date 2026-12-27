# Build your data folder with an interview

The app works without this. The interview makes it yours: your dates, your goals, your writing questions and your first ideas. It is for the version that runs on your computer.

## Three ways to do it

- **With an AI assistant that can write files.** Open this folder in it and say: "Read INTERVIEW.md and interview me."
- **With an AI chat.** Paste this whole file in and answer the questions. Then save the files it gives you in the places named below.
- **By hand, or with a friend asking.** Answer on paper, then fill in the files yourself.

With an AI tool, your answers go to the company that runs it. Leave out client names, health details and anything else you want kept private.

## For whoever is asking

1. Ask one question at a time and wait for the answer.
2. If an answer is vague, ask once for a real example: "When did that last happen?" Then move on.
3. "I don't know" is a fine answer. Leave that setting out, and the app uses its default.
4. Keep the person's own words. Tidy the spelling if they agree, but don't improve, add or invent ideas.
5. Don't praise answers or push a niche, a style or a posting schedule.
6. Stop when they want to stop. Half an interview still makes a useful folder.
7. Before writing anything, show what you will save and ask if it's right.
8. Write only inside `data/`. If a file already exists, show what would change and ask first. Never delete anything there.
9. Never put answers in `public/` or in a commit. Those files can be seen by everyone.

## The questions

**The month**
1. When do you want to start, and when should this practice month end?
2. How much time do you have on a normal day? And on a bad one?
3. What should feel different by the end?

**What you talk about**

4. What do people ask you for help with?
5. What did you make, fix or explain recently that you were proud of?
6. What popular advice in your field do you disagree with? What happened that made you disagree?
7. What could you explain to a friend for ten minutes without notes?
8. Who do you want to help, and what do they get stuck on?

**Your taste**

9. Name something you saw lately and loved. Which exact part worked?
10. Name something that annoyed you. What was wrong with it?
11. Which do you most want to train: writing, speaking, design, or something else?

**What gets in the way**

12. When you have tried this before, what made you stop?
13. Which is hardest: finding ideas, writing, speaking or pressing record?

**Your tools**

14. Do you already have a place you like to write, or a recorder? Does it have a web address?

## Turning answers into files

| Answers | Where they go |
|---|---|
| 1 | `start` and `end` in `data/config.json` |
| 2, 3, 12, 13 | Goals in `targets`. If time is short or starting is hard, make them smaller. |
| 4 to 8 | `prompts`, as open questions, and first ideas in `data/items/` |
| 9, 10 | First saves in `data/items/`, only if they gave a reason |
| 11 | `aspects`, with the most important one first |
| 14 | `tools` |

The app has no setting for daily minutes. It shows about 45 minutes on a full day, and "Bad day?" cuts that to about six.

### data/config.json

Keep only the lines you need. Anything missing uses the default from `public/config.json`.

```json
{
  "start": "2030-01-01",
  "end": "2030-01-31",
  "targets": { "idea": 30, "page": 15, "take": 20, "save": 30 },
  "aspects": ["Speaking", "Writing", "Design"],
  "prompts": [
    "What do new gardeners worry about that doesn't matter?",
    "Which garden tool would you never buy again?"
  ],
  "tools": {
    "write": { "url": "https://example.com/new", "start": "" }
  }
}
```

- `prompts` should be questions, not finished lines or scripts. The person writes the answer.
- `tools.write` and `tools.speak` need a web address starting with `http://` or `https://`. `start` is an optional command shown if the page doesn't open.

### data/items/

One file for each thing, named after its `id`. Make a new id with `node -p "crypto.randomUUID()"`.

An idea, saved as `data/items/3f0c2a52-0d0e-4c39-9a53-6f1c1b7a2e11.json`:

```json
{
  "id": "3f0c2a52-0d0e-4c39-9a53-6f1c1b7a2e11",
  "kind": "idea",
  "date": "2030-01-01",
  "at": "2030-01-01T09:30:00.000Z",
  "title": "Why I stopped digging my vegetable beds"
}
```

A saved thing:

```json
{
  "id": "8b1d7c64-51b7-4a0f-8f0e-2f6f4f0f9d22",
  "kind": "save",
  "date": "2030-01-01",
  "at": "2030-01-01T09:35:00.000Z",
  "title": "A seed packet from the local shop",
  "why": "One drawing, three facts, nothing else",
  "link": "",
  "aspect": "Design",
  "verdict": "love"
}
```

- `date` is today's date where the person lives. `at` is the time now in UTC.
- `verdict` is `love` or `slop`. `aspect` must be one from their list.
- A save dated today also ticks off today's Collect step.
- Don't make `page`, `speak` or `take` files. Those record practice the person has really done.

## Check it

    npm run check-data

It names any file with a problem and changes nothing. Then run `npm start`, or reload the page if the app is already open.

Come back to the questions after a week or two. Change the settings if the person's answers have changed, and leave everything they made alone.
