const MAX_TOTAL_LATENCY = 8000

function buildMessages(messages) {
  const MAX_TURNS = 8
  const system = messages.find(m => m.role === "system")
  const recent = messages.filter(m => m.role !== "system").slice(-MAX_TURNS * 2)

  if (messages.length > 40) {
    const oldMessages = messages.filter(m => m.role !== "system").slice(0, -MAX_TURNS * 2)
    const summary = `Summary of earlier conversation (${oldMessages.length} messages):\n` +
      oldMessages.map(m => m.content).join("\n").slice(0, 500) + "..."
    recent.unshift({ role: "system", content: summary })
  }

  return system ? [system, ...recent] : recent
}

const LOCAL_URL = "http://localhost:11434/v1/chat/completions"
const CLOUD_URL = "https://openrouter.ai/api/v1/chat/completions"

async function callLocalModelStream(messages, context, query, res) {
  console.log("📤 Starting local stream...")
  
  const response = await fetch(LOCAL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gemma:2b",
      stream: true,
      messages: [
        { role: "system", content: "You are a helpful AI assistant." },
        ...messages,
        { role: "user", content: `Context:\n${context}\n\nQuestion:\n${query}` }
      ],
      temperature: 0.7
    })
  })

  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let fullResponse = ""

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    const chunk = decoder.decode(value)
    const lines = chunk.split("\n")

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const data = line.slice(6)
        if (data === "[DONE]") continue

        try {
          const parsed = JSON.parse(data)
          const token = parsed.choices?.[0]?.delta?.content
          if (token) {
            fullResponse += token
            res.write(`data: ${JSON.stringify({ type: "token", content: token, source: "local" })}\n\n`)
          }
        } catch (e) {
        }
      }
    }
  }

  return fullResponse
}

async function callCloudModelStream(messages, context, query, res) {
  const response = await fetch(CLOUD_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:3000",
      "X-Title": "RAG Chat"
    },
    body: JSON.stringify({
      model: "google/gemma-3-27b-it",
      stream: true,
      messages: [
        { role: "system", content: "You are a helpful AI assistant." },
        ...messages,
        { role: "user", content: `Context:\n${context}\n\nQuestion:\n${query}` }
      ],
      temperature: 0.7
    })
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`HTTP ${response.status}: ${errorText.slice(0, 100)}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let fullResponse = ""

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    const chunk = decoder.decode(value)
    const lines = chunk.split("\n")

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const data = line.slice(6)
        if (data === "[DONE]") continue

        try {
          const parsed = JSON.parse(data)
          const token = parsed.choices?.[0]?.delta?.content
          if (token) {
            fullResponse += token
            res.write(`data: ${JSON.stringify({ type: "token", content: token, source: "cloud" })}\n\n`)
          }
        } catch (e) {
        }
      }
    }
  }

  return fullResponse
}

async function callLocalModel(messages, context, query) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const res = await fetch(LOCAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: "gemma:2b",
        messages: [
          { role: "system", content: "You are a helpful AI assistant." },
          ...messages,
          { role: "user", content: `Context:\n${context}\n\nQuestion:\n${query}` }
        ],
        temperature: 0.7
      })
    })
    clearTimeout(timeout)

    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    return data.choices?.[0]?.message?.content?.trim() || "No response"
  } catch (err) {
    clearTimeout(timeout)
    throw err
  }
}

async function callCloudModel(messages, context, query) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error("AUTH: No API key configured")
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)

  try {
    const res = await fetch(CLOUD_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "RAG Chat"
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "google/gemma-3-27b-it",
        messages: [
          { role: "system", content: "You are a helpful AI assistant." },
          ...messages,
          { role: "user", content: `Context:\n${context}\n\nQuestion:\n${query}` }
        ],
        temperature: 0.7
      })
    })
    clearTimeout(timeout)

    if (!res.ok) {
      const errorText = await res.text()
      throw new Error(`HTTP ${res.status}: ${errorText.slice(0, 100)}`)
    }

    const data = await res.json()
    return data.choices?.[0]?.message?.content?.trim() || "No response"
  } catch (err) {
    clearTimeout(timeout)
    throw err
  }
}

function cleanupAnswer(answer) {
  return answer
    .replace(/^Sure.*?:\s*/i, "")
    .replace(/\*\*/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\\u003c/g, "<")
    .replace(/\\u003e/g, ">")
    .replace(/\n+/g, " ")
    .trim()
}

export async function generate(query, context, chatHistory = [], mode) {
  const startTime = Date.now()
  const metrics = {
    requestedMode: mode,
    effectiveMode: mode,
    fallback: false,
    fallbackReason: null,
    latency: 0,
    model: null
  }

  console.log("📡 Requested mode:", mode)
  console.log("🔍 Context:", context.slice(0, 80) + "...")

  const filteredHistory = buildMessages(chatHistory)

  if (metrics.effectiveMode === "cloud") {
    if (!process.env.OPENROUTER_API_KEY) {
      console.warn("⚠️ AUTH: No API key → forcing local (fast-fail)")
      metrics.effectiveMode = "local"
      metrics.fallbackReason = "no_api_key"
    }

    if (Date.now() - startTime > MAX_TOTAL_LATENCY) {
      console.warn("⏱ LATENCY: Budget exceeded → forcing local (fast-fail)")
      metrics.effectiveMode = "local"
      metrics.fallbackReason = "latency_budget"
    }
  }

  metrics.model = metrics.effectiveMode === "cloud" ? "google/gemma-3-27b-it" : "gemma:2b"
  console.log("🎯 Using model:", metrics.effectiveMode === "cloud" ? "OpenRouter" : "Ollama", `(${metrics.model})`)

  try {
    let answer
    if (metrics.effectiveMode === "cloud") {
      console.log("🌐 Calling OpenRouter...")
      answer = await callCloudModel(filteredHistory, context, query)
    } else {
      console.log("🏠 Calling Ollama...")
      answer = await callLocalModel(filteredHistory, context, query)
    }

    answer = cleanupAnswer(answer)
    metrics.latency = Date.now() - startTime
    console.log("✅ Response received in", metrics.latency + "ms")
    console.log("📊 Metrics:", JSON.stringify(metrics))

    return answer
  } catch (err) {
    console.error("❌ Primary call failed:", err.message)

    if (metrics.effectiveMode === "cloud") {
      metrics.fallback = true
      metrics.effectiveMode = "local"

      if (!process.env.OPENROUTER_API_KEY || err.message.includes("401") || err.message.includes("403")) {
        metrics.fallbackReason = "auth_error"
        console.warn("⚠️ AUTH_ERROR → Falling back to local")
      } else if (err.name === "AbortError" || err.message.includes("aborted")) {
        metrics.fallbackReason = "timeout"
        console.warn("⚠️ TIMEOUT → Falling back to local")
      } else if (err.message.includes("429")) {
        metrics.fallbackReason = "rate_limit"
        console.warn("⚠️ RATE_LIMIT → Falling back to local")
      } else {
        metrics.fallbackReason = "unknown_error"
        console.warn("⚠️ CLOUD_ERROR → Falling back to local")
      }

      console.log("🔄 Retrying with local model...")
    } else {
      console.error("❌ Local model also failed:", err.message)
      metrics.latency = Date.now() - startTime
      console.log("📊 Final metrics:", JSON.stringify(metrics))
      return "I apologize, but I'm having trouble generating a response right now. Please try again."
    }

    try {
      let answer = await callLocalModel(filteredHistory, context, query)
      answer = cleanupAnswer(answer)
      metrics.latency = Date.now() - startTime
      metrics.model = "gemma:2b"
      console.log("✅ Fallback response received in", metrics.latency + "ms")
      console.log("📊 Metrics:", JSON.stringify(metrics))
      return answer
    } catch (fallbackErr) {
      console.error("❌ Fallback also failed:", fallbackErr.message)
      metrics.latency = Date.now() - startTime
      console.log("📊 Final metrics:", JSON.stringify(metrics))
      return "I apologize, but I'm having trouble generating a response right now. Please try again."
    }
  }
}

export async function streamGenerate(query, context, chatHistory, mode, res, startTime, endResponse) {
  const metrics = {
    requestedMode: mode,
    effectiveMode: mode,
    fallback: false,
    fallbackReason: null,
    latency: 0,
    model: null
  }

  console.log("📡 Stream Requested mode:", mode)

  const filteredHistory = buildMessages(chatHistory)
  let fullResponse = ""

  if (metrics.effectiveMode === "cloud") {
    if (!process.env.OPENROUTER_API_KEY) {
      console.warn("⚠️ AUTH: No API key → forcing local (fast-fail)")
      metrics.effectiveMode = "local"
      metrics.fallbackReason = "no_api_key"
      res.write("data: " + JSON.stringify({ type: "fallback", reason: "no_api_key", message: "No API key configured, using local model" }) + "\n\n")
    }

    if (Date.now() - startTime > MAX_TOTAL_LATENCY) {
      console.warn("⏱ LATENCY: Budget exceeded → forcing local (fast-fail)")
      metrics.effectiveMode = "local"
      metrics.fallbackReason = "latency_budget"
      res.write("data: " + JSON.stringify({ type: "fallback", reason: "latency_budget", message: "Latency too high, using local model" }) + "\n\n")
    }
  }

  metrics.model = metrics.effectiveMode === "cloud" ? "google/gemma-3-27b-it" : "gemma:2b"
  console.log("🎯 Stream Using model:", metrics.model)

  res.write("data: " + JSON.stringify({ type: "start", model: metrics.model }) + "\n\n")

  let success = false

  if (metrics.effectiveMode === "cloud") {
    try {
      console.log("🌐 Streaming from OpenRouter...")
      fullResponse = await callCloudModelStream(filteredHistory, context, query, res)
      success = true
    } catch (err) {
      console.error("❌ Cloud stream failed:", err.message)
      metrics.fallback = true

      if (!process.env.OPENROUTER_API_KEY || err.message.includes("401") || err.message.includes("403")) {
        metrics.fallbackReason = "auth_error"
      } else if (err.name === "AbortError" || err.message.includes("aborted")) {
        metrics.fallbackReason = "timeout"
      } else if (err.message.includes("429")) {
        metrics.fallbackReason = "rate_limit"
      } else {
        metrics.fallbackReason = "unknown_error"
      }

      console.warn("⚠️ Falling back to local (reason: " + metrics.fallbackReason + ")")
      res.write("data: " + JSON.stringify({ type: "fallback", reason: metrics.fallbackReason, message: "Switched to local model due to " + metrics.fallbackReason }) + "\n\n")
    }
  }

  if (!success) {
    console.log("🏠 Streaming from Ollama...")
    try {
      fullResponse = await callLocalModelStream(filteredHistory, context, query, res)
      metrics.effectiveMode = "local"
      metrics.model = "gemma:2b"
    } catch (err) {
      console.error("❌ Local stream also failed:", err.message)
      res.write("data: " + JSON.stringify({ type: "error", message: "Stream failed" }) + "\n\n")
    }
  }

  metrics.latency = Date.now() - startTime

  if (!metrics.model) {
    metrics.model = metrics.effectiveMode === "cloud" ? "google/gemma-3-27b-it" : "gemma:2b"
  }

  console.log("📊 Stream Metrics:", JSON.stringify(metrics))
  res.write("data: " + JSON.stringify({ type: "metrics", data: metrics }) + "\n\n")
  res.write("data: [DONE]\n\n")

  if (endResponse) endResponse()

  return fullResponse
}