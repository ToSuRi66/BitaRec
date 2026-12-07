import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:2222').replace(/\/+$/, '');
const TEST_TAG = `TEST_${Date.now()}`;

async function api(path, options = {}) {
    const res = await fetch(`${BASE_URL}${path}`, {
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        ...options,
    });
    const text = await res.text();
    let json = null;
    try {
        json = text ? JSON.parse(text) : null;
    } catch {
        json = { raw: text };
    }
    return { status: res.status, ok: res.ok, data: json };
}

describe('BitaRec API — Proves automatitzades (sense tocar dades reals)', () => {
    const created = {
        tiradaId: null,
        puntoId: null,
        ceboId: null,
        especieId: null,
    };

    // Neteja garantida dels registres sintètics creats pel test
    after(async () => {
        if (created.tiradaId) {
            await api(`/api/tiradas/${created.tiradaId}`, { method: 'DELETE' });
        }
        if (created.puntoId) {
            await api(`/api/puntos/${created.puntoId}`, { method: 'DELETE' });
        }
        if (created.ceboId) {
            await api(`/api/cebos/${created.ceboId}`, { method: 'DELETE' });
        }
        if (created.especieId) {
            await api(`/api/especies/${created.especieId}`, { method: 'DELETE' });
        }
    });

    it('GET /api/health respon 200 amb BD connectada', async () => {
        const res = await api('/api/health');
        assert.equal(res.status, 200);
        assert.equal(res.data.ok, true);
        assert.equal(res.data.db, 'connected');
    });

    it('GET endpoints de lectura i estadístiques responen 200 amb estructura vàlida', async () => {
        const [cebos, especies, puntos, tiradas, stats, backup] = await Promise.all([
            api('/api/cebos'),
            api('/api/especies'),
            api('/api/puntos'),
            api('/api/tiradas'),
            api('/api/estadistiques'),
            api('/api/backup'),
        ]);

        assert.equal(cebos.status, 200);
        assert.ok(Array.isArray(cebos.data));
        assert.equal(especies.status, 200);
        assert.ok(Array.isArray(especies.data));
        assert.equal(puntos.status, 200);
        assert.ok(Array.isArray(puntos.data));
        assert.equal(tiradas.status, 200);
        assert.ok(Array.isArray(tiradas.data));

        assert.equal(stats.status, 200);
        assert.equal(typeof stats.data.resum.total_tirades, 'number');
        assert.ok(Array.isArray(stats.data.per_talla));
        assert.ok(Array.isArray(stats.data.per_columna));

        assert.equal(backup.status, 200);
        assert.equal(backup.data.app, 'BitaRec');
        assert.ok(Array.isArray(backup.data.data.puntos));
    });

    it('CRUD de catàlegs (cebo, espècie i punt) + control de duplicats 409 i validacions 400', async () => {
        // Cebo
        const ceboRes = await api('/api/cebos', {
            method: 'POST',
            body: JSON.stringify({ nombre: `Esquer ${TEST_TAG}`, es_natural: false }),
        });
        assert.equal(ceboRes.status, 201);
        assert.equal(ceboRes.data.es_natural, false);
        created.ceboId = ceboRes.data.id;

        const ceboDup = await api('/api/cebos', {
            method: 'POST',
            body: JSON.stringify({ nombre: `Esquer ${TEST_TAG}`, es_natural: true }),
        });
        assert.equal(ceboDup.status, 409);

        // Espècie
        const espRes = await api('/api/especies', {
            method: 'POST',
            body: JSON.stringify({ nombre: `Peix ${TEST_TAG}` }),
        });
        assert.equal(espRes.status, 201);
        created.especieId = espRes.data.id;

        // Punt de sonda sintètic (número alt per no col·lidir amb marques reals)
        const numSonda = 99000 + (Date.now() % 900);
        const puntBad = await api('/api/puntos', {
            method: 'POST',
            body: JSON.stringify({ numero_sonda: numSonda, latitud: 120, longitud: 2.5 }),
        });
        assert.equal(puntBad.status, 400);

        const puntRes = await api('/api/puntos', {
            method: 'POST',
            body: JSON.stringify({
                numero_sonda: numSonda,
                nombre: `Marca ${TEST_TAG}`,
                latitud: 39.5696,
                longitud: 2.6502,
                profundidad_m: 34.5,
                tipo_fondo: 'Roca',
            }),
        });
        assert.equal(puntRes.status, 201);
        created.puntoId = puntRes.data.id;

        // Edició del punt (PUT)
        const puntPut = await api(`/api/puntos/${created.puntoId}`, {
            method: 'PUT',
            body: JSON.stringify({
                numero_sonda: numSonda,
                nombre: `Marca Editada ${TEST_TAG}`,
                latitud: 39.57,
                longitud: 2.651,
                profundidad_m: 36,
                tipo_fondo: 'Mixt',
            }),
        });
        assert.equal(puntPut.status, 200);
        assert.equal(puntPut.data.tipo_fondo, 'Mixt');
    });

    it('CRUD de tirada amb multiselecció de talla i altura_fondo + protecció de claus foranes', async () => {
        assert.ok(created.puntoId && created.ceboId && created.especieId);

        // Validació talla invàlida -> 400
        const badTirada = await api('/api/tiradas', {
            method: 'POST',
            body: JSON.stringify({
                punto_id: created.puntoId,
                cebo_id: created.ceboId,
                especies: [
                    {
                        especie_id: created.especieId,
                        actividad: 'Normal',
                        talla: 'TallaInventada',
                        altura_fondo: 'Fondo',
                    },
                ],
            }),
        });
        assert.equal(badTirada.status, 400);

        // Creació amb multiselecció, modalitat, pes i fase lunar automàtica
        const createRes = await api('/api/tiradas', {
            method: 'POST',
            body: JSON.stringify({
                punto_id: created.puntoId,
                cebo_id: created.ceboId,
                modalidad: 'Fondeig',
                fecha_hora: '2026-12-07T09:15',
                viento_dir: 'NE',
                viento_nudos: 6.5,
                mar_estado: 'Calma',
                marea_estado: 'Pujant',
                cielo_estado: 'Sol',
                peso_total_kg: 2.35,
                notas: `Nota ${TEST_TAG}`,
                especies: [
                    {
                        especie_id: created.especieId,
                        actividad: 'Mucho',
                        talla: ['Mediano', 'Inferior minima'],
                        altura_fondo: 'Medio fondo,Fondo',
                    },
                ],
            }),
        });

        assert.equal(createRes.status, 201);
        created.tiradaId = createRes.data.id;
        assert.equal(createRes.data.modalidad, 'Fondeig');
        assert.equal(createRes.data.peso_total_kg, 2.35);
        assert.ok(createRes.data.fase_lunar && typeof createRes.data.fase_lunar.nom === 'string');
        assert.equal(createRes.data.especies.length, 1);
        // Ordre canònic preservat
        assert.equal(createRes.data.especies[0].talla, 'Inferior minima,Mediano');
        assert.deepEqual(createRes.data.especies[0].tallas, ['Inferior minima', 'Mediano']);
        assert.equal(createRes.data.especies[0].altura_fondo, 'Fondo,Medio fondo');
        assert.deepEqual(createRes.data.especies[0].alturas_fondo, ['Fondo', 'Medio fondo']);

        // Protecció FK: no ha de deixar esborrar un punt o espècie en ús (409)
        const delPuntEnUs = await api(`/api/puntos/${created.puntoId}`, { method: 'DELETE' });
        assert.equal(delPuntEnUs.status, 409);
        const delEspEnUs = await api(`/api/especies/${created.especieId}`, { method: 'DELETE' });
        assert.equal(delEspEnUs.status, 409);

        // Edició (PUT) amb nova combinació de talles
        const updateRes = await api(`/api/tiradas/${created.tiradaId}`, {
            method: 'PUT',
            body: JSON.stringify({
                punto_id: created.puntoId,
                cebo_id: created.ceboId,
                fecha_hora: '2026-12-07T10:00',
                cielo_estado: 'Mig ennuvolat',
                especies: [
                    {
                        especie_id: created.especieId,
                        actividad: 'Normal',
                        talla: 'Grande,Pequeño',
                        altura_fondo: 'Medio fondo',
                    },
                ],
            }),
        });
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.data.especies[0].talla, 'Pequeño,Grande');
        assert.deepEqual(updateRes.data.especies[0].tallas, ['Pequeño', 'Grande']);
        assert.equal(updateRes.data.especies[0].altura_fondo, 'Medio fondo');

        // Estadístiques, resum per punt i Recap responen 200
        const [statsRes, puntResumRes, recapRes] = await Promise.all([
            api('/api/estadistiques'),
            api(`/api/estadistiques/punt/${created.puntoId}`),
            api('/api/estadistiques/recap?any=2026'),
        ]);
        assert.equal(statsRes.status, 200);
        assert.ok(Array.isArray(statsRes.data.per_modalitat));
        assert.ok(Array.isArray(statsRes.data.per_lluna));
        assert.equal(puntResumRes.status, 200);
        assert.equal(puntResumRes.data.total_tirades, 1);
        assert.equal(recapRes.status, 200);
        assert.equal(recapRes.data.any_seleccionat, 2026);
        assert.ok(recapRes.data.destacats);

        // Pujada de foto (1x1 PNG), associació a tirada i esborrat automàtic en eliminar tirada
        const tinyPng =
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=';
        const fotoUp = await api('/api/fotos', {
            method: 'POST',
            body: JSON.stringify({ data_url: tinyPng }),
        });
        assert.equal(fotoUp.status, 201);
        assert.ok(fotoUp.data.filename && fotoUp.data.url);

        const fotoGetOk = await fetch(`${BASE_URL}${fotoUp.data.url}`);
        assert.equal(fotoGetOk.status, 200);

        const attachRes = await api(`/api/tiradas/${created.tiradaId}`, {
            method: 'PUT',
            body: JSON.stringify({
                punto_id: created.puntoId,
                cebo_id: created.ceboId,
                modalidad: 'Jigging',
                foto_archivo: fotoUp.data.filename,
                especies: [
                    {
                        especie_id: created.especieId,
                        actividad: 'Normal',
                        talla: 'Grande',
                        altura_fondo: 'Fondo',
                    },
                ],
            }),
        });
        assert.equal(attachRes.status, 200);
        assert.equal(attachRes.data.foto_archivo, fotoUp.data.filename);

        // Eliminació de la tirada: ha d'esborrar també el fitxer de foto associat
        const delTirada = await api(`/api/tiradas/${created.tiradaId}`, { method: 'DELETE' });
        assert.equal(delTirada.status, 200);
        const getDeleted = await api(`/api/tiradas/${created.tiradaId}`);
        assert.equal(getDeleted.status, 404);
        const fotoGetGone = await fetch(`${BASE_URL}${fotoUp.data.url}`);
        assert.equal(fotoGetGone.status, 404);
        created.tiradaId = null;
    });

    it('POST /api/backup/restore?dry_run=1 valida còpies reals i rebutja payloads invàlids (400)', async () => {
        // 1. Export real + validació dry_run sense modificar la BD
        const backupRes = await api('/api/backup');
        assert.equal(backupRes.status, 200);

        const dryRunRes = await api('/api/backup/restore?dry_run=1', {
            method: 'POST',
            body: JSON.stringify(backupRes.data),
        });
        assert.equal(dryRunRes.status, 200);
        assert.equal(dryRunRes.data.ok, true);
        assert.equal(dryRunRes.data.dry_run, true);
        assert.deepEqual(dryRunRes.data.counts, backupRes.data.counts);

        // 2. App incorrecta -> 400
        const wrongApp = await api('/api/backup/restore?dry_run=1', {
            method: 'POST',
            body: JSON.stringify({ app: 'AltraApp', data: {} }),
        });
        assert.equal(wrongApp.status, 400);

        // 3. Clau forana trencada dins la còpia -> 400
        const brokenFk = await api('/api/backup/restore?dry_run=1', {
            method: 'POST',
            body: JSON.stringify({
                app: 'BitaRec',
                data: {
                    puntos: [],
                    cebos: [],
                    especies: [],
                    tiradas: [{ id: 1, punto_id: 999, cebo_id: 999 }],
                    tirada_especies: [],
                },
            }),
        });
        assert.equal(brokenFk.status, 400);
    });
});
