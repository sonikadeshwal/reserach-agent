# AI Investment Research Agent

An AI-powered investment research tool built with React, Vite, LangGraph.js, Groq, and Tavily. Enter any company name and get a structured research report with scoring and an INVEST / HOLD / PASS recommendation.

## Tech Stack

- **Frontend**: React 18 + Vite + Tailwind CSS v4 + shadcn/ui
- **Backend**: Express 5 (Vercel Serverless Function)
- **AI Pipeline**: LangGraph.js (3-node graph: Research → Score → Report)
- **LLM**: Groq (`llama-3.1-8b-instant`)
- **Web Search**: Tavily Search API
- **Database**: PostgreSQL (history persistence)

---

## Deploy to Vercel

### Step 1 — Set up a free Postgres database

Use [Neon](https://neon.tech) (free tier):
1. Sign up at neon.tech
2. Create a new project
3. Copy the **Connection string** (starts with `postgresql://...`)

### Step 2 — Get API keys

| Key | Where to get it |
|-----|----------------|
| `GROQ_API_KEY` | [console.groq.com](https://console.groq.com) — free |
| `TAVILY_API_KEY` | [app.tavily.com](https://app.tavily.com) — free tier available |
| `DATABASE_URL` | Neon connection string from Step 1 |

### Step 3 — Deploy

1. Push this folder to a **GitHub repository**
2. Go to [vercel.com](https://vercel.com) → **New Project** → Import your repo
3. In **Environment Variables**, add:
   - `GROQ_API_KEY`
   - `TAVILY_API_KEY`
   - `DATABASE_URL`
4. Click **Deploy**

Vercel auto-detects the Vite build. The `vercel.json` routes `/api/*` to the serverless Express function and everything else to the built React app.

---

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Create .env file
cp .env.example .env
# Fill in your keys in .env

# 3. Start both frontend and backend
npm run dev
```

Open http://localhost:5173

---

## Project Structure

```
├── api/
│   ├── index.ts              # Express serverless function (all API routes)
│   └── lib/
│       └── research-agent.ts # LangGraph pipeline
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── lib/
│   │   └── api.ts            # React Query hooks for API calls
│   ├── pages/
│   │   ├── home.tsx
│   │   └── history.tsx
│   └── components/
│       ├── layout.tsx
│       ├── markdown-renderer.tsx
│       └── ui/               # shadcn/ui components
├── index.html
├── vite.config.ts
├── vercel.json               # Vercel routing config
└── package.json
```

## AI Pipeline

```
User Input (company name)
        │
        ▼
  [Research Node]  ← Tavily web search + Groq LLM
        │           → 5 key investment facts
        ▼
  [Scoring Node]   ← Groq LLM
        │           → 5-dimension score (0-10) + Overall Score + INVEST/HOLD/PASS
        ▼
  [Report Node]    ← Groq LLM
                    → Full markdown investment report
```
