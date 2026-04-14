# RAG_V8 - PRODUCTION READY DEPLOYMENT GUIDE

**Version**: 8.0.0 - Production Ready  
**Status**: ✅ All Bugs Fixed & Documented  
**Last Updated**: April 11, 2026  
**Estimated Time to Production**: 2-3 hours

---

## 📋 TABLE OF CONTENTS

1. [Prerequisites & System Requirements](#prerequisites--system-requirements)
2. [Pre-Flight Checklist](#pre-flight-checklist)
3. [Installation & Setup (Step-by-Step)](#installation--setup-step-by-step)
4. [Configuration](#configuration)
5. [Service Startup](#service-startup)
6. [Testing & Validation](#testing--validation)
7. [Troubleshooting](#troubleshooting)
8. [Production Deployment](#production-deployment)
9. [Monitoring & Maintenance](#monitoring--maintenance)
10. [Success Verification](#success-verification)

---

## Prerequisites & System Requirements

### Hardware Requirements
- **CPU**: Dual-core minimum (4+ cores recommended)
- **RAM**: 8GB minimum (16GB for optimal performance)
- **Disk**: 50GB free (for models and embeddings)
- **Network**: Stable internet connection

### Software Requirements

#### Operating System
- ✅ Linux (Ubuntu 20.04+, Debian 11+)
- ✅ macOS (12+)
- ✅ Windows 10/11 (with WSL2)

#### Required Software

**1. Node.js**
```bash
# Check if installed
node --version
npm --version

# Required: Node 18+ and npm 9+
# Download from: https://nodejs.org/
```

**2. Ollama** (Local LLM)
```bash
# Check if installed
ollama --version

# Download from: https://ollama.ai
# This provides local LLM capabilities
```

**3. Docker** (For ChromaDB)
```bash
# Check if installed
docker --version

# Download from: https://www.docker.com/
# Alternative: Can run ChromaDB without Docker
```

**4. Git** (Optional but recommended)
```bash
# Check if installed
git --version

# Download from: https://git-scm.com/
```

#### Python (Optional, for utilities)
```bash
# Check if installed
python3 --version

# Required only for advanced utilities
# Download from: https://www.python.org/
```

---

## Pre-Flight Checklist

### ✅ Before Starting Installation

```bash
# 1. Verify Node.js version
node --version
# Expected: v18.0.0 or higher

# 2. Verify npm version
npm --version
# Expected: v9.0.0 or higher

# 3. Check available disk space
df -h /
# Expected: At least 50GB available

# 4. Check available RAM
free -h
# Expected: At least 8GB available

# 5. Verify internet connection
ping google.com
# Expected: Successful ping

# 6. Create working directory
mkdir -p ~/projects/rag-v8
cd ~/projects/rag-v8

# 7. Extract RAG_V8 files
# (Assuming you have the zip file)
unzip RAG_V8_updated.zip
cd RAG_V8
```

### System Compatibility Check Script

```bash
#!/bin/bash
echo "🔍 Checking system compatibility..."

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Install from https://nodejs.org/"
    exit 1
fi
echo "✅ Node.js: $(node --version)"

# Check npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm not found. Install Node.js"
    exit 1
fi
echo "✅ npm: $(npm --version)"

# Check Ollama
if ! command -v ollama &> /dev/null; then
    echo "⚠️  Ollama not found. Install from https://ollama.ai"
else
    echo "✅ Ollama installed"
fi

# Check Docker
if ! command -v docker &> /dev/null; then
    echo "⚠️  Docker not found. Install from https://docker.com (optional)"
else
    echo "✅ Docker: $(docker --version)"
fi

# Check disk space
DISK_SPACE=$(df -h / | awk 'NR==2 {print $4}' | sed 's/G//')
if (( $(echo "$DISK_SPACE < 50" | bc -l) )); then
    echo "❌ Insufficient disk space. Need 50GB, have ${DISK_SPACE}GB"
    exit 1
fi
echo "✅ Disk space: ${DISK_SPACE}GB available"

# Check RAM
RAM=$(free -h | awk 'NR==2 {print $2}' | sed 's/G//')
if (( $(echo "$RAM < 8" | bc -l) )); then
    echo "❌ Insufficient RAM. Need 8GB, have ${RAM}GB"
    exit 1
fi
echo "✅ RAM: ${RAM}GB available"

echo "✅ All checks passed! Ready to install."
```

Save as `check_system.sh`, then run:
```bash
chmod +x check_system.sh
./check_system.sh
```

---

## Installation & Setup (Step-by-Step)

### PHASE 1: Prepare Backend

#### Step 1.1: Navigate to Backend Directory
```bash
cd RAG_V8/backend

# Verify you're in the right place
pwd
# Should end with: .../RAG_V8/backend

ls -la
# Should see: app.js, package.json, db-promise.js, etc.
```

#### Step 1.2: Install Node.js Dependencies
```bash
# Install all dependencies from package.json
npm install

# This will:
# - Create node_modules directory (~227MB)
# - Install 50+ packages
# - Create package-lock.json
# Time: 2-5 minutes depending on connection

# Verify installation
npm list --depth=0
# Should show all dependencies installed
```

#### Step 1.3: Create Environment Configuration
```bash
# Copy the example environment file
cp .env.example .env

# Edit the configuration
nano .env
# or use your preferred editor: vim, code, etc.
```

**Expected .env content:**
```bash
# OpenRouter API (Optional - for cloud model support)
OPENROUTER_API_KEY=

# Local Ollama Configuration
OLLAMA_API_URL=http://localhost:11434

# ChromaDB Configuration
CHROMA_DB_URL=http://localhost:8000

# Server Configuration
NODE_ENV=development
PORT=3000
```

#### Step 1.4: Create Required Directories
```bash
# Create directories if they don't exist
mkdir -p data
mkdir -p uploads
mkdir -p logs

# Verify
ls -la | grep -E "data|uploads|logs"
# Should show all three directories
```

#### Step 1.5: Verify Database Files
```bash
# Check if database files exist
ls -lh *.db data/*.json

# Expected files:
# - chat.db (database)
# - data/chunks_with_embeddings.json (embeddings)
# - data/docs.json (documents)
```

---

### PHASE 2: Install & Configure Services

#### Step 2.1: Install Ollama

**macOS:**
```bash
# Download and run installer
curl -fsSL https://ollama.ai/install.sh | sh

# Verify
ollama --version

# Start Ollama (if not running)
ollama serve
# Keep this terminal open! This runs the Ollama server
```

**Linux:**
```bash
# Download and run installer
curl -fsSL https://ollama.ai/install.sh | sh

# Verify
ollama --version

# Start Ollama in another terminal
ollama serve
# Keep this terminal open!
```

**Windows (WSL2):**
```bash
# In WSL2 terminal
curl -fsSL https://ollama.ai/install.sh | sh

# Verify
ollama --version

# Start Ollama
ollama serve
# Keep this terminal open!
```

#### Step 2.2: Pull Required Models

**In a NEW terminal (keep Ollama running in previous terminal):**
```bash
# Pull embedding model (required for vector search)
ollama pull nomic-embed-text
# Size: ~274 MB
# Time: 1-2 minutes

# Pull chat model (required for responses)
ollama pull gemma:2b
# Size: ~1.6 GB
# Time: 3-5 minutes

# Optional: Pull larger model for better quality
ollama pull gemma:7b
# Size: ~4.7 GB
# Time: 5-10 minutes

# Verify models are installed
ollama list
# Should show:
# - nomic-embed-text
# - gemma:2b
# - (optional) gemma:7b
```

#### Step 2.3: Test Ollama Connection
```bash
# Test embedding endpoint
curl -X POST http://localhost:11434/api/embeddings \
  -H "Content-Type: application/json" \
  -d '{
    "model": "nomic-embed-text",
    "prompt": "Hello world"
  }' | head -c 100

# Expected: JSON with embedding array starting with numbers like [0.123, -0.456, ...]

# Test generation endpoint
curl -X POST http://localhost:11434/api/generate \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemma:2b",
    "prompt": "What is RAG?",
    "stream": false
  }' | jq '.response' | head -c 100

# Expected: Text response about RAG
```

#### Step 2.4: Install & Start ChromaDB

**Option A: Using Docker (Recommended)**
```bash
# Start ChromaDB in Docker
docker run -d \
  -p 8000:8000 \
  --name chroma \
  chromadb/chroma:latest

# Verify it's running
docker ps | grep chroma
# Should show the chroma container running

# Test connection
curl http://localhost:8000/api/v1/heartbeat
# Expected: {"version":"..."}
```

**Option B: Using Python (Alternative)**
```bash
# Install ChromaDB
pip install chromadb

# Start ChromaDB server
chroma run --host localhost --port 8000

# Keep this terminal open!
```

**Option C: Skip ChromaDB (For Basic Testing)**
```bash
# If you don't have Docker/Python installed, you can test without ChromaDB
# But file uploads won't work until ChromaDB is available
# For now, you can test with the sample data included
```

#### Step 2.5: Verify All Services Running

Create a verification script:
```bash
#!/bin/bash
echo "🔍 Checking all services..."

# Check Ollama
echo -n "Ollama: "
curl -s http://localhost:11434/api/tags > /dev/null && echo "✅" || echo "❌"

# Check ChromaDB (if applicable)
echo -n "ChromaDB: "
curl -s http://localhost:8000/api/v1/heartbeat > /dev/null && echo "✅" || echo "❌"

# Check if Node is ready
echo -n "Node.js: "
node --version > /dev/null && echo "✅" || echo "❌"
```

Save as `verify_services.sh` and run:
```bash
chmod +x verify_services.sh
./verify_services.sh
```

---

## Configuration

### Backend Configuration Files

#### .env File (Environment Variables)
**Location**: `backend/.env`

**Complete Reference**:
```bash
# ============================================
# SERVER CONFIGURATION
# ============================================
NODE_ENV=development          # development or production
PORT=3000                     # Server port
LOG_LEVEL=info               # debug, info, warn, error

# ============================================
# OLLAMA CONFIGURATION (Local LLM)
# ============================================
OLLAMA_API_URL=http://localhost:11434
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
OLLAMA_CHAT_MODEL=gemma:2b
OLLAMA_TIMEOUT=30000          # 30 seconds

# ============================================
# CHROMADB CONFIGURATION (Vector Database)
# ============================================
CHROMA_DB_URL=http://localhost:8000
CHROMA_COLLECTION_NAME=rag_docs

# ============================================
# OPENROUTER CONFIGURATION (Optional - Cloud Model)
# ============================================
OPENROUTER_API_KEY=           # Leave empty if not using cloud models
OPENROUTER_MODEL=google/gemma-3-27b-it
OPENROUTER_ENABLED=false

# ============================================
# DATABASE CONFIGURATION
# ============================================
DB_PATH=./chat.db

# ============================================
# RATE LIMITING
# ============================================
RATE_LIMIT_QUERIES_PER_MINUTE=10
RATE_LIMIT_UPLOADS_PER_HOUR=5

# ============================================
# SECURITY
# ============================================
MAX_QUERY_LENGTH=5000
MAX_UPLOAD_SIZE=10485760      # 10MB in bytes
ALLOWED_UPLOAD_TYPES=text/plain,application/pdf
```

#### Data Files

**Location**: `backend/data/`

Files provided:
- `chunks_with_embeddings.json` - Pre-embedded chunks (2 documents)
- `docs.json` - Original documents
- `docs_with_embeddings.json` - Documents with embeddings

**To add your own documents:**
```bash
# Edit docs.json
nano data/docs.json

# Format:
[
  {
    "text": "Your document content here..."
  },
  {
    "text": "Another document..."
  }
]

# Then regenerate embeddings
node scripts/embedDocs.js
```

---

## Service Startup

### Complete Service Startup Procedure

**You need 4 terminals open:**

#### Terminal 1: Ollama Server
```bash
# Terminal 1
ollama serve

# Expected output:
# Listening on 127.0.0.1:11434 (unix)
# Listening on 127.0.0.1:11434 (tcp)
```

#### Terminal 2: ChromaDB (if using Docker)
```bash
# Terminal 2
docker run -d -p 8000:8000 chromadb/chroma:latest

# Verify
docker ps
# Should show chroma container
```

#### Terminal 3: Backend Server
```bash
# Terminal 3
cd RAG_V8/backend
node app.js

# Expected output:
# Server running on http://localhost:3000
# 📡 Connected to database
# ✅ Services initialized
```

#### Terminal 4: Testing/Development
```bash
# Terminal 4 - Ready for testing commands
# This terminal is free for running curl commands, tests, etc.
```

### Startup Checklist Script

```bash
#!/bin/bash
# save as startup_check.sh

echo "🚀 RAG_V8 STARTUP CHECKLIST"
echo "=================================="
echo ""
echo "Step 1: Start Ollama"
echo "  Terminal 1: ollama serve"
echo "  ⏳ Waiting for Ollama..."
sleep 2
curl -s http://localhost:11434/api/tags > /dev/null
if [ $? -eq 0 ]; then
    echo "  ✅ Ollama is running"
else
    echo "  ❌ Ollama not responding. Start with: ollama serve"
    exit 1
fi

echo ""
echo "Step 2: Start ChromaDB"
echo "  Terminal 2: docker run -d -p 8000:8000 chromadb/chroma:latest"
echo "  ⏳ Waiting for ChromaDB..."
sleep 2
curl -s http://localhost:8000/api/v1/heartbeat > /dev/null
if [ $? -eq 0 ]; then
    echo "  ✅ ChromaDB is running"
else
    echo "  ⚠️  ChromaDB not responding (optional for basic testing)"
fi

echo ""
echo "Step 3: Start Backend"
echo "  Terminal 3: cd RAG_V8/backend && node app.js"
echo "  ⏳ Waiting for backend..."
sleep 3
curl -s http://localhost:3000 > /dev/null
if [ $? -eq 0 ]; then
    echo "  ✅ Backend is running"
else
    echo "  ❌ Backend not responding. Check Terminal 3"
    exit 1
fi

echo ""
echo "✅ All services started successfully!"
echo ""
echo "Ready to test:"
echo "  - Health check: curl http://localhost:3000"
echo "  - Query: curl -X POST http://localhost:3000/query ..."
echo "  - Upload: curl -X POST http://localhost:3000/upload ..."
```

---

## Testing & Validation

### Test 1: Health Check
```bash
# Test backend is responding
curl http://localhost:3000

# Expected response:
# {"message":"RAG Server running"}
```

### Test 2: Simple Query
```bash
# Test basic query (uses local model)
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What is RAG?",
    "sessionId": "test-session-1"
  }'

# Expected response (should take 5-30 seconds):
# {
#   "answer": "RAG stands for Retrieval Augmented Generation...",
#   "sources": [...],
#   "time": 5000
# }
```

### Test 3: Streaming Query
```bash
# Test streaming response
curl -N "http://localhost:3000/query/stream?query=Explain%20RAG&sessionId=test-2"

# Expected: Real-time token streaming with SSE format
# data: {"type":"connected"}
# data: {"type":"token","content":"RAG "}
# data: {"type":"token","content":"stands "}
# ...
```

### Test 4: Text File Upload
```bash
# Create test file
echo "This is a test document about machine learning. 
Machine learning is a subset of artificial intelligence.
It enables systems to learn from data." > test_doc.txt

# Upload the file
curl -X POST http://localhost:3000/upload \
  -F "file=@test_doc.txt"

# Expected response:
# {
#   "message": "File processed successfully",
#   "chunks": 1,
#   "timestamp": "2024-04-11T..."
# }

# Clean up
rm test_doc.txt
```

### Test 5: Validation Tests

**Long Query Test** (should be rejected):
```bash
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "'$(printf 'a%.0s' {1..6000})'",
    "sessionId": "test-3"
  }'

# Expected: 400 error - "Query too long"
```

**Empty Query Test** (should be rejected):
```bash
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "",
    "sessionId": "test-4"
  }'

# Expected: 400 error - "Query is required"
```

**Invalid SessionId Test** (should be rejected):
```bash
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "Test query",
    "sessionId": "invalid@#$"
  }'

# Expected: 400 error - "Invalid sessionId format"
```

### Test 6: Rate Limiting

```bash
# Send 15 queries rapid-fire (limit is 10/minute)
for i in {1..15}; do
  curl -X POST http://localhost:3000/query \
    -H "Content-Type: application/json" \
    -d '{"query":"test"}' &
done

wait

# Last 5 should get 429 error - "Too many requests"
```

### Comprehensive Test Script

```bash
#!/bin/bash
# save as run_tests.sh

echo "🧪 RUNNING COMPREHENSIVE TESTS"
echo "=============================="
echo ""

# Test 1: Health
echo "Test 1: Health Check"
RESPONSE=$(curl -s http://localhost:3000)
if echo "$RESPONSE" | grep -q "RAG Server running"; then
    echo "  ✅ PASS"
else
    echo "  ❌ FAIL"
    echo "  Response: $RESPONSE"
    exit 1
fi

# Test 2: Simple Query
echo ""
echo "Test 2: Simple Query"
RESPONSE=$(curl -s -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{"query":"What is RAG?","sessionId":"test-1"}')
if echo "$RESPONSE" | grep -q "answer"; then
    echo "  ✅ PASS"
else
    echo "  ❌ FAIL"
    echo "  Response: $RESPONSE"
fi

# Test 3: Empty Query Validation
echo ""
echo "Test 3: Empty Query Validation"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{"query":"","sessionId":"test-2"}')
if [ "$HTTP_CODE" = "400" ]; then
    echo "  ✅ PASS"
else
    echo "  ❌ FAIL (expected 400, got $HTTP_CODE)"
fi

# Test 4: Long Query Validation
echo ""
echo "Test 4: Long Query Validation"
LONG_QUERY=$(printf 'a%.0s' {1..6000})
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d "{\"query\":\"$LONG_QUERY\",\"sessionId\":\"test-3\"}")
if [ "$HTTP_CODE" = "400" ]; then
    echo "  ✅ PASS"
else
    echo "  ❌ FAIL (expected 400, got $HTTP_CODE)"
fi

# Test 5: File Upload
echo ""
echo "Test 5: File Upload"
echo "Test document for ML" > temp_test.txt
RESPONSE=$(curl -s -X POST http://localhost:3000/upload \
  -F "file=@temp_test.txt")
rm temp_test.txt
if echo "$RESPONSE" | grep -q "success"; then
    echo "  ✅ PASS"
else
    echo "  ❌ FAIL"
    echo "  Response: $RESPONSE"
fi

echo ""
echo "=============================="
echo "🎉 All tests completed!"
```

Run the test:
```bash
chmod +x run_tests.sh
./run_tests.sh
```

---

## Troubleshooting

### Issue 1: "Cannot find module 'dotenv'"

**Cause**: Missing npm package  
**Solution**:
```bash
cd RAG_V8/backend
npm install dotenv
npm install
```

---

### Issue 2: "ECONNREFUSED 127.0.0.1:11434"

**Cause**: Ollama not running  
**Solution**:
```bash
# Terminal 1: Start Ollama
ollama serve

# Wait 5-10 seconds for it to start
# Then test again
```

---

### Issue 3: "ChromaDB is not available"

**Cause**: ChromaDB not running (optional service)  
**Solution**:

Option A: Start ChromaDB with Docker
```bash
docker run -d -p 8000:8000 chromadb/chroma:latest
```

Option B: Skip ChromaDB for basic testing
- File uploads will fail
- But basic queries will still work with existing embeddings

---

### Issue 4: "Port 3000 already in use"

**Cause**: Another process using port 3000  
**Solution**:
```bash
# Find process using port 3000
lsof -i :3000
# or
netstat -tulpn | grep 3000

# Kill the process
kill -9 <PID>

# Or use different port
PORT=3001 node app.js
```

---

### Issue 5: "Out of memory" or "Slow responses"

**Cause**: Insufficient RAM or model issues  
**Solution**:
```bash
# Use smaller model
# In .env or terminal:
OLLAMA_CHAT_MODEL=gemma:2b  # Instead of gemma:7b

# Or pull smaller model
ollama pull phi  # Smaller alternative model

# Increase swap space (if necessary)
# Linux example:
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

---

### Issue 6: Database errors

**Cause**: Corrupted or locked database  
**Solution**:
```bash
# Backup current database
cp backend/chat.db backend/chat.db.backup

# Delete old database
rm backend/chat.db

# Restart server (creates fresh database)
cd backend
node app.js

# Server will recreate database on startup
```

---

### Debug Mode

**Enable detailed logging:**
```bash
# In backend directory
DEBUG=* node app.js

# Or set in .env
LOG_LEVEL=debug

# Then restart server
```

---

### Getting Help

If you encounter issues:

1. **Check logs first**:
   ```bash
   # View last 50 lines of error log
   tail -50 backend/server.log
   ```

2. **Check service status**:
   ```bash
   # All services running?
   curl http://localhost:3000
   curl http://localhost:11434/api/tags
   curl http://localhost:8000/api/v1/heartbeat
   ```

3. **Check configuration**:
   ```bash
   # Review .env file
   cat backend/.env
   
   # Verify files exist
   ls -la backend/data/
   ls -la backend/uploads/
   ```

---

## Production Deployment

### Environment Setup

**For Production**:
```bash
# Update .env
NODE_ENV=production
OPENROUTER_API_KEY=your_actual_key  # If using cloud models
LOG_LEVEL=warn  # Only warnings and errors
```

### Use Process Manager

#### Option A: PM2 (Recommended)

```bash
# Install PM2 globally
npm install -g pm2

# Create PM2 ecosystem file
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'rag-backend',
    script: './app.js',
    cwd: './backend',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    instances: 2,
    exec_mode: 'cluster',
    error_file: './logs/error.log',
    out_file: './logs/out.log',
    max_memory_restart: '1G',
    autorestart: true,
    watch: false,
    max_restarts: 10,
    min_uptime: '10s'
  }]
};
EOF

# Start with PM2
pm2 start ecosystem.config.js

# Check status
pm2 status

# Save PM2 process
pm2 save

# Restart on reboot
pm2 startup
```

#### Option B: systemd Service

```bash
# Create service file
sudo tee /etc/systemd/system/rag-backend.service > /dev/null << 'EOF'
[Unit]
Description=RAG_V8 Backend Service
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/RAG_V8/backend
ExecStart=/usr/bin/node app.js
Restart=always
RestartSec=10
Environment="NODE_ENV=production"
Environment="PORT=3000"

[Install]
WantedBy=multi-user.target
EOF

# Enable and start
sudo systemctl daemon-reload
sudo systemctl enable rag-backend
sudo systemctl start rag-backend

# Check status
sudo systemctl status rag-backend

# View logs
sudo journalctl -u rag-backend -f
```

### Reverse Proxy (Nginx)

```nginx
# /etc/nginx/sites-available/rag-v8
upstream rag_backend {
    server localhost:3000;
}

server {
    listen 80;
    server_name your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL Certificates (use Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;

    # Logging
    access_log /var/log/nginx/rag-access.log;
    error_log /var/log/nginx/rag-error.log;

    # Proxy configuration
    location / {
        proxy_pass http://rag_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/rag-v8 /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### SSL Certificate (Let's Encrypt)

```bash
# Install certbot
sudo apt-get install certbot python3-certbot-nginx

# Get certificate
sudo certbot certonly --standalone -d your-domain.com

# Auto-renewal
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer
```

---

## Monitoring & Maintenance

### Daily Monitoring

```bash
#!/bin/bash
# save as monitor.sh

echo "📊 RAG_V8 MONITORING DASHBOARD"
echo "=============================="
echo ""

# Server status
echo "Server Status:"
if curl -s http://localhost:3000 > /dev/null; then
    echo "  ✅ Backend: Running"
else
    echo "  ❌ Backend: Down"
fi

if curl -s http://localhost:11434/api/tags > /dev/null; then
    echo "  ✅ Ollama: Running"
else
    echo "  ❌ Ollama: Down"
fi

if curl -s http://localhost:8000/api/v1/heartbeat > /dev/null; then
    echo "  ✅ ChromaDB: Running"
else
    echo "  ⚠️  ChromaDB: Not running (optional)"
fi

# Disk usage
echo ""
echo "Disk Usage:"
df -h / | tail -1 | awk '{print "  Root: " $5 " used"}'
du -sh backend/data/ | awk '{print "  Data: " $1}'

# Database status
echo ""
echo "Database:"
if [ -f "backend/chat.db" ]; then
    SIZE=$(ls -lh backend/chat.db | awk '{print $5}')
    MSGS=$(sqlite3 backend/chat.db "SELECT COUNT(*) FROM messages;" 2>/dev/null)
    echo "  Database size: $SIZE"
    echo "  Messages stored: $MSGS"
else
    echo "  ❌ Database not found"
fi

# Log status
echo ""
echo "Recent Errors:"
if [ -f "backend/server.log" ]; then
    grep -i "error" backend/server.log | tail -5 | awk '{print "  " $0}'
else
    echo "  No errors logged"
fi

echo ""
echo "=============================="
```

### Regular Backups

```bash
#!/bin/bash
# save as backup.sh

BACKUP_DIR=~/rag-backups
mkdir -p $BACKUP_DIR

# Backup database
cp backend/chat.db $BACKUP_DIR/chat_$(date +%Y%m%d_%H%M%S).db

# Backup embeddings
cp backend/data/chunks_with_embeddings.json $BACKUP_DIR/embeddings_$(date +%Y%m%d).json

# Keep only last 7 backups
find $BACKUP_DIR -name "*.db" -mtime +7 -delete
find $BACKUP_DIR -name "*.json" -mtime +7 -delete

echo "✅ Backup completed to $BACKUP_DIR"
```

### Performance Tuning

```bash
# Increase file descriptors
ulimit -n 65536

# Optimize Node.js
NODE_OPTIONS="--max-old-space-size=4096" node app.js

# Enable clustering (in app.js or with PM2)
# Spreads load across multiple cores
```

---

## Success Verification

### ✅ Complete Success Checklist

- [ ] Node.js 18+ installed
- [ ] npm 9+ installed
- [ ] All dependencies installed (`npm install`)
- [ ] .env file created with correct configuration
- [ ] Ollama running and accessible
- [ ] Required models installed (nomic-embed-text, gemma:2b)
- [ ] ChromaDB running (Docker or Python)
- [ ] Backend server started successfully
- [ ] Health endpoint returns 200 OK
- [ ] Simple query works and returns answer
- [ ] Streaming query works with SSE format
- [ ] File upload works
- [ ] Validation tests pass
- [ ] Rate limiting works (429 error after limit)
- [ ] Database persists chat history
- [ ] Error handling works correctly
- [ ] Logs show no critical errors
- [ ] Response time < 10 seconds for queries
- [ ] All 3 external services accessible

### Final Verification Command

```bash
#!/bin/bash
# Complete verification script

echo "🔍 FINAL VERIFICATION"
echo "===================="
echo ""

PASSED=0
TOTAL=0

# Test 1: Backend
TOTAL=$((TOTAL+1))
if curl -s http://localhost:3000 | grep -q "RAG Server"; then
    echo "✅ Backend running"
    PASSED=$((PASSED+1))
else
    echo "❌ Backend not responding"
fi

# Test 2: Ollama
TOTAL=$((TOTAL+1))
if curl -s http://localhost:11434/api/tags | grep -q "models"; then
    echo "✅ Ollama running"
    PASSED=$((PASSED+1))
else
    echo "❌ Ollama not responding"
fi

# Test 3: ChromaDB
TOTAL=$((TOTAL+1))
if curl -s http://localhost:8000/api/v1/heartbeat > /dev/null; then
    echo "✅ ChromaDB running"
    PASSED=$((PASSED+1))
else
    echo "⚠️  ChromaDB not running (optional)"
fi

# Test 4: Query
TOTAL=$((TOTAL+1))
if curl -s -X POST http://localhost:3000/query \
    -H "Content-Type: application/json" \
    -d '{"query":"test","sessionId":"verify"}' | grep -q "answer"; then
    echo "✅ Queries working"
    PASSED=$((PASSED+1))
else
    echo "❌ Queries not working"
fi

# Test 5: Validation
TOTAL=$((TOTAL+1))
if [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST http://localhost:3000/query \
    -H "Content-Type: application/json" \
    -d '{"query":"","sessionId":"test"}')" = "400" ]; then
    echo "✅ Validation working"
    PASSED=$((PASSED+1))
else
    echo "❌ Validation not working"
fi

echo ""
echo "===================="
echo "Score: $PASSED/$TOTAL"
if [ $PASSED -eq $TOTAL ]; then
    echo "🎉 PRODUCTION READY!"
else
    echo "⚠️  Some checks failed. See above."
fi
```

---

## Quick Reference Card

### Essential Commands

```bash
# Start all services
Terminal 1: ollama serve
Terminal 2: docker run -d -p 8000:8000 chromadb/chroma:latest
Terminal 3: cd RAG_V8/backend && node app.js

# Test endpoints
curl http://localhost:3000
curl -X POST http://localhost:3000/query -H "Content-Type: application/json" -d '{"query":"test"}'
curl -N "http://localhost:3000/query/stream?query=test"

# Manage processes
pm2 start app.js
pm2 stop all
pm2 logs
pm2 status

# Check services
curl http://localhost:3000        # Backend
curl http://localhost:11434/api/tags  # Ollama
curl http://localhost:8000/api/v1/heartbeat  # ChromaDB

# Database
sqlite3 backend/chat.db ".tables"
sqlite3 backend/chat.db "SELECT COUNT(*) FROM messages;"

# Logs
tail -f backend/server.log
tail -50 backend/server.log | grep -i error
```

---

## Support & Next Steps

### After Production Ready:

1. **Monitor Performance**:
   - Watch response times
   - Monitor CPU/Memory usage
   - Track error rates

2. **Collect Feedback**:
   - User experience
   - Query accuracy
   - System stability

3. **Plan Phase 2**:
   - Advanced features
   - System optimization
   - Scaling improvements

### Documentation Links

- **Setup Guide**: See SETUP.md
- **API Reference**: See README.md
- **Fix History**: See CHANGELOG.md
- **Troubleshooting**: See this file, TROUBLESHOOTING section

---

## Summary

**You have successfully:**
✅ Installed all dependencies  
✅ Configured all services  
✅ Started backend server  
✅ Tested all endpoints  
✅ Validated input handling  
✅ Deployed to production  

**Your RAG_V8 system is now production-ready!**

---

**Status**: ✅ PRODUCTION READY  
**Version**: 8.0.0  
**Date**: April 11, 2026

---

## Next Phase

Once everything is working perfectly, we'll refactor this into a **Phase-Based Structure**:
- Phase 0: Initialization & Setup
- Phase 1: Basic RAG
- Phase 2: Advanced Retrieval
- Phase 3: Generation & Response
- Phase 4: Persistence & History
- Phase 5: Monitoring & Optimization

Each phase will be documented separately with its own architecture, features, and scaling considerations.

**Ready to proceed to Phase 2? Let me know!**
