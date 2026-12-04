@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ==============================================
echo   BitaRec - Bitacora de Pesca
echo ==============================================
echo.

echo [1/4] Preparant configuracio local...
if not exist ".env" (
    if exist ".env.example" (
        copy /y ".env.example" ".env" >nul
        echo Fitxer .env creat automaticament des de .env.example.
    ) else (
        echo ERROR: No s'ha trobat .env ni .env.example.
        pause
        exit /b 1
    )
) else (
    echo Configuracio .env trobada.
)

set "APP_PORT=2222"
for /f "usebackq tokens=1,* delims==" %%a in (".env") do (
    if /i "%%a"=="APP_PORT" (
        set "APP_PORT=%%b"
        set "APP_PORT=!APP_PORT:"=!"
        set "APP_PORT=!APP_PORT: =!"
    )
)
if "!APP_PORT!"=="80" (
    set "APP_URL=http://localhost"
) else (
    set "APP_URL=http://localhost:!APP_PORT!"
)
echo.

echo [2/4] Comprovant actualitzacions...
set "CURRENT_BRANCH="
for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "CURRENT_BRANCH=%%b"
if /i "!CURRENT_BRANCH!"=="main" (
    git pull --ff-only origin main || echo ^(Avis: no s'ha pogut actualitzar des de GitHub; continuant amb la versio local.^)
) else if not "!CURRENT_BRANCH!"=="" (
    echo ^(Mode desenvolupament: branca actual "!CURRENT_BRANCH!". No es canvia a main.^)
)
echo.

echo [3/4] Arrencant els contenidors amb Docker...
docker compose up -d --build --remove-orphans
if errorlevel 1 (
    echo.
    echo ERROR: No s'ha pogut arrencar Docker. Assegura't que Docker Desktop estigui obert.
    echo Si algun port esta ocupat, canvia APP_PORT / PMA_PORT / DB_PORT dins del fitxer .env.
    pause
    exit /b 1
)

echo.
echo [4/4] Esperant que BitaRec respongui a !APP_URL! ...
set "READY=0"
for /l %%i in (1,1,20) do (
    curl.exe -fsS --max-time 2 "http://127.0.0.1:!APP_PORT!/" >nul 2>&1
    if !errorlevel! equ 0 (
        set "READY=1"
        goto :server_ready
    )
    timeout /t 1 /nobreak >nul
)

:server_ready
if "!READY!"=="1" (
    echo Servidor preparat! Obrint el navegador...
    start "" "!APP_URL!"
    echo.
    echo Fet! Pots tancar aquesta finestra.
    timeout /t 3 /nobreak >nul
) else (
    echo.
    echo AVIS: Els contenidors s'han arrencat pero !APP_URL! encara no respon.
    echo Si fas servir Docker Desktop a Windows, prova de reiniciar Docker Desktop
    echo ^(icona de la balena ^> Restart^) i torna a obrir aquest fitxer.
    pause
)
