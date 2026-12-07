# Roadmap i llista de TODO — BitaRec

Full de ruta organitzat per **prioritat** i **tipus de funcionalitat** per fer evolucionar BitaRec a la branca `dev` (versió estable actual a `main`: **v1.4.2**).

---

## P1 — Prioritat alta (valor immediat a bord)

### Connectivitat i seguretat mòbil
- [x] **Accés HTTPS via Tailscale (`tailscale serve`):** exposat `http://127.0.0.1:2222` amb HTTPS automàtic al tailnet (`https://<nom-pc>.<tailnet>.ts.net/`), mantenint la convivència amb altres serveis de la LAN *(recordatori: canviar contrasenyes per defecte del `.env` local quan vulguis)*.
- [x] **Mode offline / PWA (alta mar sense cobertura):** manifest instal·lable (`manifest.json` + icones `192`/`512` PNG i SVG), *Service Worker* (`sw.js` amb cau de l'app shell i catàlegs) i cua local (`localStorage`) que desa tirades sense cobertura, les mostra com a «Pendent offline» a la *Bitàcora* i les sincronitza automàticament en recuperar connexió.

### Punts de sonda
- [x] **Captura automàtica de GPS a «Punts»:** botó «GPS actual» a `index.html` / `app.js` que omple latitud i longitud automàticament amb `navigator.geolocation` d'alta precisió (7 decimals) i mostra la precisió en metres.
- [x] **Gestió completa de punts de sonda:** afegits `nombre` opcional i `tipo_fondo` (`Roca`, `Sorra`, `Posidònia`, `Mixt`, `Fang`, `Derelicte`) mitjançant migració `003_puntos_nombre_tipo_fondo`, i mode d'edició directe (`PUT /api/puntos/:id`) a la pestanya *Punts*.

### Captures i meteorologia
- [x] **Entrada ultra ràpida a la barca:** botó «Mateixes condicions» (memòria de l'última tirada a `localStorage`) que recorda l'últim punt, esquer, deriva, vent, mar i marea i els reomple amb un sol toc.
- [x] **Meteo marina automàtica:** endpoint `GET /api/meteo` (Open-Meteo Weather + Marine API) i botó «Omplir meteo» a *Captura* que usa les coordenades del punt seleccionat o del GPS actual per omplir vent, rosa dels vents i estat de la mar (sempre editables manualment).
- [x] **Talla inferior a la mínima legal:** ampliat l'`ENUM` `talla` amb `'Inferior minima'` (migració `002_talla_inferior_minima`), validació al backend, botó tàctil `< Mínima` a *Captura* i etiqueta destacada en corall a l'*Historial*.
- [x] **Editar una tirada existent:** botó «Editar» a cada targeta de l'*Historial* que carrega la tirada completa (incloent espècies i condicions) al formulari amb bàner de mode edició i desa via `PUT /api/tiradas/:id`.
- [x] **Estat del cel / temps atmosfèric (`cielo_estado`):** migració automàtica `004_tiradas_cielo_estado`, selector tàctil a *Captura* (`Sol`, `Mig núvol`, `Ennuvolat`, `Pluja`, `Boira`), autocompletat via `weather_code` d'Open-Meteo al botó «Omplir meteo», suportat a *Mateixes condicions* / *Editar tirada* i visible a la *Bitàcora*.
- [x] **Data i hora de la tirada + franja del dia:** selector `datetime-local` (pre-omplert amb l'hora actual + botó «Ara») editable en crear o modificar una tirada i conservat en mode offline, amb etiqueta automàtica de franja (*Alba*, *Matí*, *Migdia*, *Horabaixa*, *Posta*, *Nit*) a la *Bitàcora*.

---

## P2 — Prioritat mitjana (cartografia i anàlisi de dades)

### Cartografia i mapa
- [x] **Mapa interactiu de marques sincronitzat amb la llista:** mapa Leaflet dins *Punts* amb capes *Carta nàutica* (OpenSeaMap) i *Satèl·lit* (Esri), marcadors numerats amb popup «Usar a Captura», filtrat i vista compacta automàtica en fer zoom/moure el mapa (`Veure tots`), mode «Marcar» per omplir coordenades d'un toc i adaptació als 4 modes visuals (inclòs filtre vermell en mode *Sonda*).

### Captures i historial
- [x] **Filtres avançats a la Bitàcora:** filtres per punt de sonda, esquer i espècie a tots els dispositius + direcció de vent i rang de dates (*Des de / Fins a*) a la vista d'escriptori.
- [x] **Multiselecció a Talla i Columna d'aigua:** migració automàtica `005_multiselect_talla_altura` (`SET` a MariaDB), botons tàctils multiselecció a *Captura* (amb mínim 1 opció activa), suport a *Bitàcora* (targetes, taula i CSV), mode edició, cua offline i recompte precís a *Stats* (`FIND_IN_SET`).
- [ ] **Camps extra de tirada:** valorar afegir `peso_total_kg`, tècnica/modalitat (`Fondeig`, `Deriva`, `Jigging`, `Curricà`, `Calamar`) i càlcul automàtic de **fase lunar** segons la data.

### Estadístiques, patrons i Recap
- [x] **Estadístiques i resum intel·ligent per punt:** endpoints `GET /api/estadistiques` i `GET /api/estadistiques/punt/:id`, pestanya *Stats* amb KPIs, millors punts (clicables cap a *Bitàcora*), espècies, rendiment d'esquers naturals vs artificials, franges horàries, columna, talles i condicions + mini-resum històric automàtic en seleccionar un punt a *Captura*.
- [ ] **Recap de temporada / anual (estil *Wrapped* mariner):** resum visual interactiu per any o temporada amb total de sortides i tirades, punt estrella, espècie reina, esquer guanyador, millor mes/condicions i targetes destacades llestes per revisar o compartir.

### Experiència d'escriptori
- [x] **Layout panoràmic per a escriptori (`lg:` / `xl:`):** interfície a amplada completa de monitor (`lg:max-w-none`) amb cinta superior nàutica, accents de color per targeta (`mar`, `llautó`, `posidònia`, `boia`) i funcions exclusives d'escriptori sense tocar el mòbil: formulari en 2 columnes + barra lateral d'últimes 5 tirades (*Copiar condicions* / *Editar*) + **Gestor de catàlegs** (*Esquers* i *Espècies*) a *Captura*; filtres laterals de vent/dates, selector **Targetes / Taula** (fins a 3 columnes) i **Exportar CSV** a *Bitàcora*; mapa panoràmic (`620–700px`) + llista/formulari al costat a *Punts*; i graella KPI/3 columnes de colors a *Stats*.
- [x] **Pantalla inicial dedicada d'escriptori («Inici — Estació de Terra»):** obre l'escriptori directament en un quadre de comandament separat de *Captura* (mantenint *Captura* com a entrada principal en mòbil) amb 5 KPIs clicables, accions ràpides, gestors complets i editables inline d'**Esquers** (amb cercador i filtre Natural/Artificial) i **Espècies** (amb cercador i comptador de captures), i columna d'*Últimes tirades* i *Marques de sonda*.

---

## P3 — Millores futures, UX i qualitat

### Multimèdia i còpies de seguretat
- [ ] **Fotos de captures:** permetre adjuntar fotos a una tirada guardades en un volum local (ignorat per Git), amb compressió lleugera per a mòbil.
- [x] **Restauració de còpies des de la UI:** modal «Còpia de seguretat» (descarregar `.json` + restaurar), endpoint `POST /api/backup/restore` amb validació prèvia (`?dry_run=1`), previsualització de comptadors i transacció SQL atòmica amb protecció de claus foranes.

### Experiència d'usuari
- [x] **Modes visuals a bord (Dia / Ple sol / Nit / Sonda):** selector persistent al capçal (`localStorage` + variables CSS) per alternar entre carta nàutica clara (*Dia*), alta visibilitat blanc/negre amb vores reforçades (*Ple sol*), mode fosc marí suau (*Nit*) i visió nocturna vermella sobre negre OLED (*Sonda*, com un plotter nàutic).

### Tècnic i qualitat
- [x] **Proves automatitzades de l'API:** suite de tests (`node:test` a `backend/tests/api.test.js`, script `npm test`) que valida salut, CRUD, multiselecció, integritat de claus foranes (`409`) i `dry_run` de restauració sense tocar dades reals.

---

## v2.0 — Fites majors (reservat, no abordar encara)

- [ ] **Suport multiusuari:** autenticació d'usuaris (registre/inici de sessió), aïllament de punts de sonda, tirades, estadístiques i còpies per usuari (i opció de compartir marques o embarcacions si escau), amb migració neta de les dades existents cap al compte principal.

---

## Completat — v1.0 (MVP publicat a `main`)

### Backend i infraestructura
- [x] **API REST CRUD completa + `Dockerfile`:** servidor Node.js 24 (Express + `mysql2`) amb `GET /api/health`, `GET /api/backup`, CRUD complet per a `puntos`, `cebos`, `especies` i `tiradas` (amb transaccions SQL per a `tirada_especies`).
- [x] **Un sol port (`2222`) per a frontend i `/api`:** contenidor unificat `bitarec_app` sense CORS ni dependència d'Apache.
- [x] **Migracions incrementals automàtiques:** `backend/src/migrate.js` + taula `schema_migrations` executades en arrencar el servidor.
- [x] **Validació i control d'errors al servidor:** validació de rangs, `ENUM`s i traducció d'errors MySQL a HTTP (`400`, `404`, `409`).
- [x] **Validació completa amb Docker i publicació a `main`:** arrencada neta verificada, 18 proves CRUD i flux complet end-to-end en mòbil.

### Frontend i disseny
- [x] **Migració a Tailwind CSS local** (`tailwind.config.js`, compilació offline sense CDN).
- [x] **Redisseny «Quadern de Bitàcora» (germà de NeusiiReads):** paleta de carta nàutica clara llegible a ple sol, tipografia *Newsreader* + *DM Sans*, barra mòbil de 2 files sense desbordament, icones SVG, rosa dels vents tàctil, botons qualitatius i *toasts* flotants.
- [x] **Coherència d'idioma en català** a tota la interfície, missatges i documentació.
- [x] **Connexió completa amb MariaDB:** desplegables dinàmics, alta ràpida `__nuevo__` d'esquers/espècies, gestió/eliminació de marques, múltiples espècies per tirada i pestanya d'**Historial** amb filtres i eliminació.
