import fs from "fs"
import fetch from "node-fetch"
import { chunkText } from "../core/chunker.js"

const docs = JSON.parse(fs.readFileSync("../backend/data/docs.json"))

async function embed(text) {
  const res = await fetch("http://localhost:11434/api/embeddings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "nomic-embed-text",
      prompt: text
    })
  })

  const data = await res.json()
  return data.embedding
}

async function run() {
  const allChunks = []

  for (const doc of docs) {
    const chunks = chunkText(doc.text)

    for (const chunk of chunks) {
      console.log("Embedding chunk:", chunk.slice(0, 50))

      const embedding = await embed(chunk)

      allChunks.push({
        text: chunk,
        embedding
      })
    }
  }

  fs.writeFileSync(
    "../backend/data/chunks_with_embeddings.json",
    JSON.stringify(allChunks, null, 2)
  )

  console.log("✅ Chunk embeddings saved")
}

run()