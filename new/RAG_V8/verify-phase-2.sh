#!/bin/bash
# PHASE 2 VERIFICATION SCRIPT
# Run this after user completes all 3 actions
# Usage: bash verify-phase-2.sh

set -e

echo ""
echo "╔═══════════════════════════════════════════════════════════╗"
echo "║         PHASE 2 VERIFICATION - CONNECTIVITY CHECK         ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo ""

PASSED=0
FAILED=0

# ─────────────────────────────────────────────────────────────────
# CHECK 1: .env has valid OpenRouter key
# ─────────────────────────────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "CHECK 1: OpenRouter API Key Configured"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ ! -f "backend/.env" ]; then
    echo "❌ FAIL: backend/.env not found"
    FAILED=$((FAILED + 1))
else
    OPENROUTER_KEY=$(grep OPENROUTER_API_KEY backend/.env | cut -d= -f2 | xargs)
    
    if [[ "$OPENROUTER_KEY" == "sk_or_REPLACE_WITH_YOUR_KEY_HERE" ]]; then
        echo "❌ FAIL: Placeholder key not replaced"
        echo "   Please update: OPENROUTER_API_KEY=sk_or_xxxxx"
        FAILED=$((FAILED + 1))
    elif [[ "$OPENROUTER_KEY" == sk_or_* ]]; then
        echo "✅ PASS: Valid OpenRouter key format detected"
        echo "   Key: ${OPENROUTER_KEY:0:20}... (truncated for security)"
        PASSED=$((PASSED + 1))
    else
        echo "❌ FAIL: Invalid key format (should start with 'sk_or_')"
        FAILED=$((FAILED + 1))
    fi
fi

echo ""

# ─────────────────────────────────────────────────────────────────
# CHECK 2: ChromaDB running and accessible
# ─────────────────────────────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "CHECK 2: ChromaDB Accessibility"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if curl -s http://localhost:8000/api/v1/heartbeat > /dev/null 2>&1; then
    CHROMA_VERSION=$(curl -s http://localhost:8000/api/v1/heartbeat | grep -o '"version":"[^"]*"' | cut -d'"' -f4)
    echo "✅ PASS: ChromaDB is running"
    echo "   URL: http://localhost:8000"
    echo "   Version: $CHROMA_VERSION"
    PASSED=$((PASSED + 1))
else
    echo "❌ FAIL: ChromaDB not accessible at http://localhost:8000"
    echo "   Solution: Run this command:"
    echo "   docker run -d -p 8000:8000 --name chroma chromadb/chroma:latest"
    FAILED=$((FAILED + 1))
fi

echo ""

# ─────────────────────────────────────────────────────────────────
# CHECK 3: OpenRouter API is reachable
# ─────────────────────────────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "CHECK 3: OpenRouter API Connectivity"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ -z "$OPENROUTER_KEY" ] || [[ "$OPENROUTER_KEY" != sk_or_* ]]; then
    echo "⚠️  SKIP: No valid OpenRouter key to test"
else
    if curl -s -H "Authorization: Bearer $OPENROUTER_KEY" \
        "https://openrouter.ai/api/v1/auth/key" | grep -q "plan"; then
        echo "✅ PASS: OpenRouter API key is valid"
        echo "   Endpoint: https://openrouter.ai/api/v1"
        PASSED=$((PASSED + 1))
    else
        echo "❌ FAIL: OpenRouter API key invalid or unreachable"
        echo "   Solution:"
        echo "   1. Check key at: openrouter.ai/keys"
        echo "   2. Verify format starts with: sk_or_"
        echo "   3. Update backend/.env with correct key"
        FAILED=$((FAILED + 1))
    fi
fi

echo ""

# ─────────────────────────────────────────────────────────────────
# CHECK 4: Backend can start
# ─────────────────────────────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "CHECK 4: Backend Startup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

cd backend

# Check dependencies
if [ ! -d "node_modules" ]; then
    echo "⚠️  Installing npm dependencies..."
    npm install > /dev/null 2>&1
fi

# Try to start backend briefly
if timeout 5 node server.js > /tmp/backend-test.log 2>&1 &
    sleep 2
    curl -s http://localhost:3000 > /dev/null 2>&1; then
    kill %1 2>/dev/null || true
    echo "✅ PASS: Backend starts successfully"
    echo "   Port: 3000"
    echo "   Ready for Phase 3"
    PASSED=$((PASSED + 1))
else
    echo "❌ FAIL: Backend failed to start"
    echo "   Error log:"
    tail -20 /tmp/backend-test.log | sed 's/^/   /'
    FAILED=$((FAILED + 1))
fi

cd ..
echo ""

# ─────────────────────────────────────────────────────────────────
# SUMMARY
# ─────────────────────────────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "VERIFICATION SUMMARY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  ✅ Passed: $PASSED"
echo "  ❌ Failed: $FAILED"
echo ""

if [ $FAILED -eq 0 ]; then
    echo "╔═══════════════════════════════════════════════════════════╗"
    echo "║                  ✅ PHASE 2 COMPLETE                     ║"
    echo "║                                                           ║"
    echo "║  All systems operational:                                ║"
    echo "║  • OpenRouter API configured                             ║"
    echo "║  • ChromaDB running                                      ║"
    echo "║  • Backend ready                                         ║"
    echo "║                                                           ║"
    echo "║  → Ready for Phase 3: TESTING                            ║"
    echo "╚═══════════════════════════════════════════════════════════╝"
    echo ""
    exit 0
else
    echo "╔═══════════════════════════════════════════════════════════╗"
    echo "║              ⚠️  PHASE 2 NEEDS FIXES                     ║"
    echo "║                                                           ║"
    echo "║  Review failures above and:                              ║"
    echo "║  1. Fix the issue                                        ║"
    echo "║  2. Run this script again                                ║"
    echo "║  3. Repeat until all checks pass                         ║"
    echo "╚═══════════════════════════════════════════════════════════╝"
    echo ""
    exit 1
fi
