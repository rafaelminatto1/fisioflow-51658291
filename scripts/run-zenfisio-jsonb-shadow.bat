@echo off
REM ============================================
REM Cron candidata (JSONB) ZenFisio -> MoocaFisio.
REM Janela: semana anterior + semana atual + 5 semanas a frente.
REM Inicia Chrome CDP se necessario, depois roda sync.
REM ============================================

set "REPO=C:\Users\rafal\Documents\PROJETOS PROGRAMACAO\FISIOFLOW\fisioflow-51658291"
set "CHROME_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe"
set "CDP_PORT=9223"
set "USER_DATA_DIR=C:\Users\rafal\AppData\Local\Google\Chrome\User Data ZenFisio Sync"
set "SECRETS_FILE=%REPO%\scripts\.env.sync"

if not exist "%SECRETS_FILE%" goto :no_secrets
goto :have_secrets
:no_secrets
echo [%date% %time%] ERRO: arquivo de segredos nao encontrado: %SECRETS_FILE%
echo Crie com DATABASE_URL=... e IMPORT_USER_EMAIL=...
exit /b 2
:have_secrets

echo [%date% %time%] Verificando Chrome CDP na porta %CDP_PORT%...

curl -s http://localhost:%CDP_PORT%/json/version >nul 2>&1
if %errorlevel% equ 0 goto :chrome_ok
echo [%date% %time%] Chrome CDP nao encontrado. Iniciando Chrome...
start "" "%CHROME_PATH%" --remote-debugging-port=%CDP_PORT% --user-data-dir="%USER_DATA_DIR%" "https://app.zenfisio.com/calendar"
echo [%date% %time%] Aguardando Chrome iniciar (15s)...
timeout /t 15 >nul
curl -s http://localhost:%CDP_PORT%/json/version >nul 2>&1
if %errorlevel% equ 0 goto :chrome_ok
echo [%date% %time%] AVISO: Chrome nao iniciou na porta %CDP_PORT% - tentando mesmo assim
:chrome_ok
echo [%date% %time%] Chrome CDP ativo na porta %CDP_PORT%

echo [%date% %time%] Iniciando sincronizacao ZenFisio - MoocaFisio (modo JSONB)...
cd /d "%REPO%"
set "ZENFISIO_JSONB_SYNC=1"
set "FORCE_UPDATE=1"
node --env-file="%SECRETS_FILE%" scripts/sync-zenfisio-daily.mjs

set "EXIT_CODE=%errorlevel%"
echo [%date% %time%] Sincronizacao JSONB finalizada com codigo: %EXIT_CODE%

REM Notificacao desktop (toast)
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command ^
  "[void][System.Reflection.Assembly]::LoadWithPartialName('System.Windows.Forms');" ^
  "$n = New-Object System.Windows.Forms.NotifyIcon; $n.Icon = [System.Drawing.SystemIcons]::Information; $n.Visible = $true; $n.ShowBalloonTip(10000, 'ZenFisio Sync (JSONB)', 'Codigo %EXIT_CODE% - ' + (if(%EXIT_CODE% -eq 0){'OK'} else {'FALHA - veja log'}), [System.Windows.Forms.ToolTipIcon]::Info);" 2>nul

exit /b %EXIT_CODE%