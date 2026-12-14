# Roadmap i llista de TODO — BitaRec

Full de ruta reorganitzat per **prioritats** a la branca `dev` (versió estable publicada a `main`: **v1.5.1**).

---

## P1 — Prioritat alta (propera `v1.6`, màxim valor a casa i a bord)

- [ ] **Inventari d'equip i muntatges (*Armari de pesca*):** gestió a l'Estació de Terra de canyes, rodets, línies/trenats (diàmetre i data de canvi), jigs, potaeres, ploms, hams i aparells (*Volantí 3 hams*, *Jig 60g*, etc.), amb estats de manteniment (*A punt*, *Revisar*, *Estoc baix*) i vincle opcional a cada tirada per analitzar quin equip rendeix millor a *Stats*.
- [ ] **Previsió marina a 3–5 dies via ADVChecker (Estació de Terra):** integrar BitaRec amb el servei local **ADVChecker** mitjançant variables d'entorn opcionals (`ADVCHECKER_URL`, `ADVCHECKER_PUBLIC_URL`), proxy al backend (`GET /api/meteo/previsio`), widget a `Inici` amb el semàfor/puntuació de pesca en barca (vent, ratxes, onatge, temperatura de l'aigua i fase lunar), botó «Obrir a ADVChecker» (i accés des de cada marca al mapa de *Punts*), amb *fallback* automàtic a Open-Meteo si ADVChecker no està configurat o està aturat.
- [ ] **Temperatura de l'aigua i pressió atmosfèrica (`hPa`):** afegir `temp_aigua_c` i `pressio_hpa` autocompletats des d'Open-Meteo al botó «Omplir meteo» per detectar patrons d'activitat segons canvis de pressió i temperatura.

---

## P2 — Prioritat mitjana (`v1.7` / `v1.8`, cartografia i organització de sortides)

- [ ] **Sortides / Jornades agrupades:** agrupar diverses tirades dins una mateixa *Sortida* (port base, hora sortida/tornada, tripulació/companyia, resum i valoració de la jornada).
- [ ] **Importar i exportar marques GPX / KML:** carregar i baixar punts de sonda compatibles directament amb plotters marins (Garmin, Lowrance, Raymarine, Simrad) o Google Earth.
- [ ] **Mapa intel·ligent per espècie, temporada i distància:** filtrar o acolorir les marques de *Punts* segons espècie o època de l'any (ex. «on pica més la cantera a l'hivern?»), i mostrar la distància en milles nàutiques des del port base.
- [ ] **Sortida/posta de sol i finestres solunars:** càlcul automàtic d'hores de llum i pics solunars segons la data i posició per planificar les millors franges.
- [ ] **Checklist pre-sortida a bord:** llista ràpida reutilitzable abans de salpar (gel, esquers, aparells preparats, bateries, documentació, aigua) per no oblidar res a port.

---

## P3 — Prioritat baixa (confort, offline avançat i arxiu)

- [ ] **Backup complet amb fotos (`.zip`):** empaquetar i restaurar en un sol fitxer tant el JSON de la base de dades com les imatges de `./volums/fotos`.
- [ ] **Cua offline amb fotos pendents (*IndexedDB*):** permetre adjuntar fotos a alta mar sense cobertura i pujar-les automàticament juntament amb la tirada en recuperar connexió.
- [ ] **Vista imprimible / PDF del Recap i la Bitàcora:** generar un quadern de temporada maquetat per imprimir o guardar com a record anual amb les millors fotos.
- [ ] *(Recordatori local)* Canviar les contrasenyes per defecte del fitxer `.env` local quan et vagi bé.

---

## v2.0 — Fites majors (reservat, no abordar encara)

- [ ] **Suport multiusuari:** autenticació d'usuaris (registre/inici de sessió), aïllament de punts de sonda, tirades, estadístiques i còpies per usuari (i opció de compartir marques o embarcacions si escau), amb migració neta de les dades existents cap al compte principal.

---

## Històric completat (`v1.0` – `v1.5.1`)

### v1.5.1 — Guia de talles mínimes legals (Illes Balears)
- [x] **Guia de talles mínimes legals (CAIB, 100% offline):** modal amb 42 espècies oficials de Balears (cercador, filtre *El meu catàleg*, *Peixos*, *Cefalòpodes* i *Reserves / Vedes*), etiquetes clicables al catàleg d'*Inici* i comprovador automàtic en `cm` a *Captura* que marca `< Mínima`.

### v1.5 — Modalitat, fase lunar, fotos, Recap i color / Sonda
- [x] **Modalitat, pes i fase lunar automàtica:** migració `006_tiradas_modalidad_foto` (`modalidad`, `peso_total_kg` i càlcul astronòmic de fase lunar a *Captura*, *Bitàcora*, CSV, *Stats* i *Recap*).
- [x] **Fotos de captures:** compressió automàtica client-side (`<canvas>`), volum local `./volums/fotos` (ignorat per Git), `POST/GET/DELETE /api/fotos` amb neteja automàtica i visor *Lightbox*.
- [x] **Recap de temporada (*BitaRec Wrapped*):** `GET /api/estadistiques/recap`, selector d'any, bàner hero, 8 targetes destacades i galeria de temporada.
- [x] **Paleta mediterrània amb més color + Mode Sonda ultrabàsic i nocturn:** colors vius i degradats suaus a *Dia*/*Ple sol*/*Nit*; negre OLED `#000` monocrom vermell sense decoracions i filtre vermell a fotos/mapes en mode *Sonda*.

### v1.4 – v1.4.2 — Estació de Terra, multiselecció, restauració i tests
- [x] **Pantalla inicial d'escriptori («Inici — Estació de Terra»):** quadre de comandament separat de *Captura* (mòbil intacte) amb 5 KPIs, gestors complets i editables d'**Esquers** i **Espècies**, últimes tirades i marques.
- [x] **Layout panoràmic a amplada completa (`lg:max-w-none`):** filtres avançats (vent i rang de dates), vista *Targetes / Taula*, exportació CSV i mapa gran (`620–700px`).
- [x] **Multiselecció a Talla i Columna d'aigua:** migració `005_multiselect_talla_altura` (`SET`), botons tàctils multiselecció i recompte precís a *Stats* (`FIND_IN_SET`).
- [x] **Restauració de còpies JSON des de la UI:** modal «Còpia de seguretat» i `POST /api/backup/restore` amb validació `?dry_run=1` i transacció atòmica.
- [x] **Proves automatitzades de l'API:** suite `node:test` (`backend/tests/api.test.js`, `npm test`).

### v1.3 — Mapa interactiu i Estadístiques
- [x] **Mapa interactiu Leaflet sincronitzat amb la llista:** capes *Carta nàutica* (OpenSeaMap) i *Satèl·lit* (Esri), marcadors numerats, «Usar a Captura», filtrat per zoom i mode «Marcar».
- [x] **Estadístiques i resum intel·ligent per punt:** `GET /api/estadistiques`, `GET /api/estadistiques/punt/:id`, pestanya *Stats* i mini-resum històric a *Captura*.

### v1.1 – v1.2.1 — A bord: HTTPS, GPS, Meteo, PWA i Modes visuals
- [x] **HTTPS via Tailscale (`tailscale serve`) i PWA instal·lable offline:** `manifest.json`, icones, *Service Worker* i cua local (`localStorage`) amb sincronització automàtica.
- [x] **GPS actual, Meteo marina Open-Meteo, Talla `< Mínima`, Estat del cel i Data/hora editable** (migracions `002`, `003`, `004`, edició completa de punts i tirades).
- [x] **«Mateixes condicions» i 4 modes visuals persistents** (*Dia*, *Ple sol*, *Nit*, *Sonda*).

### v1.0 — MVP base
- [x] **API REST Node.js 24 / Express + MariaDB 11.4** en un sol port (`2222`), migracions automàtiques (`schema_migrations`), Tailwind CSS local, disseny «Quadern de Bitàcora» en català i gestió completa de catàlegs, punts i tirades.
