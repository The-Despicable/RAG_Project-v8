@echo off
setlocal
cd /d "%~dp0backend"
if not exist ".env" (
  if exist "..\.env" copy /Y "..\.env" ".env" >nul
)
if not exist ".env" (
  if exist "..\.env.example" copy /Y "..\.env.example" ".env" >nul
)
node server.js
