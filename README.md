# MarketMate AI

A prototype marketing assistant for small businesses (cafés, shops, restaurants, home businesses).
It writes captions, plans campaigns, finds customer segments and shows analytics.

**Stack:** plain HTML/CSS/JavaScript (no frameworks) · GSAP 3.12 + ScrollTrigger · Chart.js 4 ·
Node.js 18+ with Express · Google Gemini (`gemini-1.5-flash`) · JSON files instead of a database.

## Run it

```bash
npm install
cp .env.example .env      # optional: add your GEMINI_API_KEY
npm start
```

Open **http://localhost:3000**.

No API key? No problem. The app falls back to built-in **mock AI answers**, and the badge in the
top bar says "Mock AI". With a key it says "Gemini live". Get a free key at https://aistudio.google.com/apikey.

> Tip: Google retires old model names over time. If Gemini returns errors, set
> `GEMINI_MODEL` in `.env` to a current Flash model. The app keeps working with mock answers meanwhile.

## Folder map

```
marketmate-ai/
├── package.json
├── .env.example           copy to .env and add GEMINI_API_KEY
├── server/
│   ├── server.js          Express app, static files and /api routes
│   ├── gemini.js          Gemini calls, JSON validation, retry, mock answers
│   └── store.js           JSON file storage with a simple write lock
├── data/                  businesses, products, campaigns, analytics (.json)
├── styles/                base.css (shared) + one CSS file per page
├── scripts/               api.js, animations.js (shared) + one JS module per page
└── index, profile, products, content, planner, segments, analytics (.html)
```

## API

| Method | Route | What it does |
|---|---|---|
| GET / POST | `/api/business` | read / save the business profile |
| GET / POST | `/api/products` | list / add products |
| GET / POST | `/api/campaigns` | list / save campaign drafts |
| GET | `/api/analytics` | KPIs and monthly trend |
| POST | `/api/ai/captions` | `{ productId, platform, tone }` → 3 captions |
| POST | `/api/ai/campaigns` | `{ productId, audience }` → 3 campaign ideas |
| POST | `/api/ai/segments` | → 3 customer segments |
| POST | `/api/ai/offers` | `{ segments }` → 2 offers with rationale |
| POST | `/api/ai/improve` | → improvement suggestions |
| GET | `/api/status` | `{ mock: true/false }` |

AI routes answer with `{ data, mock }`.

## How it works (for students)

1. **Browser** pages call `fetch('/api/...')` through `scripts/api.js`.
2. **server.js** validates the input and either reads/writes JSON (`store.js`) or asks the AI (`gemini.js`).
3. **gemini.js** sends a prompt that demands JSON, checks the reply has the right shape, retries once,
   and falls back to mock data. The API key never leaves the server.
4. **store.js** queues every write one after another (a "lock") so two requests cannot corrupt a file.
5. **animations.js** holds every GSAP effect. If the visitor has "reduce motion" enabled, they are skipped.

To reset the sample data, restore the files in `data/` from git or from this README's seed values.

## Ideas to extend

- Edit and delete products and campaigns
- Mark a draft campaign as "active" and enter its results
- Add login so several businesses can use the app (this will need a real database)
