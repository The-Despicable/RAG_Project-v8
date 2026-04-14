import express from "express"
import cors from "cors"
import multer from "multer"
import rateLimit from 'express-rate-limit'
import { handleQuery, handleQueryStream } from "./services/queryService.js"
import { dbPromise } from "./db-promise.js"
import fs from 'fs'
import { PDFParse } from 'pdf-parse'
import { chunkText } from './core/chunker.js'
import { getCollection } from './services/vectorDB.js'
import { embed } from './services/embeddingService.js'

const app = express()
app.use(express.json())
app.use(cors())

// Initialize database
const initDB = async () => {
  const db = await dbPromise
  await db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sessionId TEXT,
      role TEXT,
      content TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)
}

initDB()

// health
app.get("/", (req, res) => {
  res.json({ message: "RAG Server running" })
})

// Model routing function
function selectModel(query) {
  const q = query.toLowerCase();
  const isSimple =
    q.length < 80 &&
    !q.includes("explain") &&
    !q.includes("why") &&
    !q.includes("how") &&
    !q.includes("analyze");
  return isSimple ? "local" : "cloud";
}

// Validation middleware for query params (used by stream endpoint)
function validateQueryParams(req, res, next) {
  const { query, sessionId } = req.query

  if (typeof query !== 'string' || query.length === 0) {
    res.writeHead(400, { "Content-Type": "application/json" })
    res.end(JSON.stringify({ error: "Query required" }))
    return
  }

  if (query.length > 5000) {
    res.writeHead(400, { "Content-Type": "application/json" })
    res.end(JSON.stringify({ error: "Query too long (max 5000 characters)" }))
    return
  }

  if (sessionId && !/^[a-zA-Z0-9_-]{1,100}$/.test(sessionId)) {
    res.writeHead(400, { "Content-Type": "application/json" })
    res.end(JSON.stringify({ error: "Invalid sessionId format" }))
    return
  }

  next()
}

// Validation middleware for body (used by POST endpoints)
function validateBody(req, res, next) {
  const { query, sessionId } = req.body

  if (typeof query !== 'string' || query.length === 0) {
    return res.status(400).json({ error: "Query required" })
  }

  if (query.length > 5000) {
    return res.status(400).json({ error: "Query too long (max 5000 characters)" })
  }

  if (sessionId && !/^[a-zA-Z0-9_-]{1,100}$/.test(sessionId)) {
    return res.status(400).json({ error: "Invalid sessionId format" })
  }

  next()
}

const queryLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many queries, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
})

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many uploads, please try again later'
})

// Streaming endpoint
app.get("/query/stream", queryLimiter, validateQueryParams, (req, res) => {
  try {
    const { query, sessionId = "default" } = req.query

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "Access-Control-Allow-Origin": "*"
    })

    res.flushHeaders()

    res.write("data: " + JSON.stringify({ type: "connected" }) + "\n\n")
    console.log("📡 SSE connected:", query)

    let isEnded = false
    const safeEnd = () => {
      if (!isEnded) {
        isEnded = true
        res.end()
      }
    }

    req.on("close", () => {
      console.log("🔌 Client disconnected")
      isEnded = true
    })

    setImmediate(async () => {
      try {
        const db = await dbPromise

        await db.run(
          "INSERT INTO messages (sessionId, role, content) VALUES (?, ?, ?)",
          [sessionId, "user", query]
        )

        const rows = await db.all(
          `SELECT role, content FROM messages
           WHERE sessionId = ?
           ORDER BY id DESC
           LIMIT 12`,
          [sessionId]
        )

        const chatHistory = rows.reverse()
        const mode = selectModel(query)

        console.log("🚀 Streaming started:", mode)
        const fullResponse = await handleQueryStream(query, chatHistory, mode, res, safeEnd)

        if (fullResponse && fullResponse.trim()) {
          await db.run(
            "INSERT INTO messages (sessionId, role, content) VALUES (?, ?, ?)",
            [sessionId, "assistant", fullResponse]
          )
        }

        await db.run(
          `DELETE FROM messages
           WHERE sessionId = ?
           AND id NOT IN (
             SELECT id FROM messages
             WHERE sessionId = ?
             ORDER BY id DESC
             LIMIT 50
           )`,
          [sessionId, sessionId]
        )

        console.log("✅ Stream completed")
        safeEnd()

      } catch (err) {
        console.error("❌ Stream error:", err.message)
        if (!isEnded) {
          res.write("data: " + JSON.stringify({ type: "error", message: err.message }) + "\n\n")
        }
        safeEnd()
      }
    })

  } catch (err) {
    console.error("❌ SSE setup failed:", err)
    res.end()
  }
})

// Add validation middleware
function validateQuery(req, res, next) {
  const { query, sessionId } = req.body

  if (typeof query !== 'string' || query.length === 0) {
    return res.status(400).json({ error: 'Query is required and must be non-empty' })
  }

  if (query.length > 5000) {
    return res.status(400).json({ error: 'Query too long (max 5000 characters)' })
  }

  if (sessionId && !/^[a-zA-Z0-9_-]{1,100}$/.test(sessionId)) {
    return res.status(400).json({ error: 'Invalid sessionId format' })
  }

  next()
}

// Main endpoint with proper error handling
app.post("/query", queryLimiter, validateBody, async (req, res) => {
  const startTime = Date.now()
  const TIMEOUT_MS = 30000

  try {
    const { query, sessionId = "default" } = req.body
    const db = await dbPromise

    // Validate database connection
    if (!db) {
      return res.status(503).json({ error: "Database unavailable" })
    }

    console.log("📝 Saving user message...")
    await db.run(
      "INSERT INTO messages (sessionId, role, content) VALUES (?, ?, ?)",
      [sessionId, "user", query]
    )

    console.log("📂 Loading chat history...")
    const MAX_MESSAGES = 12
    const rows = await db.all(
      `SELECT role, content FROM messages
       WHERE sessionId = ?
       ORDER BY id DESC
       LIMIT ?`,
      [sessionId, MAX_MESSAGES]
    )

    let chatHistory = rows.reverse()

    // Check timeout
    if (Date.now() - startTime > TIMEOUT_MS) {
      return res.status(408).json({ error: "Request timeout" })
    }

    const mode = selectModel(query)
    console.log("🚀 Calling RAG pipeline with mode:", mode)
    const result = await handleQuery(query, chatHistory, mode)

    console.log("💾 Saving assistant response...")
    await db.run(
      "INSERT INTO messages (sessionId, role, content) VALUES (?, ?, ?)",
      [sessionId, "assistant", result.answer]
    )

    // Cleanup old messages
    await db.run(
      `DELETE FROM messages
       WHERE sessionId = ?
       AND id NOT IN (
         SELECT id FROM messages
         WHERE sessionId = ?
         ORDER BY id DESC
         LIMIT 50
       )`,
      [sessionId, sessionId]
    )

    res.json(result)

  } catch (err) {
    console.error("❌ Query error:", {
      error: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString()
    })

    const statusCode = err.message.includes("timeout") ? 408 : 500
    const errorMessage = process.env.NODE_ENV === "production"
      ? "An error occurred processing your query"
      : err.message

    res.status(statusCode).json({ error: errorMessage })
  }
})

// file upload endpoint
const upload = multer({ 
  dest: "uploads/",
  limits: { fileSize: 10 * 1024 * 1024 }
})

function validateUpload(req, res, next) {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" })
  }
  
  const allowedTypes = ['text/plain', 'application/pdf']
  if (!allowedTypes.includes(req.file.mimetype)) {
    return res.status(400).json({ error: "Only .txt and .pdf files are allowed" })
  }
  
  next()
}

app.post("/upload", uploadLimiter, upload.single("file"), validateUpload, async (req, res) => {
  try {
    const filePath = req.file.path
    let text = ""

    // Handle PDF
    if (req.file.mimetype === "application/pdf") {
      const dataBuffer = fs.readFileSync(filePath)
      const pdfData = await new PDFParse({ data: dataBuffer }).getText()
      text = pdfData.text
    } else {
      text = fs.readFileSync(filePath, "utf-8")
    }

    // Chunking
    const chunks = chunkText(text)

    const collection = await getCollection()

    const ids = []
    const embeddings = []
    const documents = []

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i]

      const vector = await embed(chunk)

      ids.push(`upload-${Date.now()}-${i}`)
      embeddings.push(vector)
      documents.push(chunk)
    }

    await collection.add({
      ids,
      embeddings,
      documents
    })

    fs.unlinkSync(filePath)

    res.json({
      message: "File processed successfully",
      chunks: chunks.length
    })

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Upload failed" })
  }
})

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000")
})