@echo off
set REPO=C:\Users\rafal\Documents\PROJETOS PROGRAMACAO\FISIOFLOW\fisioflow-51658291
set DATABASE_URL=postgresql://app_rls:***@ep-jolly-star-acawhmy1-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
set IMPORT_USER_EMAIL=rafael.minatto@yahoo.com.br
set CDP_PORT=9223
cd /d "%REPO%"
node scripts/sync-zenfisio-daily.mjs