# RAG_V8 Guidelines & 3-5 Day Sprint Plan

This is the authoritative reference for the RAG_V8 project. It contains architecture decisions, conventions, and a concrete 3-5 day execution plan to reach demo-ready status.

> **⚠️ BEFORE DOING ANYTHING:** Read `guideline-status.md` first. It tracks exactly where we are, what's done, what's broken, and what's next. This saves tokens and time — no need to re-analyze the codebase to figure out current state.

---

## PART 1: ARCHITECTURE & CONVENTIONS

---

## 1. Tech Stack

- **Runtime:** Node.js with ES Modules (`"type": "module"` in package.json)
- **Backend:** Express 5.2
- **Frontend:** Vanilla HTML/CSS/JS — no framework, no build system
- **Vector DB:** ChromaDB (Docker, port 8000, cosine similarity / HNSW)
- **Embeddings:** `nomic-embed-text` via Ollama `/api/embeddings`
- **LLM:** Ollama (local/cloud) with OpenRouter fallback
- **Database:** SQLite (better-sqlite3 + sqlite3) for chat history
- **PDF parsing:** pdf-parse + pdfjs-dist
- **File uploads:** multer (multipart/form-data, field name `document`)

**Rule:** No Python. No CommonJS (`require`/`module.exports`). No frontend framework.

---

## 2. Project Structure

```
RAG_V8/
  .env                          # Root env (API keys, service URLs)
  .env.example                  # Template
  obsidian_architect_v3.html    # Main UI ("Neural Chat" + "Documents" pages)
  frontend-test.html            # SSE streaming test page
  config.js                     # Frontend config module (NEW)
  uploads/                      # Upload staging (root level)

  backend/
    server.js                   # Entry point: loads env, creates dirs, starts server
    app.js                      # Express app: routes, middleware, rate limiting
    package.json
    .env                        # Backend-specific env overrides

    config/
      index.js                  # Centralized config from env vars

    controllers/
      chatController.js         # Query handler (SSE + JSON response)

    core/
      chunker.js                # Word-based sliding window chunking
      contextBuilder.js         # Top-K context assembly
      keywordScore.js           # Term-overlap keyword scorer
      similarity.js             # Cosine similarity

    services/
      ragService.js             # Orchestrator: rewrite → retrieve → rerank → generate
      hybridRetriever.js        # Hybrid search (vector + keyword + RRF fusion)
      vectorDB.js                # ChromaDB client wrapper + collection factory
      embeddingService.js       # Ollama embedding client
      generationService.js      # LLM generation (Ollama local/cloud, OpenRouter)
      queryRewriter.js          # Synonym expansion + optional LLM rewrite
      reranker.js               # MMR reranker (cross-encoder stubbed)
      documentProcessor.js      # File ingestion: parse → chunk → embed → store

    db/
      index.js                  # SQLite wrapper (promisified sqlite3)

    scripts/
      embedDocs.js              # Offline batch embedding (npm run embed)

    middlewares/
      errorHandler.js           # 404 + error JSON middleware

    utils/
      logger.js                 # Thin console wrappers
      retry.js                  # withRetry + withTimeout
      serviceUrls.js            # firstSuccessful + withPath (URL helpers)

    data/                       # JSON data, chat_history.db
    chroma_data/                # ChromaDB SQLite storage
    uploads/                    # Upload staging (backend level)
    smoke-tests.sh              # Manual curl-based smoke tests
```

**Rule:** When adding new modules, follow the existing directory placement. Services go in `services/`, algorithms go in `core/`, route logic goes in `controllers/`.

---

## 3. Naming Conventions

| Layer | Convention | Examples |
|---|---|---|
| Service files | PascalCase | `documentProcessor.js`, `embeddingService.js`, `hybridRetriever.js` |
| Core/algorithm files | camelCase | `chunker.js`, `keywordScore.js`, `similarity.js` |
| Controller files | camelCase | `chatController.js` |
| Utility files | camelCase | `logger.js`, `retry.js`, `serviceUrls.js` |
| Exports | Named exports only | `export function ...`, `export class ...` |
| Config values | UPPER_SNAKE_CASE | `OLLAMA_URL`, `CHROMA_URL`, `EMBEDDING_MODEL` |

**Rule:** No default exports. Match the casing of the directory you're adding to.

---

## 4. Architecture & Pipeline

### Full RAG Pipeline (ragService.js)

```
Query Input
  → queryRewriter.rewriteQuery()        # Synonym expansion + optional LLM rewrite
  → For each query variant:
      → hybridSearch / vectorSearch / keywordSearch   (based on retrieval_mode)
  → Deduplicate by document ID (keep highest score)
  → Slice to top 10
  → mmrRerank (lambda=0.7, topK=5)
  → contextBuilder.buildContext()        # Concatenate top-5 texts
  → generationService.generateResponse() # Try providers in failover order
  → Return { response, sources }
```

### Retrieval Modes

| Mode | Method | Details |
|---|---|---|
| `hybrid` (default) | Vector + Keyword + RRF | Vector gets topK×2, keyword gets topK×2, RRF fusion (k=60) |
| `vector` | ChromaDB query only | Cosine distance → score = 1 - distance |
| `keyword` | Term overlap only | keywordScore.js counts query word matches |

### Reranking

- **Active:** MMR (Maximal Marginal Relevance), lambda=0.7, applied when results > 3
- **Stubbed:** `crossEncodeRerank` exists but returns documents unchanged
- **Known issue:** Reranker re-embeds every document per query (no cache)

### Document Ingestion (POST /upload)

```
File upload via multer
  → Extract text (pdf-parse for PDF, raw UTF-8 otherwise)
  → chunkText() — 200 words, 50-word overlap, discard < 20 chars
  → Embed each chunk sequentially via embeddingService.embed()
  → Store chunks + embeddings + metadata in ChromaDB
  → refreshHybridRetriever() — reload in-memory document store
  → Clean up temp file
```

**Rule:** Do not change the pipeline order without documenting why. The rewrite → retrieve → dedup → rerank → generate flow is the core contract.

---

## 5. Config System

### Two-Layer .env (Backend)

1. Root `.env` loaded first (no override)
2. Backend `.env` loaded with `override: true`

Both resolved in `backend/config/index.js`. Backend values win on conflict.

### Key Backend Config Values

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | 3000 | Backend port |
| `OLLAMA_URL` / `OLLAMA_URLS` | localhost:11434 | Ollama endpoints |
| `OLLAMA_MODEL` | llama3 | Generation model |
| `EMBEDDING_MODEL` | nomic-embed-text | Embedding model |
| `CHROMA_URL` / `CHROMA_URLS` | localhost:8000 | ChromaDB endpoints |
| `COLLECTION_NAME` | rag_docs | ChromaDB collection |
| `OPENROUTER_ENABLED` | false | OpenRouter cloud toggle |
| `OPENROUTER_API_KEY` | (empty) | OpenRouter key |
| `OPENROUTER_MODEL` | openai/gpt-3.5-turbo | OpenRouter model |
| `LLM_FALLBACK_ORDER` | ['ollama_cloud'] | Provider priority |
| `REWRITE_WITH_LLM` | false | LLM-based query rewriting |
| `RATE_LIMIT_QUERIES_PER_MINUTE` | 20 | Rate limit |
| `MAX_UPLOAD_SIZE` | 10MB | Upload cap |
| `ALLOWED_UPLOAD_TYPES` | txt,pdf,md,json,csv | MIME whitelist |
| `DB_PATH` | ./data/chat_history.db | SQLite path |

### URL Failover Convention

`expandLocalCandidates()` in config/index.js auto-generates both `localhost` and `127.0.0.1` variants of configured URLs. This handles Windows/WSL hostname resolution differences.

**Rule:** New config values must be added to `config/index.js` with a sensible default. Never read `process.env` directly in service code — go through the config module.

---

## 6. Frontend Configuration (Browser-Side)

The frontend (obsidian_architect_v3.html) uses `localStorage` for user settings that are **completely independent from backend `.env` configuration**.

### Frontend Config Values

| Setting | Key in localStorage | Default | Purpose |
|---|---|---|---|
| Backend URL | `rag_backend_url` | http://localhost:11436 | Where backend is running |
| API Key | `rag_api_key` | (empty) | Optional auth header |
| Model | `rag_model` | llama2 | LLM model display name |
| Retrieval Mode | `rag_retrieval_mode` | hybrid | Search strategy |
| Chunk Size | `rag_chunk_size` | 512 | (informational, set on backend) |
| Debug Mode | `rag_debug_mode` | false | Console logging toggle |

### Frontend Config Module (config.js)

```javascript
/**
 * config.js — Frontend Configuration Management
 * Stores and loads settings from localStorage
 * Completely separate from backend config/index.js
 */

const CONFIG_KEYS = {
  BACKEND_URL: 'rag_backend_url',
  API_KEY: 'rag_api_key',
  MODEL: 'rag_model',
  RETRIEVAL_MODE: 'rag_retrieval_mode',
  CHUNK_SIZE: 'rag_chunk_size',
  DEBUG_MODE: 'rag_debug_mode',
};

const CONFIG_DEFAULTS = {
  backendUrl: 'http://localhost:11436',
  apiKey: '',
  model: 'llama2',
  retrievalMode: 'hybrid',
  chunkSize: 512,
  debugMode: false,
};

class ConfigManager {
  static loadConfig() {
    const config = { ...CONFIG_DEFAULTS };
    Object.entries(CONFIG_KEYS).forEach(([key, storageKey]) => {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const configKey = key.charAt(0).toLowerCase() + key.slice(1);
        try {
          config[configKey] = JSON.parse(stored);
        } catch {
          config[configKey] = stored;
        }
      }
    });
    return config;
  }

  static saveConfig(config) {
    Object.entries(CONFIG_KEYS).forEach(([key, storageKey]) => {
      const configKey = key.charAt(0).toLowerCase() + key.slice(1);
      if (config[configKey] !== undefined) {
        localStorage.setItem(storageKey, JSON.stringify(config[configKey]));
      }
    });
  }

  static validateBackendUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  static isConfigured() {
    const config = this.loadConfig();
    return config.backendUrl && ConfigManager.validateBackendUrl(config.backendUrl);
  }

  static clearConfig() {
    Object.values(CONFIG_KEYS).forEach(key => localStorage.removeItem(key));
  }
}

window.CONFIG = ConfigManager;
export default ConfigManager;
```

### Frontend Config Modal (HTML)

The config modal is added to `obsidian_architect_v3.html` and provides a user-friendly form for:
- Entering backend URL
- Setting optional API key
- Selecting model and retrieval mode
- Toggling debug mode

The modal appears on first load if not configured, and can be toggled via `window.showConfigModal()`.

**Important:** Frontend config is **browser-local only**. It does not modify backend `.env` or `backend/config/index.js`. The two layers are completely separate.

**Rule:** Frontend config changes do not restart the backend. Backend config changes require backend restart.

---

## 7. API Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Server info (version: v9-audited) |
| GET | `/health` | Liveness check |
| GET | `/health/dependencies` | Ollama + Chroma reachability |
| POST | `/query` | Main query (JSON response) |
| GET | `/query/stream` | Streaming query (SSE via EventSource) |
| POST | `/query/stream` | Streaming query (SSE via POST) |
| POST | `/upload` | Document upload (multipart, field: `document`) |
| GET | `/documents` | List indexed documents from ChromaDB |

**Rule:** New routes go in `app.js`. Validate inputs in the controller, not the service.

---

## 8. Patterns & Conventions

### Service Pattern
- All services are **singletons** at module level (vectorDB client, ChromaDB collection, hybridRetriever documentStore)
- Services import `config` directly — no dependency injection
- Ollama calls are always wrapped with `withRetry` (3 retries, 1s delay) and `withTimeout` (30s)
- Service URL resolution uses `firstSuccessful()` to try multiple URL candidates

### Frontend Pattern
- Two standalone HTML files at project root — no build step, no bundler
- `obsidian_architect_v3.html` is the main UI (Neural Chat + Documents pages)
- `frontend-test.html` is the SSE streaming test page
- Settings persisted in `localStorage` via `config.js`
- API calls use `fetch()` (non-streaming) or `EventSource` (streaming)

### Error Handling
- `errorHandler.js` provides 404 + catch-all JSON error middleware
- Controllers validate inputs before calling services
- Services throw on failure; controllers catch and respond

### Logging
- `logger.js` provides thin console wrappers — rarely used in practice
- `generationService.js` writes debug output to `generation-debug.log`
- Do not add new logging mechanisms without reason

**Rule:** Follow existing patterns. New services = singletons. New Ollama calls = retry + timeout wrapped. New config = through config/index.js (backend) or config.js (frontend).

---

## 9. Infrastructure Requirements

The backend requires these services running before startup:

1. **ChromaDB** — Docker container on port 8000
2. **Ollama** — Local or cloud, port 11434

**Health checks:**
- `GET /health` — basic liveness
- `GET /health/dependencies` — verifies Ollama + ChromaDB reachability
- `check-services.ps1` — PowerShell script for pre-launch verification

**Startup scripts:**
- `start-backend.ps1` / `start-backend.cmd` — launch the server
- `smoke-tests.sh` — 7 curl-based tests after launch

---

## 10. Known Gaps & Constraints

These are current limitations. Do not ignore them — address them when relevant to a task, or note them in a change.

| Gap | Details |
|---|---|
| No embedding cache | Reranker re-embeds every document per query — expensive |
| Cross-encoder stub | `crossEncodeRerank` exists but is a no-op |
| Sequential embedding | Document upload embeds chunks one-by-one, not batched |
| Streaming not in main UI | `frontend-test.html` has SSE; `obsidian_architect_v3.html` does not |
| Small synonym dict | `queryRewriter.js` has only 4 entries (revenue, growth, forecast, cost) |
| No automated tests | Only manual smoke scripts, no Jest/Mocha framework |
| In-memory document store | `hybridRetriever.js` loads all ChromaDB docs into RAM — won't scale |
| No auth on API | Only rate limiting, no authentication middleware |

---

## 11. Change Rules

1. **ES Modules only.** No `require()` or `module.exports`.
2. **Config through `config/index.js` (backend) or `config.js` (frontend).** Never read `process.env` directly in services.
3. **Match existing naming.** PascalCase for services, camelCase for core/utils.
4. **Named exports only.** No default exports.
5. **Validate at the boundary.** Controllers validate inputs; services trust their callers.
6. **Wrap Ollama calls.** Always use `withRetry` + `withTimeout` for any Ollama HTTP call.
7. **Don't break the pipeline order.** Rewrite → Retrieve → Dedup → Rerank → Generate is the contract.
8. **No Python.** No framework. No build step.
9. **Test manually.** Use `smoke-tests.sh` or `test-query.ps1` after changes. There is no automated test runner.
10. **Check services first.** Run `check-services.ps1` or `GET /health/dependencies` if anything seems broken — it's usually Ollama or ChromaDB not running.
11. **Frontend config is independent.** Changes to `config.js` do not affect backend config or require backend restart.

---

## 12. Chunking Parameters

| Parameter | Value | Location |
|---|---|---|
| Chunk size | 200 words | `core/chunker.js` |
| Overlap | 50 words | `core/chunker.js` |
| Min chunk length | 20 chars | `services/documentProcessor.js` |
| Method | Word-based sliding window | `core/chunker.js` |

**Rule:** Chunking params are not configurable via .env. If you need them configurable, add them to `config/index.js` with these as defaults.

---

## 13. Retrieval & Reranking Parameters

| Parameter | Value | Location |
|---|---|---|
| RRF constant (k) | 60 | `services/hybridRetriever.js` |
| Vector over-fetch | topK × 2 | `services/hybridRetriever.js` |
| Keyword over-fetch | topK × 2 | `services/hybridRetriever.js` |
| MMR lambda | 0.7 | `services/reranker.js` |
| MMR topK | 5 | `services/reranker.js` |
| MMR threshold | Applied when results > 3 | `services/reranker.js` |
| Pre-rerank cap | 10 | `services/ragService.js` |

---

---

## PART 2: 3-5 DAY SPRINT EXECUTION PLAN

---

## Overview

**Goal:** Get from current state to working, secure demo with local Ollama  
**Timeline:** 3-5 days of focused work  
**Success Criteria:** Can upload documents, query with local Ollama, share without embarrassment

This sprint focuses on **security fixes + integration verification**, not new features.

---

## DAY 1: Frontend Security Fix (Full Day - ~8 hours)

**Goal:** Remove all hardcoded secrets and make frontend production-safe  
**Success:** Frontend can be configured for any backend URL without editing HTML

### Morning (Hours 1-4): Refactor HTML Structure

#### Task 1.1: Create Config Storage Module (1.5 hours)

**File:** `config.js` (NEW FILE at project root)

Create the `config.js` module as documented in Section 6 of this guide. This module manages localStorage-based frontend configuration.

**Checklist:**
- [ ] Create config.js at project root
- [ ] Test in browser console: `CONFIG.loadConfig()`
- [ ] Verify localStorage access works
- [ ] Test validation: `CONFIG.validateBackendUrl('http://localhost:11436')`

---

#### Task 1.2: Create Config Modal (2 hours)

**File:** Add to `obsidian_architect_v3.html` before closing `</body>` tag

Create a modal form that allows users to configure:
- Backend URL
- API Key (optional)
- Model selection
- Retrieval mode
- Debug mode toggle

The modal should:
- Auto-show on first load if not configured
- Save settings to localStorage via `CONFIG.saveConfig()`
- Be toggleable via `window.showConfigModal()`
- Have a "Reset to Defaults" button

**Template HTML structure:**
```html
<div id="configModal" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 10000;">
  <div style="background: white; border-radius: 12px; padding: 2rem; width: 90%; max-width: 500px; margin: auto; margin-top: 100px;">
    <h2>Backend Configuration</h2>
    <form id="configForm">
      <!-- Backend URL input -->
      <!-- API Key input -->
      <!-- Model select -->
      <!-- Retrieval Mode select -->
      <!-- Debug checkbox -->
      <!-- Save/Reset buttons -->
    </form>
  </div>
</div>

<script>
// Load config on page load
// Show modal if not configured
// Handle form submission
// Handle reset button
</script>
```

**Checklist:**
- [ ] Add modal HTML to obsidian_architect_v3.html
- [ ] Add config.js script tag before modal script
- [ ] Test modal appears on first load
- [ ] Test form saves to localStorage
- [ ] Test reset button clears data
- [ ] Test all form fields persist correctly

---

### Afternoon (Hours 5-8): Replace Hardcoded Values

#### Task 1.3: Update API Calls (2 hours)

**File:** `obsidian_architect_v3.html` - Update all fetch calls

Create helper functions to use dynamic config instead of hardcoded values:

```javascript
function getBackendUrl(endpoint) {
  const config = CONFIG.loadConfig();
  return `${config.backendUrl}${endpoint}`;
}

function getAuthHeaders() {
  const config = CONFIG.loadConfig();
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  }
  return headers;
}
```

**All endpoints to update:**
1. `/query` - Query submission
2. `/documents` - Document listing
3. `/documents/upload` - Document upload
4. `/health` - Health check

**Find and replace pattern:**
```javascript
// BEFORE (hardcoded):
const BACKEND_URL = 'https://rag-project-v7.onrender.com/query';
const API_KEY = 'key-user1';

// AFTER (dynamic):
fetch(getBackendUrl('/query'), {
  method: 'POST',
  headers: getAuthHeaders(),
  body: JSON.stringify({ query: userQuery }),
})
```

**Checklist:**
- [ ] Replace all hardcoded `rag-project-v7.onrender.com` references
- [ ] Replace all `key-user1` references
- [ ] Update all fetch calls to use `getBackendUrl()`
- [ ] Update all fetch headers to use `getAuthHeaders()`
- [ ] Test each endpoint with new backend URL

---

#### Task 1.4: Input Sanitization (1 hour)

**File:** `obsidian_architect_v3.html` - Add sanitization functions

Add HTML escaping to prevent XSS:

```javascript
/**
 * HTML Escaping for XSS Prevention
 */
function escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return String(text).replace(/[&<>"']/g, m => map[m]);
}

/**
 * Sanitize user query input
 */
function sanitizeQuery(query) {
  if (!query) return '';
  let sanitized = String(query).trim();
  
  if (sanitized.length > 5000) {
    throw new Error('Query too long (max 5000 characters)');
  }
  
  return sanitized;
}

/**
 * Sanitize and display response text
 */
function displayResponseText(text) {
  return escapeHtml(text);
}
```

Usage in response display:
```javascript
// BEFORE (VULNERABLE):
const responseDiv = document.getElementById('response');
responseDiv.innerHTML = response.text; // DANGEROUS!

// AFTER (SAFE):
responseDiv.innerHTML = displayResponseText(response.text);
```

**Checklist:**
- [ ] Add sanitization functions to main HTML file
- [ ] Replace all innerHTML assignments with sanitized versions
- [ ] Test with special characters: <script>, &, ", '
- [ ] Verify XSS prevention (characters should be escaped, not executed)

---

#### Task 1.5: End-of-Day Testing (1 hour)

**MANUAL TEST CHECKLIST:**

```bash
# 1. Browser DevTools - Check localStorage:
#    Open DevTools → Application → Local Storage
#    Verify rag_backend_url, rag_api_key stored

# 2. Config Modal:
#    - Clear localStorage: CONFIG.clearConfig()
#    - Refresh page → Config modal appears
#    - Fill in: http://localhost:11436, leave API key blank
#    - Click Save → Settings persisted

# 3. API Calls:
#    - Open backend at http://localhost:11436/health
#    - In frontend: try query
#    - Check Network tab → request goes to localhost:11436 (not render.com)

# 4. Sanitization:
#    - Paste <script>alert('XSS')</script> as query
#    - Should display as text, not execute

# 5. No Hardcoded Secrets:
#    - Search HTML for "key-user1" → ZERO results
#    - Search HTML for "render.com" → ZERO results
#    - Search HTML for "rag-project" → ZERO results
```

**Success Criteria:**
- ✅ Config modal works and persists
- ✅ All API calls use dynamic backend URL
- ✅ No hardcoded secrets anywhere
- ✅ XSS attempts are escaped
- ✅ Local backend works

---

## DAY 2: Integration Testing (Full Day - ~8 hours)

**Goal:** Verify backend ↔ frontend communication works end-to-end  
**Success:** Can upload, index, and query documents

### Prerequisites (15 minutes before starting)

Ensure services running:
```bash
# Terminal 1: Ollama
ollama serve

# Terminal 2: ChromaDB
docker run -p 8000:8000 chromadb/chroma

# Terminal 3: Backend
cd backend && npm start

# Terminal 4: Verification script
./verify-backend-ollama.sh
```

Expected output:
```
✓ Backend is listening on port 11436
✓ Ollama is listening on port 11434
✓ ChromaDB is listening on port 8000
```

---

### Morning (Hours 1-4): Document Upload Testing

#### Test 2.1: Upload Test (1 hour)

**Create test document:** `test-doc.txt`

```
Machine Learning Basics

Machine learning is a subset of artificial intelligence that enables 
systems to learn and improve from experience without being explicitly programmed.

There are three main types of machine learning:

1. Supervised Learning: Learning from labeled data
2. Unsupervised Learning: Finding patterns in unlabeled data
3. Reinforcement Learning: Learning through trial and error

Key algorithms include:
- Decision Trees
- Neural Networks
- Support Vector Machines
- K-Means Clustering

Applications are everywhere: recommendation systems, image recognition, 
natural language processing, and autonomous vehicles.
```

**Manual Test Steps:**

1. Open frontend in browser
2. Navigate to "Upload Documents" section
3. Select `test-doc.txt`
4. Click upload button
5. Verify response: Document uploaded successfully

**Automated Check:**
```bash
# Check backend logs for:
# "Processing document: test-doc.txt"
# "Chunked into N segments"
# "Indexed to ChromaDB"

# Check ChromaDB:
curl http://localhost:8000/api/v1/collections
# Should see a collection created
```

**Checklist:**
- [ ] Document uploads without error
- [ ] Backend processes file (creates chunks)
- [ ] Backend returns success response
- [ ] ChromaDB has new collection/documents

---

#### Test 2.2: Document Listing (30 minutes)

**Verify /documents endpoint:**

```bash
# Test GET /documents
curl http://localhost:11436/documents

# Should return:
# {
#   "documents": [
#     {
#       "id": "...",
#       "name": "test-doc.txt",
#       "chunks": 3,
#       "uploadedAt": "2026-04-12T..."
#     }
#   ]
# }
```

**Frontend Check:**
- Navigate to "Documents" section
- Should see uploaded document in list
- Should show chunk count and upload date

**Checklist:**
- [ ] GET /documents returns document list
- [ ] Frontend displays documents correctly
- [ ] Document metadata is accurate

---

#### Test 2.3: Error Handling (30 minutes)

**Test invalid uploads:**

1. Upload oversized file (>10MB)
   - Expected: 413 Payload Too Large
   
2. Upload wrong file type (e.g., .exe)
   - Expected: 400 Bad Request
   
3. Try uploading while backend is stopped
   - Expected: Connection error with retry message

**Frontend should:**
- ✅ Show error message to user
- ✅ NOT crash or hang
- ✅ Allow retry
- ✅ Log error to console (if debug mode enabled)

**Checklist:**
- [ ] Error messages display to user
- [ ] App doesn't crash on error
- [ ] Errors logged appropriately

---

### Afternoon (Hours 5-8): Query Testing

#### Test 2.4: Basic Query (1 hour)

**Test query against uploaded document:**

1. Open frontend
2. Type: "What are the main types of machine learning?"
3. Click Send

**Expected:**
- Response appears (might take 5-10s first time)
- Response includes information about supervised, unsupervised, reinforcement
- Response includes citation/source reference

**Backend Verification:**
```bash
# Check logs for:
# "Query received"
# "Retrieved N documents"
# "Generated response via Ollama"
# Or: "Generated response via OpenRouter (fallback)"
```

**Checklist:**
- [ ] Query sends successfully
- [ ] Response appears in reasonable time
- [ ] Response contains relevant information
- [ ] Response includes source citation

---

#### Test 2.5: Streaming Response (30 minutes)

**Verify SSE streaming works:**

1. Open DevTools Network tab
2. Send query
3. Watch Network tab during response

**Expected:**
- Request shows as "pending"
- Response headers include `Content-Type: text/event-stream`
- Multiple data chunks arrive as response streams
- Final chunk is `[DONE]`

**Frontend should:**
- Display response word-by-word as it arrives
- NOT wait until entire response is ready
- Show loading indicator during streaming

**Checklist:**
- [ ] SSE streaming works
- [ ] Response appears incrementally
- [ ] [DONE] marker processed correctly

---

#### Test 2.6: Query Variations (1 hour)

**Test different query types:**

```bash
# Test 1: Question answering
Query: "Define machine learning"
Expected: Definition from document

# Test 2: Comparison
Query: "Compare supervised and unsupervised learning"
Expected: Comparison between the two

# Test 3: List extraction
Query: "List the three types of machine learning"
Expected: Bulleted or numbered list

# Test 4: Application
Query: "What are examples of machine learning applications?"
Expected: List of applications from document

# Test 5: Edge case - not in document
Query: "What is the capital of France?"
Expected: Either says "not in documents" or uses external knowledge
```

**Checklist:**
- [ ] Question answering works
- [ ] Comparisons work
- [ ] Lists formatted correctly
- [ ] Out-of-domain questions handled
- [ ] Response quality acceptable

---

#### Test 2.7: Retrieval Quality (1 hour)

**Verify relevant documents are retrieved:**

For query: "machine learning types"

1. Check backend logs for retrieved documents
2. Verify top results contain "supervised", "unsupervised", "reinforcement"
3. Verify irrelevant results are ranked low

**Quality metrics:**
- ✅ Top 3 results relevant to query
- ✅ Ranking makes sense
- ✅ No irrelevant results in top 5
- ✅ Citations are accurate

**Checklist:**
- [ ] Retrieved documents are relevant
- [ ] Document ranking logical
- [ ] No irrelevant results in top 5
- [ ] Citations are accurate

---

### End-of-Day Summary

**Sign off Day 2 when:**
- ✅ Can upload document
- ✅ Can list documents
- ✅ Can query and get response
- ✅ Streaming works
- ✅ Error handling works
- ✅ Response quality acceptable

---

## DAY 3: Ollama Verification + Polishing (Full Day - ~8 hours)

**Goal:** Verify local Ollama works, test fallback chain, polish for demo  
**Success:** Local Ollama is primary, fallback works

### Morning (Hours 1-4): Ollama Deep Dive

#### Test 3.1: Model Loading (30 minutes)

```bash
# Verify model is ready
ollama list
# Should show: llama2 (or your model)

# Test inference directly
ollama run llama2 "Explain machine learning in one sentence"
# Should get response in <10 seconds

# Check model size
du -sh ~/.ollama/models/blobs/*
# Check available disk space
df -h
# Need at least 5-10GB free
```

**If model not loaded:**
```bash
# Pull model
ollama pull llama2

# Or try smaller model
ollama pull neural-chat:7b-v3-q4_0
```

**Checklist:**
- [ ] Model downloaded and available
- [ ] Inference works directly with ollama CLI
- [ ] Response time acceptable (<15s for first query)
- [ ] No disk space issues

---

#### Test 3.2: Backend → Ollama Direct Call (30 minutes)

**Test backend can call Ollama:**

```bash
# Direct API test
curl -X POST http://localhost:11434/api/generate \
  -H "Content-Type: application/json" \
  -d '{
    "model": "llama2",
    "prompt": "Machine learning is",
    "stream": false
  }'

# Should return JSON with response field
```

**Backend test:**

1. Query something
2. Check backend logs
3. Should see: "LLM Provider: ollama_local"
4. Response should come from Ollama

**Checklist:**
- [ ] Backend can reach Ollama API
- [ ] API calls succeed
- [ ] Responses are valid
- [ ] Logs show "ollama_local" as provider

---

#### Test 3.3: Fallback Chain (1 hour)

**Test Ollama → OpenRouter fallback:**

1. Stop Ollama:
```bash
pkill ollama
```

2. Send query to backend
3. Should still work (via OpenRouter)
4. Check logs: "LLM Provider: openrouter"

5. Restart Ollama:
```bash
ollama serve
```

6. Send query again
7. Should use Ollama again
8. Check logs: "LLM Provider: ollama_local"

**Expected behavior:**
- No errors when switching providers
- User doesn't notice the difference
- Fallback is transparent

**Checklist:**
- [ ] Fallback chain works
- [ ] No data loss during switch
- [ ] Logs show provider switching
- [ ] User experience is seamless

---

#### Test 3.4: Performance Benchmarking (1 hour)

**Time different query scenarios:**

```javascript
// Add to browser console or create benchmark script
const benchmark = {
  queries: [
    "What is machine learning?",
    "List the types",
    "Compare supervised and unsupervised",
  ],
  
  async run() {
    for (const query of this.queries) {
      const start = performance.now();
      const response = await fetch('http://localhost:11436/query', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
      const end = performance.now();
      console.log(`Query: "${query}"`);
      console.log(`  Time: ${(end - start).toFixed(0)}ms`);
    }
  }
};

// Run: benchmark.run()
```

**Expected times:**
- First query: 5-15s (Ollama model loading)
- Subsequent queries: 2-8s
- With OpenRouter fallback: 1-3s

**Create benchmark report:**
```
Ollama Performance Report
========================
Model: llama2
Document: test-doc.txt (3 chunks)

Query 1: "What is ML?" → 8.2s
Query 2: "List types" → 5.1s  
Query 3: "Compare them" → 4.9s

Average: 6.1s per query

Status: ✅ ACCEPTABLE for demo
(First query slow due to model loading, but acceptable)
```

**Checklist:**
- [ ] Benchmark times recorded
- [ ] Performance acceptable for demo
- [ ] No unexpected slowdowns
- [ ] Fallback performance documented

---

### Afternoon (Hours 5-8): Demo Polishing

#### Test 3.5: UI Polish (1 hour)

**Make the demo look good:**

1. **Loading indicators**
   - Add spinner during query processing
   - Show "Retrieving documents..."
   - Show "Generating response..."

2. **Visual feedback**
   - Highlight uploaded documents
   - Show query results clearly
   - Display source citations prominently

3. **Error messages**
   - Format errors nicely (not raw JSON)
   - Add "Try again" buttons
   - Log details to console for debugging

**Example improvements:**
```javascript
function showLoadingSpinner() {
  const spinner = document.getElementById('loadingSpinner');
  if (spinner) spinner.style.display = 'flex';
}

function hideLoadingSpinner() {
  const spinner = document.getElementById('loadingSpinner');
  if (spinner) spinner.style.display = 'none';
}

function showError(message, error) {
  const errorDiv = document.getElementById('errorMessage');
  errorDiv.innerHTML = `
    <div style="
      background: #fee2e2;
      border: 1px solid #fca5a5;
      border-radius: 4px;
      padding: 1rem;
      margin: 1rem 0;
    ">
      <strong style="color: #dc2626;">Error:</strong> ${escapeHtml(message)}
      <button onclick="location.reload()" style="
        margin-left: auto;
        padding: 0.5rem 1rem;
        background: #dc2626;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
      ">Try Again</button>
    </div>
  `;
  
  if (error) {
    console.error('Full error:', error);
  }
}
```

**Checklist:**
- [ ] Loading spinners show/hide correctly
- [ ] Error messages are user-friendly
- [ ] Response is formatted nicely
- [ ] Citations are prominent
- [ ] No console errors

---

#### Test 3.6: Demo Script (1.5 hours)

**Create a repeatable demo flow:**

**Demo Script File:** `DEMO_SCRIPT.md`

```markdown
# RAG Demo Script (5 minutes)

## Setup (Do before demo)
1. Start Ollama: `ollama serve`
2. Start ChromaDB: `docker run -p 8000:8000 chromadb/chroma`
3. Start Backend: `cd backend && npm start`
4. Verify all running: `./verify-backend-ollama.sh`
5. Open frontend in browser

## Demo Flow

### Part 1: Configuration (30 seconds)
1. Show config modal
2. Point out backend URL is localhost:11436
3. Show model is set to "llama2"
4. Show retrieval mode is "hybrid"
5. "This is all configurable - no hardcoded secrets!"

### Part 2: Document Upload (1 minute)
1. Click "Upload Document"
2. Select: test-doc.txt (pre-prepared with ML content)
3. Show it uploads successfully
4. Point out: "3 chunks created, indexed to ChromaDB"
5. Show document in list

### Part 3: Query Response (2 minutes)
1. Click in query box
2. Type: "What are the main types of machine learning?"
3. Show response streaming in real-time
4. Point out: 
   - "Response is streaming (SSE)"
   - "Source document is cited"
   - "Using local Ollama (check logs)"
5. Show second query faster (model already loaded)

### Part 4: Retrieval Quality (1 minute)
1. Ask: "Compare supervised and unsupervised learning"
2. Show it retrieved relevant documents
3. Show it structured the comparison nicely
4. "The retrieval found exactly what we needed"

### Part 5: Fallback Explanation (Optional)
1. Explain: "If Ollama was down, it would fallback to OpenRouter"
2. Show config again
3. "This makes it work in any environment"

## Talking Points
- "Backend is REST API with SSE streaming"
- "All configuration in browser - no secrets in code"
- "Hybrid retrieval: BM25 + Vector search"
- "Uses local Ollama for privacy, or falls back to cloud"
- "Documents are chunked and indexed in real-time"
```

**Dry run the demo:**
```bash
# Time yourself
- Do you finish in 5 minutes? ✅
- Does everything work first try? ✅
- Are your explanations clear? ✅
```

**Checklist:**
- [ ] Demo script written
- [ ] Dry run completed
- [ ] Timing is 5 minutes
- [ ] No bugs found in dry run
- [ ] Talking points practiced

---

#### Test 3.7: Final Sanity Check (1.5 hours)

**Before signing off, run through complete checklist:**

```bash
# COMPLETE END-TO-END TEST

# 1. Fresh start
pkill ollama
docker stop chromadb 2>/dev/null || true
pkill -f "npm start" 2>/dev/null || true
sleep 5

# 2. Start all services
# Terminal 1
ollama serve

# Terminal 2
docker run -p 8000:8000 chromadb/chroma

# Terminal 3
cd backend && npm start

# Terminal 4 - Run verification
./verify-backend-ollama.sh
# Expected: All green ✅

# 3. Frontend test
# Open browser, go to frontend
# Clear localStorage: CONFIG.clearConfig()
# Refresh → Config modal appears ✅

# 4. Configure
# Set backend to http://localhost:11436 ✅

# 5. Upload test document
# Try uploading test-doc.txt ✅

# 6. Query test
# Query: "What is machine learning?"
# Expected: Response in 5-15 seconds ✅

# 7. Check logs
# Backend logs should show:
# "Document processed" ✅
# "Query received" ✅
# "Provider: ollama_local" ✅

# 8. Test with Ollama down
pkill ollama
# Query should still work (fallback) ✅
# Restart Ollama
ollama serve

# 9. Open DevTools
# Check:
# - No console errors ✅
# - Network requests going to localhost:11436 ✅
# - localStorage has config ✅
```

**Success Checklist:**
- ✅ All services start cleanly
- ✅ Frontend loads without errors
- ✅ Config modal works
- ✅ Document upload works
- ✅ Query works with local Ollama
- ✅ Fallback chain works
- ✅ No hardcoded secrets
- ✅ XSS protection works
- ✅ Demo script is ready

---

## DAY 4-5 (OPTIONAL): Polish & Documentation

Only needed if you want to ship beyond demo.

### Day 4 (Half Day): Final Polish

- [ ] Add loading animations
- [ ] Format responses nicely
- [ ] Add helpful error messages
- [ ] Clean up any visual bugs
- [ ] Test on different browsers

### Day 5 (Half Day): Documentation

- [ ] Create user guide
- [ ] Screenshot walkthrough
- [ ] Add deployment instructions
- [ ] Document configuration options

---

## SUCCESS CRITERIA CHECKLIST

### ✅ Frontend Security
- [ ] No hardcoded API keys
- [ ] No hardcoded backend URLs
- [ ] Config stored in localStorage
- [ ] XSS prevention implemented
- [ ] User can configure any backend

### ✅ Document Management
- [ ] Can upload documents
- [ ] Documents are chunked and indexed
- [ ] Document list displays correctly
- [ ] Metadata stored and displayed

### ✅ Query & Response
- [ ] Can submit queries
- [ ] Responses stream in real-time (SSE)
- [ ] Response quality acceptable
- [ ] Source citations shown
- [ ] Error messages clear

### ✅ Local Ollama Integration
- [ ] Backend connects to Ollama
- [ ] Ollama inference works
- [ ] Local queries complete in <15s
- [ ] Fallback chain works
- [ ] Can toggle between providers

### ✅ Error Handling
- [ ] Network errors show message
- [ ] Service timeouts handled
- [ ] Invalid input rejected
- [ ] App doesn't crash
- [ ] Debug logs available

### ✅ Testing
- [ ] Verified with test document
- [ ] Multiple query types tested
- [ ] Retrieval quality verified
- [ ] Fallback tested
- [ ] Performance benchmarked

---

## ESTIMATED TIME BREAKDOWN

| Day | Task | Hours | Status |
|-----|------|-------|--------|
| **1** | Frontend security refactor | 8 | ✅ 1 day |
| **2** | Integration testing | 8 | ✅ 1 day |
| **3** | Ollama verification + polish | 8 | ✅ 1 day |
| **4** | Optional: Polish & docs | 4 | ⭕ If needed |
| **5** | Optional: Final review | 4 | ⭕ If needed |
| | **Total** | **24-32 hrs** | |

**REALISTIC TIME:** 3 solid days → demo ready

---

## WHAT SUCCESS LOOKS LIKE

After 3 days, you can:

1. **Demo to others**
   - "Here's the RAG system with local Ollama"
   - Upload document → Query → Get answer
   - Show streaming response
   - Explain fallback chain

2. **Share with team**
   - Frontend doesn't have hardcoded secrets
   - Anyone can point it at their backend
   - Works with local Ollama or cloud

3. **Iterate safely**
   - Backend architecture solid
   - Frontend configuration working
   - Can add features without breaking things
   - Logs show what's happening

4. **Move to production when ready**
   - Add auth layer
   - Add monitoring
   - Deploy backend
   - Scale infrastructure

---

## DAILY STANDUP NOTES

### Day 1 EOD
> "Removed all hardcoded secrets. Frontend now uses localStorage config modal. All API calls dynamic. XSS prevention added. No secrets in code."

### Day 2 EOD
> "Verified upload pipeline works. Documents chunk and index correctly. Query responses stream properly. Retrieved documents are relevant. Error handling solid."

### Day 3 EOD
> "Ollama verified working. Local queries 5-15s. Fallback to OpenRouter tested and working. Perf acceptable. Demo script ready. All systems green."

---

## FINAL DELIVERABLES

After 3 days you'll have:

1. ✅ **Secure frontend** - No secrets, configurable
2. ✅ **Working integration** - Frontend ↔ Backend verified
3. ✅ **Tested pipeline** - Upload → Index → Query works
4. ✅ **Local Ollama running** - Or fallback to cloud
5. ✅ **Demo ready** - 5-minute repeatable demo
6. ✅ **Error handling** - Graceful failures, clear messages
7. ✅ **Performance benchmarked** - Know the speed

---

## IF SOMETHING BREAKS

**Problem: Config modal doesn't appear**
- Solution: Check localStorage isn't disabled
- Check: `CONFIG.isConfigured()` in console

**Problem: Queries fail**
- Solution: Run verification script
- Check: Backend, Ollama, ChromaDB all running
- Look at: Backend console logs

**Problem: Streaming stops**
- Solution: Check: Connection timeout, large response?
- Fallback: Use non-streaming mode

**Problem: Document upload fails**
- Solution: Check file size (<10MB)
- Check: Backend has write permission to ./uploads

**Problem: Ollama too slow**
- Solution: Use smaller model
- Or: Switch to OpenRouter via config

---

## YOU'RE DONE WHEN

You can say with confidence:

> **"The RAG system is working. I can upload a document, ask it a question, and get a coherent answer sourced from that document. It works with local Ollama for privacy, or falls back to OpenRouter if needed. There are no hardcoded secrets anywhere. The code is secure. The demo is repeatable."**

---

**Start Day 1 morning. Finish Day 3 evening. Done.**

---

*This document is the complete reference for RAG_V8 architecture and execution. Last updated: April 12, 2026.*
