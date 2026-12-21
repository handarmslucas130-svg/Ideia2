@echo off
rem Inicia o jogo em http://localhost:3000
cd /d "%~dp0"
node tools\servidor.mjs 3000
