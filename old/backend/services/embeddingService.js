import fetch from "node-fetch"

export async function embed(text) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch("http://localhost:11434/api/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: "nomic-embed-text",
        prompt: text
      })
    });

    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error("Embedding failed");
    }

    const data = await res.json();
    return data.embedding;
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}