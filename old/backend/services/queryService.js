import { retrieve } from "./retrievalService.js"
import { buildContext } from "../core/contextBuilder.js"
import { generate, streamGenerate } from "./generationService.js"
import { rerank } from "./rerankService.js"

export async function handleQuery(query, chatHistory = [], mode = "local") {
  console.log("Query:", query, "| Mode:", mode)
  const start = Date.now()

  const retrievedDocs = await retrieve(query, 5)
  console.log("Retrieved:", retrievedDocs.length, "docs")

  const rerankedDocs = await rerank(query, retrievedDocs)
  console.log("Reranked:", rerankedDocs.length, "docs")

  const topDocs = rerankedDocs.slice(0, 2)
  const context = buildContext(topDocs)
  console.log("Context built, calling generate...")

  const answer = await generate(query, context, chatHistory, mode)

  return {
    answer,
    sources: topDocs,
    time: Date.now() - start
  }
}

export async function handleQueryStream(query, chatHistory, mode, res, endResponse) {
  console.log("Stream Query:", query, "| Mode:", mode)
  const startTime = Date.now()

  const retrievedDocs = await retrieve(query, 5)
  const topDocs = retrievedDocs.slice(0, 2)
  const context = buildContext(topDocs)

  return await streamGenerate(query, context, chatHistory, mode, res, startTime, endResponse)
}