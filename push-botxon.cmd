@echo off
REM Botxon QPay holboltyg GitHub ruu ilgeene. Davhar darj ajilluulna.
cd /d "%~dp0"
set "PATH=%PATH%;C:\Program Files\Git\cmd"

REM Nuuts file commit-d orohgui baigaag shalgana
git check-ignore -q .env.local || (echo ALDAA: .env.local .gitignore-d alga! Push hiisengui. & pause & goto :eof)

git add src/lib/qpay.ts src/lib/payments.ts src/app/api/qpay src/app/pricing/page.tsx .env.example setup-botxon.ps1 push-botxon.cmd
git commit -m "QPay: Botxon gateway ruu shiljuulev (webhook + polling)"
git push origin main
echo.
if errorlevel 1 (echo ALDAA: push amjiltgui. Deerkh medeelliig Claude-d helne uu.) else (echo AMJILTTAI! Vercel avtomataar deploy hiine.)
pause
