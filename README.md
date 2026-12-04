# BitaRec

Aplicació web mòbil de bitàcora de pesca per registrar ràpidament marques de sonda, tirades, condicions de deriva i meteorologia, cebos utilitzats i espècies capturades. Està construïda amb **HTML/CSS/JavaScript vanilla**, **Node.js 24**, **MariaDB 11.4**, **Apache** i **phpMyAdmin**, preparada per executar-se en local amb Docker.

## Requisits previs

- Tenir instal·lat **Docker Desktop** (obert i en execució).
- Tenir **Git** instal·lat per poder actualitzar l'aplicació amb `git pull`.

## Com arrencar-ho per primer cop

### Opció ràpida (un sol clic)
- **Windows:** fes doble clic a `obrir-bitarec.bat`.
- **Mac:** la primera vegada dona permisos d'execució amb `chmod +x obrir-bitarec.command` des del Terminal i després fes doble clic a `obrir-bitarec.command`.

L'script farà automàticament:
1. Crearà el fitxer `.env` a partir de `.env.example` si encara no existeix.
2. Farà `git pull` (si ets a la branca `main`) per descarregar novetats.
3. Executa `docker compose up -d` per aixecar els contenidors i inicialitzar MariaDB.
4. Obrirà el navegador a **http://localhost** (o al port configurat a `APP_PORT`).

### Opció manual (des de la terminal)
```bash
cp .env.example .env
docker compose up -d
```
Després obre **http://localhost** al navegador.

> **Nota sobre el port 80:** si ja tens un altre servei ocupant el port `80`, edita el fitxer `.env` i canvia `APP_PORT=80` per exemple a `APP_PORT=8080`, i torna a executar l'script o `docker compose up -d`.

## Serveis i ports locals

| Servei | Adreça per defecte | Descripció |
|---|---|---|
| **Frontend (Apache)** | `http://localhost` (`APP_PORT`) | Interfície mòbil de BitaRec |
| **Backend (Node 24)** | `http://localhost:3000` (`BACKEND_PORT`) | API REST (en desenvolupament) |
| **phpMyAdmin** | `http://localhost:8083` (`PMA_PORT`) | Gestió visual de MariaDB (només local) |
| **MariaDB 11.4** | `127.0.0.1:3306` | Base de dades `bitarec_db` (només local) |

## Configuració i persistència de dades

- La configuració i les credencials locals viuen a `.env` (ignorat per Git). Si mai exposes el projecte fora de l'equip local, canvia les contrasenyes per defecte.
- Les dades de MariaDB es guarden a `./volums/mysql/` (ignorada per Git).
- L'esquema inicial i les dades llavor (`init-db/init.sql`) s'executen automàticament el primer cop que el volum `./volums/mysql/` està buit.

## Estructura del projecte

- `frontend/`: interfície web mòbil (`index.html`, `css/style.css`, `js/app.js`).
- `backend/`: servei Node.js preparat per a l'API REST.
- `init-db/init.sql`: esquema relacional (`cebos`, `especies`, `puntos`, `tiradas`, `tirada_especies`) i dades inicials.
- `docker-compose.yml`: orquestració dels contenidors amb *healthcheck* de MariaDB.
- `.env.example`: plantilla de variables d'entorn.
- `obrir-bitarec.bat` / `obrir-bitarec.command`: llançadors d'un sol clic per a Windows i Mac/Linux.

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
