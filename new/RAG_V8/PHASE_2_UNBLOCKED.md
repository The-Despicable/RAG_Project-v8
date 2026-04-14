# PHASE 2 UNBLOCKED - CLOUD CONFIG (30-45 MINUTES)

**Status**: Code already on OpenRouter, just needs config  
**Goal**: Unblock Phase 2 and move to Phase 3  
**Approach**: Minimal configuration, maximum clarity

---

## 🎯 WHAT YOU'RE DOING

```
Current State:
Backend: ✅ Already configured for OpenRouter (just needs API key)
Embeddings: ✅ Set up to use OpenRouter API
Vector DB: ⚠️ ChromaDB ready but service not running
LLM: ⚠️ OpenRouter configured but API key missing

Target State (End of Phase 2):
✅ OpenRouter API key in .env
✅ ChromaDB running locally
✅ Backend can talk to both services
✅ Ready for Phase 3 testing
```

---

## 📋 4-STEP UNBLOCKING PROCESS

### STEP 1: Get API Credentials (5-10 minutes)

**OPTION A: Ollama API (PRIMARY - Your Preferred Route)**

**What to do**:
```bash
# Get Ollama API Key and endpoint
# From your Ollama API provider:
# - Endpoint URL (e.g., https://api.ollama.ai or your proxy server)
# - API Key (provided by service or proxy)

# Store these values:
OLLAMA_API_URL=https://your-ollama-api-endpoint.com
OLLAMA_API_KEY=your_api_key_here
```

**Verify key works**:
```bash
# Test the API immediately
OLLAMA_API_URL="https://your-ollama-api-endpoint.com"
OLLAMA_API_KEY="your_key_here"

curl -X POST "$OLLAMA_API_URL/api/embeddings" \
  -H "Authorization: Bearer $OLLAMA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"nomic-embed-text","prompt":"test"}'

# Expected: JSON with embeddings array
```

---

**OPTION B: OpenRouter (FALLBACK)**

**What to do**:
```bash
# 1. Go to https://openrouter.ai
# 2. Sign up (free account)
# 3. Click "Keys" in sidebar
# 4. Create new key
# 5. Copy the key (looks like: sk_or_xxxxxxxxx)
```

**Verify key works**:
```bash
# Test the key immediately
OPENROUTER_KEY="sk_or_your_key_here"

curl -X POST "https://openrouter.ai/api/v1/auth/key" \
  -H "Authorization: Bearer $OPENROUTER_KEY" \
  -H "Content-Type: application/json"

# Expected response:
# {"data":{"plan":"free","limit":1000,"used":0}}
```

**⏱️ Time**: 5-10 minutes (get whatever you have)

---

### STEP 2: Configure .env with Your Primary Route (10 minutes)

**File**: `RAG_V8/backend/.env`

---

#### **OPTION A: Ollama API as PRIMARY (with OpenRouter fallback)**

**FIND THIS SECTION** (in existing .env):
```bash
# Likely has some config already...
OLLAMA_URL=...
CHROMA_URL=...
```

**REPLACE WITH THIS**:
```bash
# ═══════════════════════════════════════════════════════
# NODE ENVIRONMENT
# ═══════════════════════════════════════════════════════
NODE_ENV=development
PORT=3000
LOG_LEVEL=info

# ═══════════════════════════════════════════════════════
# PRIMARY: OLLAMA API (Cloud or Proxy)
# ═══════════════════════════════════════════════════════
OLLAMA_API_URL=https://your-ollama-api-endpoint.com
OLLAMA_API_KEY=your_api_key_here
OLLAMA_MODEL=mistral
EMBEDDING_MODEL=nomic-embed-text
OLLAMA_TIMEOUT=30000

# ═══════════════════════════════════════════════════════
# FALLBACK 1: LOCAL OLLAMA (via proxy or direct)
# ═══════════════════════════════════════════════════════
OLLAMA_LOCAL_URL=http://localhost:11434
OLLAMA_LOCAL_PROXY_URL=http://proxy-server:port

# ═══════════════════════════════════════════════════════
# FALLBACK 2: OPENROUTER (if Ollama unavailable)
# ═══════════════════════════════════════════════════════
OPENROUTER_API_KEY=sk_or_your_key_here
OPENROUTER_MODEL=google/gemini-pro
OPENROUTER_EMBEDDING_MODEL=openai/text-embedding-3-small
OPENROUTER_TIMEOUT=30000

# ═══════════════════════════════════════════════════════
# CHROMADB CONFIGURATION (Local Vector Database)
# ═══════════════════════════════════════════════════════
CHROMA_URL=http://localhost:8000
CHROMA_COLLECTION_NAME=rag_docs

# ═══════════════════════════════════════════════════════
# DATABASE & STORAGE
# ═══════════════════════════════════════════════════════
DB_PATH=./chat.db

# ═══════════════════════════════════════════════════════
# RATE LIMITING
# ═══════════════════════════════════════════════════════
RATE_LIMIT_QUERIES_PER_MINUTE=10
RATE_LIMIT_UPLOADS_PER_HOUR=5

# ═══════════════════════════════════════════════════════
# SECURITY & VALIDATION
# ═══════════════════════════════════════════════════════
MAX_QUERY_LENGTH=5000
MAX_UPLOAD_SIZE=10485760
```

**What this does**:
- ✅ Tries Ollama API first (your primary)
- ✅ Falls back to local Ollama if available
- ✅ Falls back to OpenRouter if all else fails
- ✅ Uses ChromaDB for vectors (always)

---

#### **OPTION B: OpenRouter as PRIMARY (with Ollama local fallback)**

**REPLACE WITH THIS** (if you prefer OpenRouter first):
```bash
# ═══════════════════════════════════════════════════════
# NODE ENVIRONMENT
# ═══════════════════════════════════════════════════════
NODE_ENV=development
PORT=3000
LOG_LEVEL=info

# ═══════════════════════════════════════════════════════
# PRIMARY: OPENROUTER
# ═══════════════════════════════════════════════════════
OPENROUTER_API_KEY=sk_or_your_key_here
OPENROUTER_MODEL=google/gemini-pro
OPENROUTER_EMBEDDING_MODEL=openai/text-embedding-3-small
OPENROUTER_TIMEOUT=30000

# ═══════════════════════════════════════════════════════
# FALLBACK: LOCAL OLLAMA
# ═══════════════════════════════════════════════════════
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=mistral
EMBEDDING_MODEL=nomic-embed-text

# ═══════════════════════════════════════════════════════
# CHROMADB CONFIGURATION (Local Vector Database)
# ═══════════════════════════════════════════════════════
CHROMA_URL=http://localhost:8000
CHROMA_COLLECTION_NAME=rag_docs

# ═══════════════════════════════════════════════════════
# DATABASE & STORAGE
# ═══════════════════════════════════════════════════════
DB_PATH=./chat.db

# ═══════════════════════════════════════════════════════
# RATE LIMITING
# ═══════════════════════════════════════════════════════
RATE_LIMIT_QUERIES_PER_MINUTE=10
RATE_LIMIT_UPLOADS_PER_HOUR=5

# ═══════════════════════════════════════════════════════
# SECURITY & VALIDATION
# ═══════════════════════════════════════════════════════
MAX_QUERY_LENGTH=5000
MAX_UPLOAD_SIZE=10485760
```

---

**Verify .env is readable**:
```bash
# Check file exists and has your keys
grep OLLAMA_API_KEY backend/.env
# Should show: OLLAMA_API_KEY=your_key (if using Option A)

grep CHROMA_URL backend/.env  
# Should show: CHROMA_URL=http://localhost:8000
```

**⏱️ Time**: 5-10 minutes

---

### STEP 3: Start ChromaDB Locally (10 minutes)

**Option A: Docker (Recommended)**
```bash
# Terminal 1: Start ChromaDB
docker run -d -p 8000:8000 --name chroma chromadb/chroma:latest

# Verify it's running
docker ps | grep chroma
# Should show: chroma running

# Test connectivity
curl http://localhost:8000/api/v1/heartbeat
# Expected: {"version":"..."}
```

**Option B: Python (Alternative)**
```bash
# Terminal 1: Install and run
pip install chromadb
chroma run --host localhost --port 8000

# Keep terminal open
```

**Option C: Check if already running**
```bash
# Maybe it's already running from before?
curl http://localhost:8000/api/v1/heartbeat

# If you get JSON response → Already running ✅
# If connection refused → Not running, use Option A or B
```

**⏱️ Time**: 5-10 minutes (mostly waiting for container)

---

### STEP 4: Verify Configuration Works (10 minutes)

**Create test script** `verify-cloud-config.sh`:
```bash
#!/bin/bash
set -e

echo "🔍 Verifying Cloud Configuration..."
echo ""

# Test 1: .env is valid
echo -n "1. .env has required API keys... "
HAS_OLLAMA=$(grep -c "OLLAMA_API_KEY\|OLLAMA_LOCAL_URL" backend/.env || true)
HAS_OPENROUTER=$(grep -c "OPENROUTER_API_KEY" backend/.env || true)

if [ "$HAS_OLLAMA" -gt 0 ] || [ "$HAS_OPENROUTER" -gt 0 ]; then
    echo "✅"
else
    echo "❌ No API keys found in .env"
    exit 1
fi

# Test 2a: Ollama API is reachable (if configured)
if grep -q "OLLAMA_API_URL=" backend/.env; then
    echo -n "2a. Ollama API is reachable... "
    OLLAMA_URL=$(grep OLLAMA_API_URL backend/.env | cut -d= -f2)
    OLLAMA_KEY=$(grep OLLAMA_API_KEY backend/.env | cut -d= -f2)
    if curl -s -H "Authorization: Bearer $OLLAMA_KEY" "$OLLAMA_URL/api/embeddings" > /dev/null 2>&1; then
        echo "✅"
    else
        echo "⚠️  (will try fallback)"
    fi
fi

# Test 2b: OpenRouter API is reachable (if configured)
if grep -q "OPENROUTER_API_KEY=" backend/.env; then
    echo -n "2b. OpenRouter API is reachable... "
    OPENROUTER_KEY=$(grep OPENROUTER_API_KEY backend/.env | cut -d= -f2)
    if curl -s -H "Authorization: Bearer $OPENROUTER_KEY" \
        "https://openrouter.ai/api/v1/auth/key" > /dev/null 2>&1; then
        echo "✅"
    else
        echo "⚠️  (key may be invalid)"
    fi
fi

# Test 3: ChromaDB is running
echo -n "3. ChromaDB is running... "
if curl -s http://localhost:8000/api/v1/heartbeat > /dev/null; then
    echo "✅"
else
    echo "❌ ChromaDB not accessible at http://localhost:8000"
    exit 1
fi

# Test 4: Backend can start
echo -n "4. Backend starts without errors... "
cd backend
timeout 5 node server.js > /tmp/backend.log 2>&1 &
sleep 2
if curl -s http://localhost:3000 | grep -q "RAG Server"; then
    echo "✅"
    kill %1 2>/dev/null
else
    echo "❌ Backend failed to start"
    cat /tmp/backend.log
    exit 1
fi

echo ""
echo "✅ ALL CHECKS PASSED!"
echo ""
echo "API Priority:"
if grep -q "OLLAMA_API_URL=" backend/.env; then
    echo "  1. Ollama API (primary)"
fi
if grep -q "OLLAMA_LOCAL" backend/.env; then
    echo "  2. Local Ollama via Proxy (fallback)"
fi
if grep -q "OPENROUTER_API_KEY" backend/.env; then
    echo "  3. OpenRouter (fallback)"
fi
echo ""
echo "Ready for Phase 3: Testing"
```

**Run it**:
```bash
chmod +x verify-cloud-config.sh
./verify-cloud-config.sh

# Expected output (Option A - Ollama API):
# 1. .env has required API keys... ✅
# 2a. Ollama API is reachable... ✅
# 3. ChromaDB is running... ✅
# 4. Backend starts without errors... ✅
#
# API Priority:
#   1. Ollama API (primary)
#   2. Local Ollama via Proxy (fallback)
#   3. OpenRouter (fallback)
#
# ✅ ALL CHECKS PASSED!
```

**⏱️ Time**: 5-10 minutes

---

## ✅ PHASE 2 COMPLETE CHECKLIST

After these 4 steps:

- [ ] Step 1: OpenRouter API key obtained and tested
- [ ] Step 2: .env configured with OpenRouter + ChromaDB settings
- [ ] Step 3: ChromaDB running locally (docker or python)
- [ ] Step 4: Verification script passes all 4 checks
- [ ] Backend starts without errors
- [ ] OpenRouter API is reachable
- [ ] ChromaDB is accessible

**Once all checked**: Move to Phase 3 🚀

---

## 📊 WHAT'S RUNNING NOW

```
Your System (Post-Phase 2)
├─ OpenRouter API          ✅ Cloud (authentication ready)
├─ ChromaDB                ✅ Local (docker container or python)
├─ Node.js backend         ✅ Ready to start
├─ SQLite database         ✅ Local
└─ Your code               ✅ Already configured for this setup
```

---

## ⚠️ COMMON ISSUES & FIXES

### Issue: "OpenRouter API key invalid"
```bash
# Check your key format
grep OPENROUTER_API_KEY backend/.env

# Should look like: OPENROUTER_API_KEY=sk_or_xxxxx
# If not, regenerate from https://openrouter.ai/keys
```

### Issue: "ChromaDB not accessible"
```bash
# Check if running
docker ps | grep chroma
# If not running: docker run -d -p 8000:8000 chromadb/chroma:latest

# Or test direct connection
curl http://localhost:8000/api/v1/heartbeat
# Should return JSON, not "Connection refused"
```

### Issue: "Backend won't start"
```bash
# Check logs
tail -20 backend/server.log
# Look for: what's actually failing

# Check .env syntax (no quotes around values)
cat backend/.env
# Should be: KEY=value (not KEY="value")
```

---

## 🎯 NEXT: PHASE 3 (After you complete Phase 2)

Once Phase 2 is done:

```bash
cd RAG_V8/backend

# Start backend
node server.js

# In another terminal, run tests
./smoke-tests.sh

# Expected: All 7 tests pass ✅
```

Then proceed with Phase 3 testing.

---

## 📝 SUMMARY: WHAT YOU'RE DOING

| Step | Action | Time | Tool |
|------|--------|------|------|
| 1 | Get OpenRouter key | 5 min | Browser |
| 2 | Configure .env | 5-10 min | Text editor |
| 3 | Start ChromaDB | 5-10 min | Docker/Python |
| 4 | Verify all 4 checks pass | 5-10 min | Bash script |
| **Total** | **Phase 2 Complete** | **30-45 min** | ✅ |

---

## 🚀 FINAL INSTRUCTION

**Do these 4 steps in order. Don't skip verification.**

Once all 4 pass:
- Phase 2 is UNBLOCKED ✅
- You can proceed to Phase 3 ✅
- System is configured for cloud ✅

---

**Status**: Ready to execute  
**Difficulty**: Straightforward (just config + Docker)  
**Expected outcome**: Working backend + cloud APIs  

**Go ahead, and report back when Phase 2 is complete!** 🎉
