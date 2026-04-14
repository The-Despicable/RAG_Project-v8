# test-query.ps1 - Minimal Query Test
# Purpose: Test OpenRouter LLM query against the backend
# Should: Send a question, get streaming response from OpenRouter

$BackendURL = "http://localhost:3000"
$TestQuery = "What is the purpose of a RAG system?"

Write-Host "🧪 Starting Query Test..." -ForegroundColor Cyan
Write-Host "Backend: $BackendURL" -ForegroundColor Gray
Write-Host "Query: $TestQuery" -ForegroundColor Gray
Write-Host ""

# Step 1: Check backend health
Write-Host "1️⃣  Checking backend health..." -ForegroundColor Yellow
try {
  $health = Invoke-WebRequest -Uri "$BackendURL/health" -TimeoutSec 5 -ErrorAction Stop
  Write-Host "✅ Backend is healthy (Status: $($health.StatusCode))" -ForegroundColor Green
} catch {
  Write-Host "❌ Backend health check failed: $_" -ForegroundColor Red
  exit 1
}

# Step 2: Send query (streaming)
Write-Host ""
Write-Host "2️⃣  Sending query to /query endpoint..." -ForegroundColor Yellow

$QueryBody = @{
  query = $TestQuery
  mode = "hybrid"
} | ConvertTo-Json

try {
  $response = Invoke-WebRequest -Uri "$BackendURL/query" `
    -Method POST `
    -Body $QueryBody `
    -ContentType "application/json" `
    -TimeoutSec 30 `
    -ErrorAction Stop

  Write-Host "✅ Query received response (Status: $($response.StatusCode))" -ForegroundColor Green
  Write-Host ""
  Write-Host "📄 Response:" -ForegroundColor Yellow
  Write-Host $response.Content -ForegroundColor White

} catch {
  Write-Host "❌ Query test failed: $_" -ForegroundColor Red
  if ($_.Exception.Response) {
    Write-Host "Response: $($_.Exception.Response.Content.ReadAsStringAsync().Result)" -ForegroundColor Red
  }
  exit 1
}

Write-Host ""
Write-Host "✅ Query Test PASSED" -ForegroundColor Green
