#!/bin/bash
echo "Starting Phase 3 Smoke Tests..."
echo "--------------------------------"

# TEST 1: Health
echo -n "Test 1: Health Endpoint... "
if curl -s http://localhost:3000 | grep -q "RAG server"; then echo "✅ PASS"; else echo "❌ FAIL"; fi

# TEST 2: Query (Basic)
echo -n "Test 2: Query Endpoint... "
RESP=$(curl -s -X POST http://localhost:3000/query -H "Content-Type: application/json" -d '{"query":"Hi","sessionId":"test1"}')
if echo "$RESP" | grep -q "answer"; then echo "✅ PASS"; else echo "❌ FAIL ($RESP)"; fi

# TEST 3: Streaming
echo -n "Test 3: Streaming Endpoint... "
if curl -s -N "http://localhost:3000/query/stream?query=test&sessionId=test2" | grep -q "data"; then echo "✅ PASS"; else echo "❌ FAIL"; fi

# TEST 4: Upload
echo -n "Test 4: Upload Endpoint... "
echo "Test content" > test_doc.txt
RESP=$(curl -s -X POST http://localhost:3000/upload -F "file=@test_doc.txt")
rm test_doc.txt
if echo "$RESP" | grep -q "success"; then echo "✅ PASS"; else echo "❌ FAIL ($RESP)"; fi

# TEST 5: Validation (Empty)
echo -n "Test 5: Input Validation... "
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/query -H "Content-Type: application/json" -d '{"query":"","sessionId":"test3"}')
if [ "$CODE" = "400" ]; then echo "✅ PASS"; else echo "❌ FAIL (Code: $CODE)"; fi

# TEST 6: ChromaDB Check
echo -n "Test 6: ChromaDB v2 Heartbeat... "
if curl -s http://localhost:8000/api/v2/heartbeat | grep -q "version"; then echo "✅ PASS"; else echo "❌ FAIL"; fi

# TEST 7: Rate Limiting
echo -n "Test 7: Rate Limiting... "
HIT=0
for i in {1..15}; do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/query -H "Content-Type: application/json" -d '{"query":"test"}')
  if [ "$CODE" = "429" ]; then HIT=1; break; fi
done
if [ "$HIT" = "1" ]; then echo "✅ PASS"; else echo "⚠️ INFO (Rate limit not hit)"; fi

echo "--------------------------------"
echo "Smoke Tests Completed."
