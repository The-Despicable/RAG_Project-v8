import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { cosineSimilarity } from "../core/similarity.js"
import { embed } from "./embeddingService.js"
import { keywordScore } from "../core/keywordScore.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const docs = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/chunks_with_embeddings.json"))
)

export async function retrieve(query, topK = 2) {
  const queryEmbedding = await embed(query)

  const scored = docs.map(doc => {
    const vector = cosineSimilarity(queryEmbedding, doc.embedding)
    const keyword = keywordScore(query, doc.text)

    // weighted hybrid score
    const score = 0.7 * vector + 0.3 * keyword

    return {
      text: doc.text,
      vectorScore: vector,
      keywordScore: keyword,
      score
    }
  })

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
}