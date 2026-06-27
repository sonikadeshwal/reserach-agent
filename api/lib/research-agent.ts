import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { ChatGroq } from "@langchain/groq";
import { TavilySearch } from "@langchain/tavily";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";

const ResearchAnnotation = Annotation.Root({
  company: Annotation<string>({ reducer: (_prev, next) => next, default: () => "" }),
  facts: Annotation<string>({ reducer: (_prev, next) => next, default: () => "" }),
  score: Annotation<string>({ reducer: (_prev, next) => next, default: () => "" }),
  finalReport: Annotation<string>({ reducer: (_prev, next) => next, default: () => "" }),
  decision: Annotation<string>({ reducer: (_prev, next) => next, default: () => "" }),
});

type ResearchState = typeof ResearchAnnotation.State;

function getLLM() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is not set");
  return new ChatGroq({ model: "llama-3.1-8b-instant", apiKey });
}

async function researchNode(state: ResearchState): Promise<Partial<ResearchState>> {
  const llm = getLLM();
  let searchContext = "";

  const tavilyKey = process.env.TAVILY_API_KEY;
  if (tavilyKey) {
    try {
      const tavily = new TavilySearch({ maxResults: 5, tavilyApiKey: tavilyKey });
      const raw = await tavily.invoke({ query: `${state.company} investment analysis financial performance 2024 2025` });
      const parsed = typeof raw === "string" ? raw : JSON.stringify(raw);
      searchContext = parsed.slice(0, 3000);
    } catch (err) {
      console.warn("Tavily search failed, proceeding with LLM knowledge only", err);
    }
  }

  const messages = [
    new SystemMessage(
      "You are an expert financial analyst. Provide concise, factual, investment-relevant information. Use markdown formatting with bullet points."
    ),
    new HumanMessage(
      `Based on the following search results and your knowledge, provide exactly 5 bullet points explaining why an investor should or should not consider investing in ${state.company}. Focus on: business model, revenue/growth, competitive position, risks, and market opportunity.\n\nSearch context:\n${searchContext || "No search results — use your knowledge."}\n\nFormat each bullet as: **[Key Factor]**: [Explanation]`
    ),
  ];

  const response = await llm.invoke(messages);
  const facts = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
  return { facts };
}

async function scoreNode(state: ResearchState): Promise<Partial<ResearchState>> {
  const llm = getLLM();

  const messages = [
    new SystemMessage(
      "You are an expert financial analyst specializing in investment scoring. Be precise and data-driven. Use markdown formatting."
    ),
    new HumanMessage(
      `Based on these investment facts about ${state.company}:\n\n${state.facts}\n\nProvide a confidence score (0-10) for investing in this company across these dimensions:\n\n1. **Growth Potential** (score/10): [reasoning]\n2. **Financial Health** (score/10): [reasoning]\n3. **Competitive Moat** (score/10): [reasoning]\n4. **Management & Strategy** (score/10): [reasoning]\n5. **Risk Profile** (score/10, where 10 = lowest risk): [reasoning]\n\nThen provide an **Overall Score**: X/10\n\nEnd with a one-word verdict on its own line: INVEST (overall >= 6.5), HOLD (5.0-6.4), or PASS (< 5.0)`
    ),
  ];

  const response = await llm.invoke(messages);
  const score = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
  return { score };
}

async function reportNode(state: ResearchState): Promise<Partial<ResearchState>> {
  const llm = getLLM();
  const now = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const messages = [
    new SystemMessage(
      `You are a senior investment analyst writing a professional research report. Today's date is ${now}. Use markdown formatting. Be authoritative and clear.`
    ),
    new HumanMessage(
      `Write a concise investment research report for ${state.company} dated ${now}.\n\nResearch Facts:\n${state.facts}\n\nConfidence Scores:\n${state.score}\n\nStructure the report as:\n## Investment Summary\n[2-3 sentence executive summary with clear INVEST / HOLD / PASS recommendation]\n\n## Key Findings\n[3-4 bullet points of most important facts]\n\n## Risk Factors\n[2-3 key risks]\n\n## Conclusion\n[Final recommendation with reasoning]\n\n---\n*Report generated ${now} by AI Investment Research Agent*`
    ),
  ];

  const response = await llm.invoke(messages);
  const finalReport = typeof response.content === "string" ? response.content : JSON.stringify(response.content);

  const decisionMatch = state.score.match(/\b(INVEST|HOLD|PASS)\b/);
  const decision = decisionMatch ? decisionMatch[1] : "HOLD";

  return { finalReport, decision };
}

export async function runResearchAgent(company: string) {
  const graph = new StateGraph(ResearchAnnotation)
    .addNode("research", researchNode)
    .addNode("scoring", scoreNode)
    .addNode("report", reportNode)
    .addEdge(START, "research")
    .addEdge("research", "scoring")
    .addEdge("scoring", "report")
    .addEdge("report", END)
    .compile();

  const result = await graph.invoke({ company });

  return {
    facts: (result.facts as string) ?? "",
    score: (result.score as string) ?? "",
    finalReport: (result.finalReport as string) ?? "",
    decision: (result.decision as string) ?? "HOLD",
  };
}
