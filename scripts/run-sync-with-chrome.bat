@echo off
REM ============================================
REM Wrapper para sincronização ZenFisio -> MoocaFisio
REM Inicia Chrome CDP se necessário, depois roda sync
REM ============================================

set REPO=C:\Users\rafal\Documents\PROJETOS PROGRAMACAO\FISIOFLOW\fisioflow-51658291
set CHROME_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe
set CDP_PORT=9223
set USER_DATA_DIR=C:\Users\rafal\AppData\Local\Google\Chrome\User Data
set DATABASE_URL=postgresql://neondb_owner:npg_4dNCP5AzamGk@ep-wandering-bonus-acj4zwvo.sa-east-1.aws.neon.tech/neondb?sslmode=require
set IMPORT_USER_EMAIL=rafael.minatto@yahoo.com.br

echo [%date% %time%] Verificando Chrome CDP na porta %CDP_PORT%...

REM Verifica se a porta CDP está respondendo
curl -s http://localhost:%CDP_PORT%/json/version >nul 2>&1
if %errorlevel% equ 0 (
    echo [%date% %time%] Chrome CDP ja esta ativo na porta %CDP_PORT%
) else (
    echo [%date% %time%] Chrome CDP nao encontrado. Iniciando Chrome...
    start "" "%CHROME_PATH%" --remote-debugging-port=%CDP_PORT% --user-data-dir="%USER_DATA_DIR%" "https://app.zenfisio.com/calendar"
    echo [%date% %time%] Aguardando Chrome iniciar (15s)...
    timeout /t 15 >nul
    curl -s http://localhost:%CDP_PORT%/json/version >nul 2>&1
    if %errorlevel% equ 0 (
        echo [%date% %time%] Chrome CDP iniciado com sucesso!
    ) else (
        echo [%date% %time%] AVISO: Chrome nao iniciou na porta %CDP_PORT% - tentando mesmo assim
    )
)

echo [%date% %time%] Iniciando sincronizacao ZenFisio - MoocaFisio...
cd /d "%REPO%"
node scripts/sync-zenfisio-daily.mjs

set EXIT_CODE=%errorlevel%
echo [%date% %time%] Sincronizacao finalizada com codigo: %EXIT_CODE%
exit /b %EXIT_CODE%