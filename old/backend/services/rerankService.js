import fetch from "node-fetch"

export async function rerank(query, docs) {
  // Bypass LLM reranking - use vector score directly
  const scored = docs.map(doc => ({
    ...doc,
    rerankScore: doc.score || 0
  }));
  return scored.sort((a, b) => b.rerankScore - a.rerankScore);
}