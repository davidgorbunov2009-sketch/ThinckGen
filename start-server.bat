@echo off
chcp 65001 >nul
echo ================================================
echo   Мой Калининград завтра — локальный сервер
echo ================================================
echo.
echo Запуск сервера на http://localhost:3000
echo Для остановки нажми Ctrl+C
echo.

cd /d "%~dp0"
node server.js

pause