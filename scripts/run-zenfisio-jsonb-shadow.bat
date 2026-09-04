@echo off
set "REPO=C:\Users\rafal\Documents\PROJETOS PROGRAMACAO\FISIOFLOW\fisioflow-51658291"
set "SECRETS_FILE=%REPO%\scripts\.env.sync"
set "CDP_PORT=9223"
set "ZENFISIO_JSONB_SYNC=1"
if not exist "%SECRETS_FILE%" exit /b 2
cd /d "%REPO%"
node --env-file="%SECRETS_FILE%" scripts/sync-zenfisio-daily.mjs
exit /b %errorlevel%
