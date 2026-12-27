@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo 请先安装 Node.js 20 或更新版本。 & pause & exit /b 1)
where gh >nul 2>nul || (echo 请先安装 GitHub CLI。 & pause & exit /b 1)
gh auth status --hostname github.com >nul 2>nul || gh auth login --hostname github.com --web
if errorlevel 1 exit /b 1
start "" "https://benzoic-acid.github.io/roco-pet-aliases/"
node scripts/maintain.mjs
if errorlevel 1 pause
