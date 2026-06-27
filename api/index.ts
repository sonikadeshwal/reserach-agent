import express from "express";
import cors from "cors";
import { Pool } from "pg";
import { runResearchAgent } from "./lib/research-agent";

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS research_records (
      id SERIAL PRIMARY KEY,
      company TEXT NOT NULL,
      facts TEXT NOT NULL,
      score TEXT NOT NULL,
      final_report TEXT NOT NULL,
      decision TEXT NOT NULL,
      generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

app.post("/api/research/analyze", async (req, res) => {
  try {
    await ensureTable();
    const { company } = req.body as { company: string };
    if (!company?.trim()) {
      res.status(400).json({ error: "company is required" });
      return;
    }

    const result = await runResearchAgent(company.trim());

    const { rows } = await pool.query(
      `INSERT INTO research_records (company, facts, score, final_report, decision, generated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id, company, facts, score, final_report AS "finalReport", decision, generated_at AS "generatedAt"`,
      [company.trim(), result.facts, result.score, result.finalReport, result.decision]
    );

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/research/history", async (req, res) => {
  try {
    await ensureTable();
    const { rows } = await pool.query(
      `SELECT id, company, facts, score, final_report AS "finalReport", decision, generated_at AS "generatedAt"
       FROM research_records ORDER BY generated_at DESC LIMIT 50`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default app;
