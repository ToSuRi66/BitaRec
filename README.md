# BitaRec

Aplicació web mòbil de bitàcora de pesca per registrar ràpidament marques de sonda, tirades, condicions de deriva i meteorologia, cebos utilitzats i espècies capturades. Està construïda amb **HTML5, Tailwind CSS, JavaScript vanilla**, **Node.js 24 (Express)**, **MariaDB 11.4** i **phpMyAdmin**, preparada per executar-se amb Docker tant en local com en un *homelab* o via Tailscale.

## Requisits previs

- Tenir instal·lat **Docker Desktop** (o Docker Engine + Compose en un servidor/homelab).
- Tenir **Git** instal·lat per poder actualitzar l'aplicació amb `git pull`.

## Com arrencar-ho per primer cop

### Opció ràpida (un sol clic)
- **Windows:** fes doble clic a `obrir-bitarec.bat`.
- **Mac:** fes doble clic a `obrir-bitarec.command` (si macOS et demana permisos la primera vegada, executa `chmod +x obrir-bitarec.command` al Terminal).

L'script farà automàticament:
1. Crearà el fitxer `.env` a partir de `.env.example` si encara no existeix.
2. Farà `git pull` (si ets a la branca `main`) per descarregar novetats.
3. Executa `docker compose up -d --build --remove-orphans` per construir/aixecar els contenidors i inicialitzar MariaDB.
4. Obrirà el navegador a **http://localhost:2222** (o al port configurat a `APP_PORT`).

### Opció manual (des de la terminal / homelab)
```bash
cp .env.example .env
docker compose up -d
```
Després obre **http://localhost:2222** (o `http://<IP-DEL-SERVIDOR>:2222` des del mòbil dins la mateixa xarxa).

## Serveis i ports per defecte

Tots els ports són configurables dins `.env` i eviten xocar amb ports habituals (`80`, `443`, `3000`, `3306`) ni amb altres stacks Docker:

| Servei | Adreça per defecte | Variable `.env` | Descripció |
|---|---|---|---|
| **App (Node 24 + Frontend + API)** | `http://localhost:2222` | `APP_PORT` | Interfície mòbil i API REST (`/api/*`) en un sol port |
| **phpMyAdmin** | `http://localhost:2224` | `PMA_PORT` | Gestió visual de MariaDB (només local) |
| **MariaDB 11.4** | `127.0.0.1:2226` | `DB_PORT` | Base de dades `bitarec_db` (només local) |

## Preparat per a Homelab (coexistència amb altres projectes)

- **Stack aïllat:** el projecte defineix `name: bitarec`, contenidors prefixats (`bitarec_*`) i una xarxa pròpia (`bitarec_net`), de manera que pot conviure al mateix Docker amb altres aplicacions (com *NeusiiReads* al port `2626`) sense conflictes de noms, xarxes ni ports.
- **Reverse proxy opcional:** per defecte `APP_BIND_IP=0.0.0.0` permet obrir BitaRec des del mòbil a la xarxa local. Si al teu homelab fas servir un *reverse proxy* (Nginx Proxy Manager, Traefik, Caddy), pots posar `APP_BIND_IP=127.0.0.1` a `.env` i canviar les contrasenyes de la BD.

## Configuració i persistència de dades

- La configuració i les credencials locals viuen a `.env` (ignorat per Git).
- Les dades de MariaDB es guarden a `./volums/mysql/` (ignorada per Git).
- L'esquema inicial i les dades llavor (`init-db/init.sql`) s'executen automàticament el primer cop que el volum `./volums/mysql/` està buit.

## Estructura del projecte

- `frontend/`: interfície web mòbil (`index.html`, `css/tailwind.css`, `css/tailwind-input.css`, `js/app.js`).
- `tailwind.config.js` / `package.json`: configuració i scripts per compilar Tailwind CSS en local (sense CDN).
- `backend/`: servidor Node.js/Express (`Dockerfile`, `src/server.js`, `src/db.js`) que serveix el frontend i l'API `/api/*` pel mateix port.
- `init-db/init.sql`: esquema relacional (`cebos`, `especies`, `puntos`, `tiradas`, `tirada_especies`) i dades inicials.
- `docker-compose.yml`: orquestració dels contenidors amb *healthcheck* de MariaDB i xarxa aïllada `bitarec_net`.
- `.env.example`: plantilla de variables d'entorn i ports.
- `obrir-bitarec.bat` / `obrir-bitarec.command`: llançadors d'un sol clic per a Windows i Mac/Linux.
- [TODO.md](TODO.md): full de ruta i tasques pendents.

## Desenvolupament amb Tailwind CSS

Els estils de Tailwind es compilen en local cap a `frontend/css/tailwind.css` (100% offline, sense dependre de CDN):
```bash
npm install
npm run css:build   # Compila i minifica frontend/css/tailwind.css
npm run css:watch   # Recompila automàticament mentre edites HTML/JS
```

## Flux de branques Git

- **`main` (versió estable):** és l'única branca d'on descarreguen les actualitzacions els scripts `obrir-bitarec.bat` i `obrir-bitarec.command` (`git pull --ff-only origin main`).
- **`dev` (desenvolupament):** branca de treball habitual per fer proves, millores i noves funcionalitats sense afectar la versió estable.

### Com publicar una versió nova de `dev` a `main`
Quan hagis provat els canvis a `dev` i vulguis publicar-los:
```bash
git checkout main
git merge dev
git push origin main
git checkout dev
```
