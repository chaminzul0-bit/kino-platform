@echo off
REM Uzmer: Git baihgui bol suulgaad, kodoo GitHub-d oruulna. Davhar darj ajilluulna.
cd /d "%~dp0"
set "PATH=%PATH%;C:\Program Files\Git\cmd"
where git >nul 2>&1
if errorlevel 1 (
  echo [1/3] Git suulgaj baina...
  winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
)
where git >nul 2>&1
if errorlevel 1 (
  echo Git suulgaj chadsangui. https://git-scm.com/download/win -ees suulgaad dahin ajilluulna uu.
  pause
  goto :eof
)
echo [2/3] Kodoo commit hiij baina...
git config --global user.name >nul 2>&1 || git config --global user.name "chaminzul0-bit"
git config --global user.email >nul 2>&1 || git config --global user.email "chaminzul0@gmail.com"
if not exist .git git init -b main
git add .
git commit -m "Uzmer: anhny huvilbar (Next.js + Supabase + Python)"
git branch -M main
git remote get-url origin >nul 2>&1 || git remote add origin https://github.com/chaminzul0-bit/kino-platform.git
echo [3/3] GitHub ruu ilgeej baina (GitHub-eer nevtrekh tsonh garch magadgui)...
git push -u origin main
echo.
if errorlevel 1 (echo ALDAA: push amjiltgui. Deerkh medeelliig Claude-d helne uu.) else (echo AMJILTTAI! Kod GitHub-d orloo.)
echo > .push-done
pause
