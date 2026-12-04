# Roadmap i llista de TODO — BitaRec

Full de ruta de tasques, millores i idees pendents per fer evolucionar la bitàcora de pesca a la branca `dev`.

---

## MVP — Primera versió funcional (abans de fusionar a `main`)

- [x] **API REST al backend (`backend/`) + `Dockerfile`:** servidor Node.js (Express + `mysql2`) connectat a MariaDB amb `Dockerfile`, `GET /api/health` i CRUD complet (`GET`, `POST`, `PUT`, `DELETE`) per a `puntos`, `cebos`, `especies` i `tiradas` (amb transaccions SQL per a `tirada_especies`, validació de rangs i codis HTTP `400`/`404`/`409`).
- [x] **Un sol port (`2222`) per a frontend i `/api`:** unificat en el contenidor `bitarec_app` (Node/Express serveix `frontend/` i `/api/*` pel mateix port `2222`, eliminant Apache i `BACKEND_PORT`).
- [x] **Connectar el frontend amb la BD (`frontend/js/app.js`):** desplegables de punts de sonda, esquers i espècies carregats dinàmicament des de l'API (`/api/*`), enviament de formularis reals i avisos visuals d'èxit/error sense `alert()`.
- [x] **Alta ràpida de nous cebos i espècies (`__nuevo__`):** creació automàtica a MariaDB (`POST /api/cebos` amb `es_natural`, `POST /api/especies`) i actualització immediata dels desplegables en guardar la tirada.
- [x] **Múltiples espècies per tirada:** es poden afegir i treure múltiples espècies (cadascuna amb activitat, talla i columna d'aigua) dins d'una mateixa parada abans de guardar, aprofitant `tirada_especies`.
- [x] **Pestanya d'Historial de tirades:** tercera pestanya a `index.html` amb targetes d'estil nàutic per consultar tirades recents, filtrar per punt/espècie i eliminar registres *(edició inline opcional per a una segona iteració)*.
- [x] **Validació completa amb Docker i primera publicació a `main`:** validada re-arrencada neta amb Docker, migracions automàtiques, bateria CRUD completa i flux real d'extrem a extrem al navegador mòbil; primera versió estable publicada a `main`.

## Prioritat alta (més valor a bord / dia a dia)

- [ ] **Accés HTTPS des del mòbil via Tailscale (`tailscale serve`):** exposar `http://127.0.0.1:2222` amb HTTPS automàtic al tailnet (requisit obligatori del navegador mòbil per habilitar **GPS** i **PWA/offline**) mantenint intacte l'accés LAN a altres projectes, i revisar credencials pròpies al `.env` del PC servidor.
- [ ] **Mode offline / PWA (sense cobertura a alta mar):** *Service Worker* i cua local (`IndexedDB` / `localStorage`) per registrar tirades quan caigui la cobertura mòbil/VPN i sincronitzar-les automàticament en recuperar connexió.
- [ ] **Polir la UI de Deriva i Meteo:** afegir si convé `peso_total_kg` al formulari *(fet: selector ràpid tàctil de rosa dels vents `N`, `NE`, `E`, `SE`, `S`, `SO`, `O`, `NO`, `Calma` i botons segmentats per Activitat/Talla/Columna)*.
- [ ] **Captura automàtica de GPS a «Nuevo Punto»:** botó per omplir latitud i longitud automàticament amb `navigator.geolocation` des del mòbil (requereix HTTPS via Tailscale).
- [ ] **Meteo marina automàtica (`.clima-box`):** botó per obtenir vent, direcció i estat de la mar segons coordenades (ex. Open-Meteo Marine API) mantenint sempre l'edició manual.
- [ ] **Filtres i cerca avançada a l'historial:** ampliar els filtres bàsics *(ja fets: punt de sonda i espècie)* amb cerca per esquer, direcció de vent/deriva o rang de dates.
- [ ] **Gestió de punts de sonda:** llista per consultar, editar profunditat/coordenades i afegir un nom o descripció opcional a cada número de sonda.

## Millores de funcionalitat (bitàcora més completa)

- [ ] **Fotos de captures (`.foto-box`):** permetre adjuntar fotos a una tirada guardades en un volum local (ignorat per Git), amb compressió lleugera per a mòbil.
- [ ] **Estadístiques i patrons de pesca:** resum visual dels millors punts per espècie, rendiment per cebo (natural vs artificial), marea/vent més productius i activitat per columna d'aigua (`Fondo` vs `Medio fondo`).
- [ ] **Mapa interactiu de marques sincronitzat amb la llista:** mostrar els punts de sonda sobre un mapa (Leaflet + vista satèl·lit / capa nàutica OpenSeaMap); en fer zoom o moure el mapa (`moveend` / `getBounds`), filtrar automàticament la llista inferior perquè mostri només les marques visibles en format compacte, amb popup de resum/«Usar a Captura» i toc al mapa per omplir coordenades en crear un nou punt.
- [ ] **Exportació i còpies de seguretat:** opció a la interfície per exportar les dades en CSV/JSON o restaurar una còpia *(fet al backend: `GET /api/backup` i `GET /api/backup?download=1` en JSON)*.

## Experiència d'usuari i disseny

- [x] **Migrar els estils de `frontend/css/style.css` a Tailwind CSS:** substituïdes les classes personalitzades per Tailwind CSS v3 (`tailwind.config.js`, `tailwind-input.css`, `tailwind.css` compilat en local) i eliminat `style.css`.
- [x] **Coherència d'idioma:** tota la interfície (`index.html`, `app.js`), missatges d'error de l'API i documentació unificats en català (mantenint els valors `ENUM` interns de la BD).
- [x] **Redisseny d'estil «Quadern de Bitàcora» (germà de NeusiiReads):** paleta clara de carta nàutica (`carta`, `abis`, `mar`, `llauto`, `boia`, `posidonia`) llegible a ple sol, tipografia *Newsreader* + *DM Sans*, barra superior amb accés a còpia JSON, targetes respirades amb icones SVG, controls tàctils i *toasts* flotants.
- [ ] **Mode nit / fosc a bord:** interruptor per alternar entre la carta nàutica clara (ple sol) i un mode nocturn suau per a sortides al capvespre o de nit.
- [ ] **Entrada ultra ràpida a la barca:** recordar l'últim punt/cebo seleccionat en una mateixa jornada, botons grans adaptats a ús tàctil i resum ràpid abans de guardar.

## Tècnic, manteniment i qualitat

- [x] **Migracions incrementals de base de dades:** sistema de migracions automàtiques (`backend/src/migrate.js` + taula `schema_migrations`) executat en arrencar el servidor sense haver d'esborrar `./volums/mysql`.
- [x] **Validació i control d'errors al servidor:** validació de rangs (`backend/src/utils/validation.js`), ENUMs i gestió de duplicats/claus foranes amb respostes HTTP clares (`400`, `404`, `409`).
- [ ] **Proves automatitzades de l'API:** script de tests bàsics (Node `node:test`) per validar creació de punts, tirades i integritat de claus foranes abans de cada pujada a `main`.
