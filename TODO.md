# Roadmap i llista de TODO — BitaRec

Full de ruta de tasques, millores i idees pendents per fer evolucionar la bitàcora de pesca a la branca `dev`.

---

## MVP — Primera versió funcional (abans de fusionar a `main`)

- [x] **API REST al backend (`backend/`) + `Dockerfile`:** servidor Node.js (Express + `mysql2`) connectat a MariaDB amb `Dockerfile`, `GET /api/health` i CRUD complet (`GET`, `POST`, `PUT`, `DELETE`) per a `puntos`, `cebos`, `especies` i `tiradas` (amb transaccions SQL per a `tirada_especies`, validació de rangs i codis HTTP `400`/`404`/`409`).
- [x] **Un sol port (`2222`) per a frontend i `/api`:** unificat en el contenidor `bitarec_app` (Node/Express serveix `frontend/` i `/api/*` pel mateix port `2222`, eliminant Apache i `BACKEND_PORT`).
- [ ] **Connectar el frontend amb la BD (`frontend/js/app.js`):** carregar dinàmicament els `<select>` de punts de sonda, cebos i espècies des de l'API (eliminant les opcions fixes de `index.html`) i enviar els formularis amb missatges clars d'èxit o error.
- [ ] **Alta ràpida de nous cebos i espècies (`__nuevo__`):** quan l'usuari seleccioni afegir un nou cebo (amb `es_natural`) o una nova espècie, crear-lo a la BD automàticament i actualitzar el desplegable.
- [ ] **Múltiples espècies per tirada:** permetre afegir i treure més d'una espècie (amb la seva activitat, talla i columna d'aigua) dins d'una mateixa parada, aprofitant la relació `tirada_especies`.
- [ ] **Pestanya d'Historial de tirades:** afegir la tercera pestanya a `index.html` amb targetes de captura en Tailwind CSS per consultar, editar o eliminar registres recents.
- [ ] **Validació completa amb Docker i primera publicació a `main`:** provar l'arrencada des de zero amb `obrir-bitarec.bat` / `.command` i fusionar `dev` → `main` quan el flux complet funcioni.

## Prioritat alta (més valor a bord / dia a dia)

- [ ] **Accés HTTPS des del mòbil via Tailscale (`tailscale serve`):** exposar `http://127.0.0.1:2222` amb HTTPS automàtic al tailnet (requisit obligatori del navegador mòbil per habilitar **GPS** i **PWA/offline**) mantenint intacte l'accés LAN a altres projectes, i revisar credencials pròpies al `.env` del PC servidor.
- [ ] **Mode offline / PWA (sense cobertura a alta mar):** *Service Worker* i cua local (`IndexedDB` / `localStorage`) per registrar tirades quan caigui la cobertura mòbil/VPN i sincronitzar-les automàticament en recuperar connexió.
- [ ] **Polir la UI de Deriva i Meteo (pendents marcats a `index.html`):** substituir el camp de text lliure de `viento_dir` per un selector ràpid de rosa dels vents (`N`, `NE`, `E`, `SE`, `S`, `SO`, `O`, `NO`) i decidir si s'afegeix `peso_total_kg` al formulari.
- [ ] **Captura automàtica de GPS a «Nuevo Punto»:** botó per omplir latitud i longitud automàticament amb `navigator.geolocation` des del mòbil (requereix HTTPS via Tailscale).
- [ ] **Meteo marina automàtica (`.clima-box`):** botó per obtenir vent, direcció i estat de la mar segons coordenades (ex. Open-Meteo Marine API) mantenint sempre l'edició manual.
- [ ] **Filtres i cerca a l'historial:** filtrar tirades per punt de sonda, espècie, cebo, direcció de vent/deriva o data per trobar ràpidament què funciona millor a cada marca.
- [ ] **Gestió de punts de sonda:** llista per consultar, editar profunditat/coordenades i afegir un nom o descripció opcional a cada número de sonda.

## Millores de funcionalitat (bitàcora més completa)

- [ ] **Fotos de captures (`.foto-box`):** permetre adjuntar fotos a una tirada guardades en un volum local (ignorat per Git), amb compressió lleugera per a mòbil.
- [ ] **Estadístiques i patrons de pesca:** resum visual dels millors punts per espècie, rendiment per cebo (natural vs artificial), marea/vent més productius i activitat per columna d'aigua (`Fondo` vs `Medio fondo`).
- [ ] **Mapa interactiu de marques:** mostrar els punts de sonda sobre un mapa (ex. Leaflet) amb resum ràpid de les últimes tirades de cada punt.
- [ ] **Exportació i còpies de seguretat:** opció a la interfície per exportar les dades en CSV/JSON o restaurar una còpia *(fet al backend: `GET /api/backup` i `GET /api/backup?download=1` en JSON)*.

## Experiència d'usuari i disseny

- [x] **Migrar els estils de `frontend/css/style.css` a Tailwind CSS:** substituïdes les classes personalitzades per Tailwind CSS v3 (`tailwind.config.js`, `tailwind-input.css`, `tailwind.css` compilat en local) i eliminat `style.css`.
- [ ] **Coherència d'idioma:** unificar l'idioma de tota la interfície i missatges (actualment HTML/SQL en castellà i documentació en català).
- [ ] **Mode alt contrast (ple sol):** interruptor entre tema fosc i tema clar d'alt contrast per llegir la pantalla còmodament sota llum solar directa.
- [ ] **Entrada ultra ràpida a la barca:** recordar l'últim punt/cebo seleccionat en una mateixa jornada, botons grans adaptats a ús tàctil i resum ràpid abans de guardar.

## Tècnic, manteniment i qualitat

- [x] **Migracions incrementals de base de dades:** sistema de migracions automàtiques (`backend/src/migrate.js` + taula `schema_migrations`) executat en arrencar el servidor sense haver d'esborrar `./volums/mysql`.
- [x] **Validació i control d'errors al servidor:** validació de rangs (`backend/src/utils/validation.js`), ENUMs i gestió de duplicats/claus foranes amb respostes HTTP clares (`400`, `404`, `409`).
- [ ] **Proves automatitzades de l'API:** script de tests bàsics (Node `node:test`) per validar creació de punts, tirades i integritat de claus foranes abans de cada pujada a `main`.
