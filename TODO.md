# Roadmap i llista de TODO — BitaRec

Full de ruta organitzat per **prioritat** i **tipus de funcionalitat** per fer evolucionar BitaRec a la branca `dev` (versió estable actual a `main`: **v1.5**).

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
- [x] **Camps extra de tirada (Modalitat, Pes i Fase lunar):** migració `006_tiradas_modalidad_foto` amb `modalidad` (*Fondeig*, *Deriva*, *Jigging*, *Curricà*, *Calamar*, *Spinning*), `peso_total_kg` a *Captura*/*Bitàcora*/*CSV*/*Stats*, i càlcul astronòmic automàtic de **fase lunar** segons la data (visible en directe a *Captura*, *Bitàcora*, *CSV* i *Stats*).

### Estadístiques, patrons i Recap
- [x] **Estadístiques i resum intel·ligent per punt:** endpoints `GET /api/estadistiques` i `GET /api/estadistiques/punt/:id`, pestanya *Stats* amb KPIs, millors punts (clicables cap a *Bitàcora*), espècies, rendiment d'esquers naturals vs artificials, franges horàries, columna, talles i condicions + mini-resum històric automàtic en seleccionar un punt a *Captura*.
- [x] **Recap de temporada / anual (estil *Wrapped* mariner):** endpoint `GET /api/estadistiques/recap` i pestanya *Recap temporada* dins *Stats* amb selector d'any, bàner hero, 8 targetes destacades (*Punt estrella*, *Espècie reina*, *Esquer guanyador*, *Dia rècord*, *Millor lluna*, *Modalitat reina*, *Millor mes*, *Franja daurada*) i galeria de fotos de la temporada.

### Experiència d'escriptori
- [x] **Layout panoràmic per a escriptori (`lg:` / `xl:`):** interfície a amplada completa de monitor (`lg:max-w-none`) amb cinta superior nàutica, accents de color per targeta (`mar`, `llautó`, `posidònia`, `boia`) i funcions exclusives d'escriptori sense tocar el mòbil: formulari en 2 columnes + barra lateral d'últimes 5 tirades (*Copiar condicions* / *Editar*) + **Gestor de catàlegs** (*Esquers* i *Espècies*) a *Captura*; filtres laterals de vent/dates, selector **Targetes / Taula** (fins a 3 columnes) i **Exportar CSV** a *Bitàcora*; mapa panoràmic (`620–700px`) + llista/formulari al costat a *Punts*; i graella KPI/3 columnes de colors a *Stats*.
- [x] **Pantalla inicial dedicada d'escriptori («Inici — Estació de Terra»):** obre l'escriptori directament en un quadre de comandament separat de *Captura* (mantenint *Captura* com a entrada principal en mòbil) amb 5 KPIs clicables, accions ràpides, gestors complets i editables inline d'**Esquers** (amb cercador i filtre Natural/Artificial) i **Espècies** (amb cercador i comptador de captures), i columna d'*Últimes tirades* i *Marques de sonda*.

---

## P3 — Millores futures, UX i qualitat

### Multimèdia i còpies de seguretat
- [x] **Fotos de captures:** pujada amb compressió automàtica client-side (`<canvas>` JPEG a ~150 KB), emmagatzematge en volum local `./volums/fotos` (ignorat per Git), endpoints `POST/GET/DELETE /api/fotos` amb neteja automàtica en eliminar tirades, i visor *Lightbox* des de *Bitàcora* i *Recap*.
- [x] **Restauració de còpies des de la UI:** modal «Còpia de seguretat» (descarregar `.json` + restaurar), endpoint `POST /api/backup/restore` amb validació prèvia (`?dry_run=1`), previsualització de comptadors i transacció SQL atòmica amb protecció de claus foranes.

### Experiència d'usuari
- [x] **Modes visuals a bord (Dia / Ple sol / Nit / Sonda):** paleta mediterrània enriquida amb més color i degradats suaus a *Dia*, *Ple sol* i *Nit*, mantenint el mode **Sonda** ultrabàsic i estrictament nocturn (negre OLED `#000`, vermell monocrom tènue, cinta decorativa oculta, zero degradats/ombres i filtre nocturn vermell a fotos i mapes).

### Tècnic i qualitat
- [x] **Proves automatitzades de l'API:** suite de tests (`node:test` a `backend/tests/api.test.js`, script `npm test`) que valida salut, CRUD, multiselecció, integritat de claus foranes (`409`) i `dry_run` de restauració sense tocar dades reals.

---

## v1.6+ — Noves idees i evolució (roadmap futur)

### Planificació i meteorologia marina
- [ ] **Previsió marina a 3–5 dies (Estació de Terra):** widget a `Inici` (Open-Meteo Marine + Weather) amb vent, ratxes, altura/període d'onatge, temperatura de l'aigua i lluna per planificar la propera sortida.
- [ ] **Temperatura de l'aigua i pressió atmosfèrica:** afegir `temp_aigua_c` i `pressio_hpa` autocompletats des d'Open-Meteo al botó «Omplir meteo» per detectar patrons d'activitat segons canvis de pressió i temperatura.
- [ ] **Sortida/posta de sol i finestres solunars:** càlcul automàtic d'hores de llum i pics solunars segons la data i ubicació per planificar les millors franges.

### Sortides, cartografia i plotter
- [ ] **Sortides / Jornades agrupades:** agrupar diverses tirades dins una mateixa *Sortida* (port base, hora sortida/tornada, tripulació/companyia, resum i valoració de la jornada).
- [ ] **Importar i exportar marques GPX / KML:** carregar i baixar punts de sonda compatibles directament amb plotters marins (Garmin, Lowrance, Raymarine, Simrad) o Google Earth.
- [ ] **Mapa intel·ligent per espècie, temporada i distància:** filtrar o acolorir les marques de *Punts* segons espècie o època de l'any (ex. «on pica més la cantera a l'hivern?»), i mostrar distància en milles nàutiques des del port base.

### Captures, normativa i equip
- [ ] **Guia de talles mínimes legals (Balears / Mediterrani):** referència ràpida per espècie integrada a *Captura* i *Inici* (amb opció d'introduir cm i avisar automàticament si és `< Mínima`).
- [ ] **Inventari d'equip i muntatges (*Armari de pesca*):** gestió a l'Estació de Terra de canyes, rodets, línies/trenats (diàmetre i data de canvi), jigs, potaeres, ploms, hams i aparells (*Volantí 3 hams*, *Jig 60g*, etc.), amb estat de manteniment (*A punt*, *Revisar*, *Estoc baix*) i vincle opcional a cada tirada per analitzar quin equip rendeix millor a *Stats*.
- [ ] **Checklist pre-sortida a bord:** llista ràpida reutilitzable abans de salpar (gel, esquers, aparells preparats, bateries, documentació, aigua) per no oblidar res a port.

### Dades, offline avançat i exportació
- [ ] **Backup complet amb fotos (`.zip`):** empaquetar i restaurar en un sol arxiu tant el JSON de la base de dades com les imatges de `./volums/fotos`.
- [ ] **Cua offline amb fotos pendents (*IndexedDB*):** permetre adjuntar fotos a alta mar sense cobertura i pujar-les automàticament juntament amb la tirada en recuperar connexió.
- [ ] **Vista imprimible / PDF del Recap i la Bitàcora:** generar un quadern de temporada maquetat per imprimir o guardar com a record anual amb les millors fotos.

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
