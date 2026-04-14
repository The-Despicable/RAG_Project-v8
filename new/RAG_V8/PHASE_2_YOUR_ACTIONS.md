# 🚀 PHASE 2 - YOUR 3-STEP EXECUTION

```
╔═══════════════════════════════════════════════════════════════╗
║           PHASE 2 OPENROUTER ROUTE - YOUR ACTIONS            ║
║                    Estimated: 10 minutes                     ║
╚═══════════════════════════════════════════════════════════════╝
```

---

## ✅ I'VE PREPARED (Already Done)

```
✓ backend/.env created
✓ OpenRouter set as PRIMARY
✓ Fallback chain configured
✓ Placeholder left for your API key
✓ All comments and documentation added
```

---

## 🎯 YOUR 3 ACTIONS (Next 10 minutes)

### ACTION 1: Get OpenRouter API Key (3 minutes)

**Step 1.1**: Open browser
```
→ Go to: https://openrouter.ai/keys
```

**Step 1.2**: Sign up or login
```
→ Create free account (if needed)
→ Verify email
```

**Step 1.3**: Create API key
```
→ Click "Create Key"
→ Copy the key (starts with: sk_or_)
→ Keep it safe
```

**Expected**: Key looks like: `sk_or_xxxxxxxxxxxxxxxxxxx`

---

### ACTION 2: Update backend/.env with your key (2 minutes)

**Step 2.1**: Open the .env file
```bash
# Navigate to backend directory
cd RAG_V8/backend

# Open .env in your editor
nano .env
# or: code .env
# or: vim .env
# or: any text editor
```

**Step 2.2**: Find this line
```bash
OPENROUTER_API_KEY=sk_or_REPLACE_WITH_YOUR_KEY_HERE
```

**Step 2.3**: Replace with your actual key
```bash
# BEFORE:
OPENROUTER_API_KEY=sk_or_REPLACE_WITH_YOUR_KEY_HERE

# AFTER:
OPENROUTER_API_KEY=sk_or_xxxxxxxxxxxxxx
```

**Step 2.4**: Save file
```bash
# nano: Ctrl+O → Enter → Ctrl+X
# vim: :wq
# code: Ctrl+S
# other editor: Save normally
```

**Verify**: 
```bash
# Check it was saved
grep OPENROUTER_API_KEY backend/.env
# Should show: OPENROUTER_API_KEY=sk_or_xxxxx (NOT the placeholder)
```

---

### ACTION 3: Start ChromaDB (5 minutes)

**Step 3.1**: Check if Docker is installed
```bash
docker --version

# If installed: Shows version (e.g., Docker version 20.10.0)
# If NOT installed: "command not found"
#   → Go to: https://docker.com/get-started
#   → Install Docker Desktop
#   → Come back and run next command
```

**Step 3.2**: Start ChromaDB container
```bash
docker run -d -p 8000:8000 --name chroma chromadb/chroma:latest

# Expected output: (a container ID, like: a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p)
```

**Step 3.3**: Verify ChromaDB is running
```bash
# Check container is running
docker ps | grep chroma

# Expected: NAMES column shows "chroma" and STATUS shows "Up"

# Test API endpoint
curl http://localhost:8000/api/v1/heartbeat

# Expected response (should be valid JSON):
# {"version":"0.4.24"}
```

**If curl not available** (Windows):
```bash
# Using PowerShell
Invoke-WebRequest -Uri "http://localhost:8000/api/v1/heartbeat"
```

---

## ✅ CHECKLIST: Did you complete all 3 actions?

```
[ ] Action 1: Got OpenRouter API key (sk_or_xxxxx)
[ ] Action 2: Updated .env with your actual key
[ ] Action 3: Started ChromaDB (docker run...)
[ ] Action 3b: Verified ChromaDB running (curl heartbeat)
```

---

## 📋 WHEN YOU'RE DONE

**Report back with**:
```
Phase 2 Execution Complete:
✅ OpenRouter API key in .env: YES/NO
✅ ChromaDB running: YES/NO
✅ Ready for verification: YES/NO
```

**Then I will**:
- Run connectivity verification script
- Check OpenRouter API reachable
- Check ChromaDB accessible
- Check backend can start
- Confirm Phase 2 ✅ COMPLETE
- Provide Phase 3 guide

---

## ⚠️ COMMON ISSUES & QUICK FIXES

### "Docker not found"
```bash
→ Install Docker: https://docker.com/get-started
→ Restart terminal after install
→ Try again: docker run -d -p 8000:8000 chromadb/chroma:latest
```

### "Port 8000 already in use"
```bash
# Check what's using port 8000
netstat -tulpn | grep 8000  # Linux/Mac
netstat -ano | findstr :8000  # Windows

# If it's another instance, kill it
docker stop chroma
docker rm chroma

# Then try again: docker run -d -p 8000:8000 chromadb/chroma:latest
```

### "OpenRouter key invalid"
```bash
→ Go back to openrouter.ai/keys
→ Verify you copied entire key (starts with sk_or_)
→ Verify no extra spaces
→ Create new key if needed
→ Update .env again
```

### "grep command not found" (Windows)
```bash
# Use findstr instead
findstr OPENROUTER_API_KEY backend\.env

# Or just open .env in notepad and look for the line
```

---

## 🚀 GO!

**Ready?**

1. Open: https://openrouter.ai/keys
2. Get your key
3. Update: backend/.env (replace placeholder)
4. Run: docker run -d -p 8000:8000 chromadb/chroma:latest
5. Verify: curl http://localhost:8000/api/v1/heartbeat
6. Report back: ✅

**~10 minutes from now, Phase 2 is done!**

---

**Let me know when you've completed all 3 actions!** 🎉
