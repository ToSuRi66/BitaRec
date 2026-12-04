#!/bin/bash
set -e

cd "$(dirname "$0")"

echo "=============================================="
echo "  BitaRec - Bitàcora de Pesca"
echo "=============================================="
echo ""

echo "[1/4] Preparant configuració local..."
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        cp ".env.example" ".env"
        echo "Fitxer .env creat automàticament des de .env.example."
    else
        echo "ERROR: No s'ha trobat .env ni .env.example."
        exit 1
    fi
else
    echo "Configuració .env trobada."
fi

APP_PORT="$(grep -E '^APP_PORT=' .env | tail -n 1 | cut -d '=' -f2- | tr -d '\r" ' || true)"
APP_PORT="${APP_PORT:-2222}"
if [ "$APP_PORT" = "80" ]; then
    APP_URL="http://localhost"
else
    APP_URL="http://localhost:${APP_PORT}"
fi
echo ""

echo "[2/4] Comprovant actualitzacions..."
CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")"
if [ "$CURRENT_BRANCH" = "main" ]; then
    git pull --ff-only origin main || echo "(Avís: no s'ha pogut actualitzar des de GitHub; continuant amb la versió local.)"
elif [ -n "$CURRENT_BRANCH" ]; then
    echo "(Mode desenvolupament: branca actual '$CURRENT_BRANCH'. No es canvia a main.)"
fi
echo ""

echo "[3/4] Arrencant els contenidors amb Docker..."
if ! docker compose up -d --build --remove-orphans; then
    echo ""
    echo "ERROR: No s'ha pogut arrencar Docker. Assegura't que Docker Desktop estigui obert."
    echo "Si algun port està ocupat, canvia APP_PORT / PMA_PORT / DB_PORT dins del fitxer .env."
    exit 1
fi

echo ""
echo "[4/4] Esperant que BitaRec respongui a ${APP_URL} ..."
READY=0
for _ in $(seq 1 20); do
    if curl -fsS --max-time 2 "http://127.0.0.1:${APP_PORT}/" >/dev/null 2>&1; then
        READY=1
        break
    fi
    sleep 1
done

if [ "$READY" -eq 1 ]; then
    echo "Servidor preparat! Obrint el navegador..."
    if command -v open >/dev/null 2>&1; then
        open "$APP_URL"
    elif command -v xdg-open >/dev/null 2>&1; then
        xdg-open "$APP_URL"
    else
        echo "Obre manualment: ${APP_URL}"
    fi
    echo ""
    echo "Fet! Ja pots utilitzar BitaRec."
else
    echo ""
    echo "AVÍS: Els contenidors s'han arrencat però ${APP_URL} no respon."
    echo "Prova de reiniciar Docker Desktop o comprova si el port ${APP_PORT} està ocupat (canvia APP_PORT a .env)."
fi
