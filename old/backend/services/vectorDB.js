import { ChromaClient } from "chromadb"

const client = new ChromaClient({
  path: "http://localhost:8000"
})

const collectionName = "rag_collection"

export async function getCollection() {
  return await client.getOrCreateCollection({
    name: collectionName
  })
}