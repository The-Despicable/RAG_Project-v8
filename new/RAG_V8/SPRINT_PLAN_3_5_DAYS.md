# RAG Project: 3-5 Day Sprint to Demo-Ready
**Goal:** Get from current state to working, secure demo with local Ollama  
**Timeline:** 3-5 days of focused work  
**Success Criteria:** Can upload documents, query with local Ollama, share without embarrassment

---

## DAILY BREAKDOWN

---

## DAY 1: Frontend Security Fix (Full Day - ~8 hours)

**Goal:** Remove all hardcoded secrets and make frontend production-safe  
**Success:** Frontend can be configured for any backend URL without editing HTML

### Morning (Hours 1-4): Refactor HTML Structure

#### Task 1.1: Create Config Storage Module (1.5 hours)

**File:** `frontend/config.js` (NEW FILE)

```javascript
/**
 * Frontend Configuration Management
 * Stores and loads settings from localStorage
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
    
    // Load from localStorage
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

  static clearConfig() {
    Object.values(CONFIG_KEYS).forEach(key => localStorage.removeItem(key));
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
}

// Make globally available
window.CONFIG = ConfigManager;
```

**Checklist:**
- [ ] Create config.js in project root
- [ ] Test in browser console: `CONFIG.loadConfig()`
- [ ] Verify localStorage access works

---

#### Task 1.2: Create Config Modal (2 hours)

**File:** `frontend/config-modal.html` (NEW FILE - or embed in main HTML)

```html
<!-- Configuration Modal (add to obsidian_architect_v3.html) -->
<div id="configModal" style="
  display: none;
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0,0,0,0.5);
  z-index: 10000;
  align-items: center;
  justify-content: center;
">
  <div style="
    background: white;
    border-radius: 12px;
    padding: 2rem;
    width: 90%;
    max-width: 500px;
    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
  ">
    <h2 style="margin: 0 0 1.5rem; font-size: 20px;">Backend Configuration</h2>
    
    <form id="configForm" style="display: flex; flex-direction: column; gap: 1rem;">
      
      <!-- Backend URL -->
      <div>
        <label style="display: block; margin-bottom: 0.5rem; font-weight: 500;">Backend URL</label>
        <input 
          type="url" 
          id="backendUrl" 
          placeholder="http://localhost:11436"
          style="width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 4px; font-size: 14px;"
          required
        >
        <p style="font-size: 12px; color: #666; margin: 0.5rem 0 0;">
          Where your RAG backend is running
        </p>
      </div>

      <!-- API Key (optional) -->
      <div>
        <label style="display: block; margin-bottom: 0.5rem; font-weight: 500;">API Key (Optional)</label>
        <input 
          type="password" 
          id="apiKey" 
          placeholder="Leave blank for local development"
          style="width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 4px; font-size: 14px;"
        >
        <p style="font-size: 12px; color: #666; margin: 0.5rem 0 0;">
          If your backend requires authentication
        </p>
      </div>

      <!-- Model Selection -->
      <div>
        <label style="display: block; margin-bottom: 0.5rem; font-weight: 500;">Default Model</label>
        <select 
          id="model"
          style="width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 4px; font-size: 14px;"
        >
          <option value="llama2">Llama 2</option>
          <option value="neural-chat">Neural Chat</option>
          <option value="mistral">Mistral</option>
          <option value="openrouter">OpenRouter (any model)</option>
        </select>
      </div>

      <!-- Retrieval Mode -->
      <div>
        <label style="display: block; margin-bottom: 0.5rem; font-weight: 500;">Retrieval Mode</label>
        <select 
          id="retrievalMode"
          style="width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 4px; font-size: 14px;"
        >
          <option value="hybrid">Hybrid (BM25 + Vector)</option>
          <option value="vector">Vector Only</option>
          <option value="bm25">BM25 Only</option>
        </select>
      </div>

      <!-- Debug Mode -->
      <div style="display: flex; align-items: center; gap: 0.5rem;">
        <input 
          type="checkbox" 
          id="debugMode"
          style="width: 16px; height: 16px; cursor: pointer;"
        >
        <label for="debugMode" style="margin: 0; cursor: pointer;">Enable debug mode (logs to console)</label>
      </div>

      <!-- Buttons -->
      <div style="display: flex; gap: 1rem; margin-top: 1.5rem;">
        <button 
          type="submit"
          style="flex: 1; padding: 0.75rem; background: #2563eb; color: white; border: none; border-radius: 4px; font-weight: 500; cursor: pointer;"
        >
          Save Configuration
        </button>
        <button 
          type="button"
          id="resetConfig"
          style="flex: 1; padding: 0.75rem; background: #e5e7eb; color: #1f2937; border: none; border-radius: 4px; font-weight: 500; cursor: pointer;"
        >
          Reset to Defaults
        </button>
      </div>
    </form>

    <p style="font-size: 12px; color: #999; margin: 1rem 0 0; text-align: center;">
      Your configuration is saved locally in your browser
    </p>
  </div>
</div>

<script>
// Config Modal Handler
(function() {
  const modal = document.getElementById('configModal');
  const form = document.getElementById('configForm');
  const resetBtn = document.getElementById('resetConfig');
  const inputs = {
    backendUrl: document.getElementById('backendUrl'),
    apiKey: document.getElementById('apiKey'),
    model: document.getElementById('model'),
    retrievalMode: document.getElementById('retrievalMode'),
    debugMode: document.getElementById('debugMode'),
  };

  // Load config on page load
  function loadConfig() {
    const config = CONFIG.loadConfig();
    inputs.backendUrl.value = config.backendUrl;
    inputs.apiKey.value = config.apiKey || '';
    inputs.model.value = config.model;
    inputs.retrievalMode.value = config.retrievalMode;
    inputs.debugMode.checked = config.debugMode;
  }

  // Save on form submit
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    if (!CONFIG.validateBackendUrl(inputs.backendUrl.value)) {
      alert('Invalid backend URL');
      return;
    }

    CONFIG.saveConfig({
      backendUrl: inputs.backendUrl.value,
      apiKey: inputs.apiKey.value,
      model: inputs.model.value,
      retrievalMode: inputs.retrievalMode.value,
      debugMode: inputs.debugMode.checked,
    });

    alert('Configuration saved!');
    modal.style.display = 'none';
    location.reload(); // Reload to apply new config
  });

  // Reset to defaults
  resetBtn.addEventListener('click', () => {
    if (confirm('Reset all settings to defaults?')) {
      CONFIG.clearConfig();
      loadConfig();
    }
  });

  // Show modal if not configured
  function showIfNeeded() {
    if (!CONFIG.isConfigured()) {
      modal.style.display = 'flex';
    }
  }

  // Make modal toggleable
  window.showConfigModal = () => {
    modal.style.display = 'flex';
  };

  window.hideConfigModal = () => {
    modal.style.display = 'none';
  };

  // Initialize
  loadConfig();
  showIfNeeded();
})();
</script>
```

**Checklist:**
- [ ] Add modal HTML to `obsidian_architect_v3.html` (before closing body)
- [ ] Add config.js script tag before modal script
- [ ] Test modal appears on first load
- [ ] Test form saves to localStorage
- [ ] Test reset button clears data

---

### Afternoon (Hours 5-8): Replace Hardcoded Values

#### Task 1.3: Update API Calls (2 hours)

**File:** `obsidian_architect_v3.html` - Update all fetch calls

**Find and replace pattern:**

```javascript
// BEFORE (hardcoded):
const BACKEND_URL = 'https://rag-project-v7.onrender.com/query';
const API_KEY = 'key-user1';

// AFTER (dynamic):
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

// Example: Replace query call
async function sendQuery(query) {
  try {
    const response = await fetch(getBackendUrl('/query'), {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        query: query,
        retrievalMode: CONFIG.loadConfig().retrievalMode,
        stream: true,
      }),
    });
    
    if (!response.ok) {
      throw new Error(`Query failed: ${response.status}`);
    }

    // Handle SSE response...
  } catch (error) {
    console.error('Query error:', error);
    showError(`Query failed: ${error.message}`);
  }
}
```

**All endpoints to update:**
1. `/query` - Query submission
2. `/documents` - Document listing
3. `/documents/upload` - Document upload
4. `/health` - Health check

**Checklist:**
- [ ] Replace all hardcoded `rag-project-v7.onrender.com` references
- [ ] Replace all `key-user1` references
- [ ] Update all fetch calls to use `getBackendUrl()`
- [ ] Update all fetch headers to use `getAuthHeaders()`
- [ ] Test each endpoint with new backend URL

---

#### Task 1.4: Input Sanitization (1 hour)

**File:** `obsidian_architect_v3.html` - Add sanitization functions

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
  
  // Remove potentially dangerous characters
  let sanitized = String(query).trim();
  
  // Max length validation
  if (sanitized.length > 5000) {
    throw new Error('Query too long (max 5000 characters)');
  }
  
  return sanitized;
}

/**
 * Sanitize and display response text
 */
function displayResponseText(text) {
  const escaped = escapeHtml(text);
  return escaped;
}

// Usage in response display:
const responseDiv = document.getElementById('response');
responseDiv.innerHTML = displayResponseText(response.text);
// NOT: responseDiv.innerHTML = response.text; // VULNERABLE!
```

**Checklist:**
- [ ] Add sanitization functions to main HTML file
- [ ] Replace all innerHTML assignments with sanitized versions
- [ ] Test with special characters: <script>, &, ", '
- [ ] Verify XSS prevention (characters should be escaped, not executed)

---

#### Task 1.5: End-of-Day Testing (1 hour)

```bash
# MANUAL TEST CHECKLIST:

1. Browser DevTools - Check localStorage:
   - Open DevTools → Application → Local Storage
   - Verify rag_backend_url, rag_api_key stored
   
2. Config Modal:
   - Clear localStorage: CONFIG.clearConfig()
   - Refresh page → Config modal appears
   - Fill in: http://localhost:11436, leave API key blank
   - Click Save → Settings persisted
   
3. API Calls:
   - Open backend at http://localhost:11436/health
   - In frontend: try query
   - Check Network tab → request goes to localhost:11436 (not render.com)
   
4. Sanitization:
   - Paste <script>alert('XSS')</script> as query
   - Should display as text, not execute
   
5. No Hardcoded Secrets:
   - Search HTML for "key-user1" → ZERO results
   - Search HTML for "render.com" → ZERO results
   - Search HTML for "rag-project" → ZERO results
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
- [ ] Backend processes PDF (creates chunks)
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
- ✅ Citation accuracy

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
// Add to config modal or console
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
      console.log(`  ---`);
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

**Specific fixes:**

```javascript
// Add visual feedback
function showLoadingSpinner() {
  const spinner = document.getElementById('loadingSpinner');
  spinner.style.display = 'flex';
}

function hideLoadingSpinner() {
  const spinner = document.getElementById('loadingSpinner');
  spinner.style.display = 'none';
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
docker stop chromadb
cd backend && npm stop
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
   - Test suite ready for Day 4+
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

Let me know when you're ready to start and which day you'd like to focus on first.
