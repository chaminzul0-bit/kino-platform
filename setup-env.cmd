@echo off
REM Uzmer: .env.local failyg Supabase-iin tulkhuuruudtei uusgene. VS Code terminal deer:  .\setup-env.cmd
cd /d "%~dp0"
if exist .env.local (echo .env.local already exists - skipped. & goto :eof)
(
echo NEXT_PUBLIC_SUPABASE_URL=https://klpflofmdutlfcueclii.supabase.co
echo NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtscGZsb2ZtZHV0bGZjdWVjbGlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ1MTE2NjYsImV4cCI6MjExMDA4NzY2Nn0.ZockTuASRqGks8tbXv9ugG7Ts5OHf5p-RAX44ELDcHI
echo # NUUTS: Supabase - Project Settings - API Keys - service_role key-g end tavina
echo SUPABASE_SERVICE_ROLE_KEY=
echo SITE_URL=http://localhost:3000
echo QPAY_BASE_URL=https://merchant-sandbox.qpay.mn/v2
echo QPAY_USERNAME=
echo QPAY_PASSWORD=
echo QPAY_INVOICE_CODE=
echo CF_ACCOUNT_ID=
echo CF_STREAM_TOKEN=
echo CF_STREAM_DOMAIN=
) > .env.local
echo .env.local uuslee!
