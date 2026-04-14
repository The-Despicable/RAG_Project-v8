# RAG_V8 Bug Fixes - Quick Reference

## Prerequisites
```bash
cd \\wsl.localhost\Ubuntu\home\yaser\RAG_V8\backend
npm install pdf-parse multer sqlite3 better-sqlite3
```

---

## Bug #1: Missing fs Module Import
**File**: `backend/app.js`  
**Location**: Top of file after other imports  
**Severity**: 🔴 CRITICAL

### The Fix
Add these imports after line 4:
```javascript
import fs from 'fs'
import pdf from 'pdf-parse'
import { chunkText } from './core/chunker.js'
import { getCollection, embed } from './services/vectorDB.js'
```

### Complete imports section should look like:
```javascript
import express from "express"
import cors from "cors"
import multer from "multer"
import { handleQuery, handleQueryStream } from "./services/queryService.js"
import { dbPromise } from "./db-promise.js"
import fs from 'fs'
import pdf from 'pdf-parse'
import { chunkText } from './core/chunker.js'
import { getCollection, embed } from './services/vectorDB.js'
```

---

## Bug #2: Missing multer in package.json
**File**: `backend/package.json`  
**Severity**: 🔴 CRITICAL

### The Fix
Update the dependencies section:

```json
{
  "name": "backend",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "type": "module",
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "dependencies": {
    "cors": "^2.8.6",
    "express": "^5.2.1",
    "node-fetch": "^3.3.2",
    "multer": "^1.4.5-lts.1",
    "sqlite3": "^5.1.6",
    "pdf-parse": "^1.1.1"
  }
}
```

### Then run:
```bash
npm install
```

---

## Bug #3: Database Module System Mismatch
**File**: `backend/db-promise.js`  
**Severity**: 🔴 CRITICAL

### Option A: Fix to use synchronous sqlite3 (RECOMMENDED)

**Replace entire file with:**
```javascript
import sqlite3 from 'sqlite3'
import util from 'util'

const db = new sqlite3.Database('./chat.db')

// Promisify the sqlite3 methods
const dbPromise = {
  run: util.promisify(db.run.bind(db)),
  all: util.promisify(db.all.bind(db)),
  get: util.promisify(db.get.bind(db)),
  exec: util.promisify(db.exec.bind(db))
}

export { dbPromise }
```

### Option B: Use better-sqlite3 (Alternative)

**Replace entire file with:**
```javascript
import Database from 'better-sqlite3'

const database = new Database('./chat.db')

export const dbPromise = Promise.resolve({
  run: (sql, params) => new Promise((resolve, reject) => {
    database.run(sql, params, function(err) {
      if (err) reject(err)
      else resolve(this)
    })
  }),
  all: (sql, params) => new Promise((resolve, reject) => {
    database.all(sql, params, (err, rows) => {
      if (err) reject(err)
      else resolve(rows)
    })
  })
})
```

---

## Bug #4: Const Reassignment Error
**File**: `backend/services/generationService.js`  
**Location**: Line 292  
**Severity**: 🔴 CRITICAL

### The Fix
Change `const` to `let` on line 292:

**BEFORE:**
```javascript
try {
  const answer = await callLocalModel(filteredHistory, context, query)
  answer = cleanupAnswer(answer)  // ❌ Error: assignment to const
  return answer
} catch (fallbackErr) {
```

**AFTER:**
```javascript
try {
  let answer = await callLocalModel(filteredHistory, context, query)
  answer = cleanupAnswer(answer)  // ✅ Now works
  return answer
} catch (fallbackErr) {
```

---

## Bug #5: dbPromise Not Properly Initialized
**File**: `backend/db.js` (Delete this file) and `backend/db-promise.js`  
**Severity**: 🔴 CRITICAL

### The Fix

**Step 1:** Delete `backend/db.js` (we'll use db-promise.js instead)

**Step 2:** Use the fixed db-promise.js from Bug #3 above

**Step 3:** Verify it's being used correctly in app.js (it already is):
```javascript
const db = await dbPromise
```

---

## Bug #6: Stream Metrics Always Show Local Model
**File**: `backend/services/generationService.js`  
**Location**: Lines 380-381  
**Severity**: 🟠 HIGH

### The Fix
Replace the ending metrics code:

**BEFORE (lines 370-390):**
```javascript
if (!success) {
  console.log("🏠 Streaming from Ollama...")
  try {
    await callLocalModelStream(filteredHistory, context, query, res)
  } catch (err) {
    console.error("❌ Local stream also failed:", err.message)
    res.write("data: " + JSON.stringify({ type: "error", message: "Stream failed" }) + "\n\n")
  }
}

metrics.effectiveMode = "local"                    // ❌ WRONG
metrics.model = "gemma:2b"                         // ❌ WRONG
metrics.latency = Date.now() - startTime
```

**AFTER:**
```javascript
if (!success) {
  console.log("🏠 Streaming from Ollama...")
  try {
    await callLocalModelStream(filteredHistory, context, query, res)
    metrics.effectiveMode = "local"  // ✅ Only set if we actually used local
    metrics.model = "gemma:2b"
  } catch (err) {
    console.error("❌ Local stream also failed:", err.message)
    res.write("data: " + JSON.stringify({ type: "error", message: "Stream failed" }) + "\n\n")
  }
}

metrics.latency = Date.now() - startTime
// Don't overwrite metrics unless we fell back to local
if (!metrics.model) {
  metrics.model = metrics.effectiveMode === "cloud" ? "google/gemma-3-27b-it" : "gemma:2b"
}
```

---

## Bug #7: Empty Assistant Messages in Database
**File**: `backend/app.js`  
**Location**: Lines 103-106 (in /query/stream endpoint)  
**Severity**: 🟠 HIGH

### The Fix

**BEFORE (lines 100-107):**
```javascript
console.log("🚀 Streaming started:", mode)
await handleQueryStream(query, chatHistory, mode, res, safeEnd)

await db.run(
  "INSERT INTO messages (sessionId, role, content) VALUES (?, ?, ?)",
  [sessionId, "assistant", ""]  // ❌ Empty string!
)
```

**AFTER:**
```javascript
console.log("🚀 Streaming started:", mode)

// Capture full response from stream
let fullResponse = ""
await handleQueryStream(query, chatHistory, mode, res, safeEnd)

// Don't save empty message - the streaming function should handle this
// Or save a placeholder and update it:
// For now, skip saving if response is empty
```

**Better solution - modify generationService.js streamGenerate to return the response:**

In `backend/services/generationService.js`, change the export:
```javascript
export async function streamGenerate(query, context, chatHistory, mode, res, startTime, endResponse) {
  // ... existing code ...
  
  let fullResponse = ""  // Add at the start
  
  // Modify both callCloudModelStream and callLocalModelStream to accumulate
  // Then return it
  
  return fullResponse  // Add at the end before closing function
}
```

Then in `app.js` line 101:
```javascript
const fullResponse = await handleQueryStream(query, chatHistory, mode, res, safeEnd)

if (fullResponse && fullResponse.trim()) {
  await db.run(
    "INSERT INTO messages (sessionId, role, content) VALUES (?, ?, ?)",
    [sessionId, "assistant", fullResponse]
  )
}
```

---

## Bug #8: Duplicate Model Selection Function
**File**: `backend/app.js`  
**Location**: Lines 32-42 and 170-180  
**Severity**: 🟠 HIGH

### The Fix

**Step 1:** Keep the first definition (lines 32-42)

**Step 2:** Delete the second definition (lines 170-180)

**Result:** The function should appear ONCE at the module level, used by both endpoints.

---

## Bug #9: Missing Error Handling in /query Endpoint
**File**: `backend/app.js`  
**Location**: Lines 139-218  
**Severity**: 🟠 HIGH

### The Fix

Replace the entire `/query` endpoint with:

```javascript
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
app.post("/query", validateQuery, async (req, res) => {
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
```

---

## Bug #10: No Input Validation
**File**: `backend/app.js`  
**Location**: All endpoints  
**Severity**: 🟡 MEDIUM

### The Fix
Use the validation middleware from Bug #9:

```javascript
// Add this middleware before endpoints
function validateQuery(req, res, next) {
  const { query, sessionId } = req.body

  if (typeof query !== 'string' || query.length === 0) {
    return res.status(400).json({ error: 'Query is required' })
  }

  if (query.length > 5000) {
    return res.status(400).json({ error: 'Query too long (max 5000)' })
  }

  if (sessionId && !/^[a-zA-Z0-9_-]{1,100}$/.test(sessionId)) {
    return res.status(400).json({ error: 'Invalid sessionId' })
  }

  next()
}

// Use it
app.post("/query", validateQuery, async (req, res) => { ... })
```

---

## Bug #11: Streaming Responses Not Saved to Database
**File**: `backend/app.js` lines 103-106  
**Severity**: 🟡 MEDIUM

### The Fix
See Bug #7 - same issue and same solution

---

## Bug #12: No Rate Limiting
**File**: `backend/app.js`  
**Severity**: 🟡 MEDIUM

### The Fix

**Step 1:** Install package
```bash
npm install express-rate-limit
```

**Step 2:** Add to top of app.js after other imports:
```javascript
import rateLimit from 'express-rate-limit'
```

**Step 3:** Add rate limiters before endpoints:
```javascript
const queryLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 minute
  max: 10,              // 10 requests per minute
  message: 'Too many queries, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
})

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,  // 1 hour
  max: 5,                     // 5 uploads per hour
  message: 'Too many uploads, please try again later'
})
```

**Step 4:** Apply to endpoints:
```javascript
app.post("/query", queryLimiter, validateQuery, async (req, res) => { ... })
app.get("/query/stream", queryLimiter, (req, res) => { ... })
app.post("/upload", uploadLimiter, upload.single("file"), async (req, res) => { ... })
```

---

## Summary of Changes

| Bug # | File | Change | Time |
|-------|------|--------|------|
| 1 | app.js | Add imports | 2 min |
| 2 | package.json | Add dependencies | 2 min |
| 3 | db-promise.js | Rewrite module | 10 min |
| 4 | generationService.js | Change const→let | 1 min |
| 5 | db.js / db-promise.js | Delete db.js, fix db-promise.js | 5 min |
| 6 | generationService.js | Fix metrics logic | 5 min |
| 7 | app.js | Don't save empty messages | 10 min |
| 8 | app.js | Remove duplicate function | 2 min |
| 9 | app.js | Add error handling | 20 min |
| 10 | app.js | Add validation middleware | 5 min |
| 11 | app.js | Save stream responses | 10 min |
| 12 | app.js | Add rate limiting | 10 min |

**Total: ~82 minutes**

---

## Testing Checklist

After each fix, test:

```bash
# Bug #1-2: Server starts
node app.js
# Expected: "Server running on http://localhost:3000"

# Bug #4: Fallback works
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{"query":"Explain quantum computing"}'
# Should NOT see TypeError

# Bug #7: Responses saved
sqlite3 chat.db "SELECT role, content FROM messages LIMIT 5;"
# Should see non-empty assistant messages

# Bug #10: Validation works
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{"query":"x".repeat(10000)}'
# Should get 400 error

# Bug #12: Rate limiting works
for i in {1..15}; do
  curl -X POST http://localhost:3000/query \
    -H "Content-Type: application/json" \
    -d '{"query":"test"}' &
done
# Last requests should get 429 Too Many Requests
```

---

## Recommended Fix Order

### Do These First (Blocking)
1. Bug #2 - Install dependencies
2. Bug #1 - Add imports
3. Bug #4 - Fix const reassignment

### Do These Next (Core functionality)
4. Bug #3 - Fix db-promise
5. Bug #5 - Delete old db.js
6. Bug #9 - Add error handling

### Do These Before Production
7. Bug #8 - Remove duplicate function
8. Bug #10 - Add validation
9. Bug #12 - Add rate limiting

### Do These For Quality
10. Bug #6 - Fix metrics
11. Bug #7 - Fix empty messages
12. Bug #11 - Save stream responses

---

*RAG_V8 Bug Fixes - Created April 10, 2026*
