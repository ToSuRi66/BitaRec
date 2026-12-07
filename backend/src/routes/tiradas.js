import { Router } from 'express';
import { pool } from '../db.js';
import { calcularFaseLunar } from '../utils/luna.js';
import {
    VALID_ACTIVIDADES,
    VALID_ALTURAS,
    VALID_TALLAS,
    handleDbError,
    parseMultiEnum,
    parseOptionalNumber,
    parseOptionalString,
    parsePositiveInt,
} from '../utils/validation.js';
import { deletePhotoFileSafe, isValidPhotoFilename } from './fotos.js';

const router = Router();

function formatTirada(row, especies = []) {
    return {
        id: row.id,
        punto_id: row.punto_id,
        numero_sonda: row.numero_sonda,
        punto_nombre: row.punto_nombre ?? null,
        punto_tipo_fondo: row.punto_tipo_fondo ?? null,
        profundidad_m: row.profundidad_m === null ? null : Number(row.profundidad_m),
        cebo_id: row.cebo_id,
        cebo_nombre: row.cebo_nombre,
        cebo_es_natural: Boolean(row.cebo_es_natural),
        modalidad: row.modalidad ?? null,
        fecha_hora: row.fecha_hora,
        fase_lunar: calcularFaseLunar(row.fecha_hora),
        rumbo_grados: row.rumbo_grados === null ? null : Number(row.rumbo_grados),
        velocidad_nudos: row.velocidad_nudos === null ? null : Number(row.velocidad_nudos),
        viento_dir: row.viento_dir,
        viento_nudos: row.viento_nudos === null ? null : Number(row.viento_nudos),
        mar_estado: row.mar_estado,
        marea_estado: row.marea_estado,
        cielo_estado: row.cielo_estado ?? null,
        peso_total_kg: row.peso_total_kg === null ? null : Number(row.peso_total_kg),
        notas: row.notas,
        foto_archivo: row.foto_archivo ?? null,
        foto_url: row.foto_archivo ? `/api/fotos/${row.foto_archivo}` : null,
        especies,
    };
}

function normalizeEspeciesPayload(body) {
    // Admet un array `especies: [{ especie_id, actividad, talla, altura_fondo }]`
    // o bé una sola espècie al nivell superior (`especie_id`, `actividad`, `talla`, `altura_fondo`).
    let rawList = [];

    if (Array.isArray(body?.especies)) {
        rawList = body.especies;
    } else if (body?.especie_id !== undefined && body?.especie_id !== null && body?.especie_id !== '') {
        rawList = [
            {
                especie_id: body.especie_id,
                actividad: body.actividad,
                talla: body.talla,
                altura_fondo: body.altura_fondo,
            },
        ];
    }

    const seen = new Set();
    const cleaned = [];

    for (const item of rawList) {
        const especieId = parsePositiveInt(item?.especie_id);
        if (!especieId) {
            return { error: 'Cada espècie ha de tenir un especie_id vàlid' };
        }
        if (seen.has(especieId)) {
            return { error: 'No es pot repetir la mateixa espècie dins la mateixa tirada' };
        }
        seen.add(especieId);

        const actividad = item?.actividad || 'Normal';
        if (!VALID_ACTIVIDADES.includes(actividad)) {
            return { error: `actividad ha de ser un de: ${VALID_ACTIVIDADES.join(', ')}` };
        }

        const tallaParsed = parseMultiEnum(item?.talla, VALID_TALLAS, 'Mediano');
        if (!tallaParsed.ok) {
            return { error: `talla: ${tallaParsed.error}` };
        }

        const alturaParsed = parseMultiEnum(item?.altura_fondo, VALID_ALTURAS, 'Fondo');
        if (!alturaParsed.ok) {
            return { error: `altura_fondo: ${alturaParsed.error}` };
        }

        cleaned.push({
            especie_id: especieId,
            actividad,
            talla: tallaParsed.value,
            altura_fondo: alturaParsed.value,
        });
    }

    return { data: cleaned };
}

function parseOptionalDateTime(value) {
    if (value === undefined || value === null || value === '') {
        return { ok: true, value: null };
    }
    const str = String(value).trim();
    // Accepta 'YYYY-MM-DDTHH:mm', 'YYYY-MM-DDTHH:mm:ss' o 'YYYY-MM-DD HH:mm(:ss)'
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) {
        return { ok: false, error: 'Format de data i hora no vàlid (usa YYYY-MM-DDTHH:mm)' };
    }
    const [, y, m, d, hh, mm, ss = '00'] = match;
    const year = Number(y);
    const month = Number(m);
    const day = Number(d);
    const hour = Number(hh);
    const minute = Number(mm);
    const second = Number(ss);

    const check = new Date(year, month - 1, day, hour, minute, second);
    if (
        check.getFullYear() !== year ||
        check.getMonth() !== month - 1 ||
        check.getDate() !== day ||
        check.getHours() !== hour ||
        check.getMinutes() !== minute ||
        check.getSeconds() !== second
    ) {
        return { ok: false, error: 'Data o hora fora de rang' };
    }

    return { ok: true, value: `${y}-${m}-${d} ${hh}:${mm}:${ss}` };
}

function validateTiradaPayload(body) {
    const puntoId = parsePositiveInt(body?.punto_id);
    if (!puntoId) return { error: 'punto_id: ha de ser un ID vàlid' };

    const ceboId = parsePositiveInt(body?.cebo_id);
    if (!ceboId) return { error: 'cebo_id: ha de ser un ID vàlid' };

    const modalidad = parseOptionalString(body?.modalidad, 30);
    if (!modalidad.ok) return { error: `modalidad: ${modalidad.error}` };

    const fechaHora = parseOptionalDateTime(body?.fecha_hora);
    if (!fechaHora.ok) return { error: `fecha_hora: ${fechaHora.error}` };

    const rumbo = parseOptionalNumber(body?.rumbo_grados, { min: 0, max: 360, integer: true });
    if (!rumbo.ok) return { error: `rumbo_grados: ${rumbo.error}` };

    const velocidad = parseOptionalNumber(body?.velocidad_nudos, { min: 0, max: 99.9 });
    if (!velocidad.ok) return { error: `velocidad_nudos: ${velocidad.error}` };

    const vientoDir = parseOptionalString(body?.viento_dir, 30);
    if (!vientoDir.ok) return { error: `viento_dir: ${vientoDir.error}` };

    const vientoNudos = parseOptionalNumber(body?.viento_nudos, { min: 0, max: 99.9 });
    if (!vientoNudos.ok) return { error: `viento_nudos: ${vientoNudos.error}` };

    const marEstado = parseOptionalString(body?.mar_estado, 30);
    if (!marEstado.ok) return { error: `mar_estado: ${marEstado.error}` };

    const mareaEstado = parseOptionalString(body?.marea_estado, 20);
    if (!mareaEstado.ok) return { error: `marea_estado: ${mareaEstado.error}` };

    const cieloEstado = parseOptionalString(body?.cielo_estado, 30);
    if (!cieloEstado.ok) return { error: `cielo_estado: ${cieloEstado.error}` };

    const pesoTotal = parseOptionalNumber(body?.peso_total_kg, { min: 0, max: 999.99 });
    if (!pesoTotal.ok) return { error: `peso_total_kg: ${pesoTotal.error}` };

    const notas = parseOptionalString(body?.notas, 2000);
    if (!notas.ok) return { error: `notas: ${notas.error}` };

    const fotoRaw = parseOptionalString(body?.foto_archivo, 120);
    if (!fotoRaw.ok) return { error: `foto_archivo: ${fotoRaw.error}` };
    if (fotoRaw.value !== null && !isValidPhotoFilename(fotoRaw.value)) {
        return { error: 'foto_archivo: nom de fitxer de foto no vàlid' };
    }

    const especies = normalizeEspeciesPayload(body);
    if (especies.error) return { error: especies.error };

    return {
        data: {
            punto_id: puntoId,
            cebo_id: ceboId,
            modalidad: modalidad.value,
            fecha_hora: fechaHora.value,
            rumbo_grados: rumbo.value,
            velocidad_nudos: velocidad.value,
            viento_dir: vientoDir.value,
            viento_nudos: vientoNudos.value,
            mar_estado: marEstado.value,
            marea_estado: mareaEstado.value,
            cielo_estado: cieloEstado.value,
            peso_total_kg: pesoTotal.value,
            notas: notas.value,
            foto_archivo: fotoRaw.value,
            especies: especies.data,
        },
    };
}

async function fetchEspeciesByTiradaIds(executor, tiradaIds) {
    const map = new Map();
    if (tiradaIds.length === 0) return map;

    const placeholders = tiradaIds.map(() => '?').join(', ');
    const [rows] = await executor.query(
        `SELECT te.tirada_id, te.especie_id, e.nombre AS especie_nombre,
                te.actividad, te.talla, te.altura_fondo
         FROM tirada_especies te
         INNER JOIN especies e ON e.id = te.especie_id
         WHERE te.tirada_id IN (${placeholders})
         ORDER BY e.nombre ASC`,
        tiradaIds
    );

    for (const row of rows) {
        if (!map.has(row.tirada_id)) map.set(row.tirada_id, []);
        const tallas = row.talla ? String(row.talla).split(',').filter(Boolean) : [];
        const alturasFondo = row.altura_fondo ? String(row.altura_fondo).split(',').filter(Boolean) : [];
        map.get(row.tirada_id).push({
            especie_id: row.especie_id,
            especie_nombre: row.especie_nombre,
            actividad: row.actividad,
            talla: row.talla,
            tallas,
            altura_fondo: row.altura_fondo,
            alturas_fondo: alturasFondo,
        });
    }

    return map;
}

async function fetchTiradaById(executor, id) {
    const [rows] = await executor.query(
        `SELECT t.*, p.numero_sonda, p.nombre AS punto_nombre, p.tipo_fondo AS punto_tipo_fondo, p.profundidad_m,
                c.nombre AS cebo_nombre, c.es_natural AS cebo_es_natural
         FROM tiradas t
         INNER JOIN puntos p ON p.id = t.punto_id
         INNER JOIN cebos c ON c.id = t.cebo_id
         WHERE t.id = ?`,
        [id]
    );
    if (rows.length === 0) return null;

    const especiesMap = await fetchEspeciesByTiradaIds(executor, [id]);
    return formatTirada(rows[0], especiesMap.get(id) || []);
}

// READ ALL — GET /api/tiradas (amb filtres opcionals: punto_id, cebo_id, especie_id, limit)
router.get('/', async (req, res) => {
    const conditions = [];
    const params = [];

    if (req.query.punto_id !== undefined) {
        const puntoId = parsePositiveInt(req.query.punto_id);
        if (!puntoId) return res.status(400).json({ error: 'Filtre punto_id no vàlid' });
        conditions.push('t.punto_id = ?');
        params.push(puntoId);
    }

    if (req.query.cebo_id !== undefined) {
        const ceboId = parsePositiveInt(req.query.cebo_id);
        if (!ceboId) return res.status(400).json({ error: 'Filtre cebo_id no vàlid' });
        conditions.push('t.cebo_id = ?');
        params.push(ceboId);
    }

    if (req.query.especie_id !== undefined) {
        const especieId = parsePositiveInt(req.query.especie_id);
        if (!especieId) return res.status(400).json({ error: 'Filtre especie_id no vàlid' });
        conditions.push(
            'EXISTS (SELECT 1 FROM tirada_especies te WHERE te.tirada_id = t.id AND te.especie_id = ?)'
        );
        params.push(especieId);
    }

    if (req.query.modalidad !== undefined && String(req.query.modalidad).trim() !== '') {
        conditions.push('t.modalidad = ?');
        params.push(String(req.query.modalidad).trim().slice(0, 30));
    }

    let limit = 100;
    if (req.query.limit !== undefined) {
        const parsedLimit = parsePositiveInt(req.query.limit);
        if (!parsedLimit || parsedLimit > 500) {
            return res.status(400).json({ error: 'limit ha de ser un enter entre 1 i 500' });
        }
        limit = parsedLimit;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    try {
        const [rows] = await pool.query(
            `SELECT t.*, p.numero_sonda, p.nombre AS punto_nombre, p.tipo_fondo AS punto_tipo_fondo, p.profundidad_m,
                    c.nombre AS cebo_nombre, c.es_natural AS cebo_es_natural
             FROM tiradas t
             INNER JOIN puntos p ON p.id = t.punto_id
             INNER JOIN cebos c ON c.id = t.cebo_id
             ${whereClause}
             ORDER BY t.fecha_hora DESC, t.id DESC
             LIMIT ?`,
            [...params, limit]
        );

        const ids = rows.map((r) => r.id);
        const especiesMap = await fetchEspeciesByTiradaIds(pool, ids);
        const data = rows.map((row) => formatTirada(row, especiesMap.get(row.id) || []));

        return res.json(data);
    } catch (error) {
        return handleDbError(res, error);
    }
});

// READ ONE — GET /api/tiradas/:id
router.get('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de tirada no vàlid' });

    try {
        const tirada = await fetchTiradaById(pool, id);
        if (!tirada) return res.status(404).json({ error: 'Tirada no trobada' });
        return res.json(tirada);
    } catch (error) {
        return handleDbError(res, error);
    }
});

// CREATE — POST /api/tiradas (amb transacció SQL per tiradas + tirada_especies)
router.post('/', async (req, res) => {
    const { data, error } = validateTiradaPayload(req.body);
    if (error) return res.status(400).json({ error });

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [result] = await conn.query(
            `INSERT INTO tiradas (
                punto_id, cebo_id, modalidad, fecha_hora, rumbo_grados, velocidad_nudos,
                viento_dir, viento_nudos, mar_estado, marea_estado,
                cielo_estado, peso_total_kg, notas, foto_archivo
            ) VALUES (?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                data.punto_id,
                data.cebo_id,
                data.modalidad,
                data.fecha_hora,
                data.rumbo_grados,
                data.velocidad_nudos,
                data.viento_dir,
                data.viento_nudos,
                data.mar_estado,
                data.marea_estado,
                data.cielo_estado,
                data.peso_total_kg,
                data.notas,
                data.foto_archivo,
            ]
        );

        const tiradaId = result.insertId;

        for (const esp of data.especies) {
            await conn.query(
                `INSERT INTO tirada_especies (tirada_id, especie_id, actividad, talla, altura_fondo)
                 VALUES (?, ?, ?, ?, ?)`,
                [tiradaId, esp.especie_id, esp.actividad, esp.talla, esp.altura_fondo]
            );
        }

        await conn.commit();

        const created = await fetchTiradaById(pool, tiradaId);
        return res.status(201).json(created);
    } catch (err) {
        await conn.rollback();
        return handleDbError(res, err, {
            foreignKey: 'El punt, el cebo o alguna espècie indicada no existeix a la base de dades',
        });
    } finally {
        conn.release();
    }
});

// UPDATE — PUT /api/tiradas/:id (amb transacció SQL)
router.put('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de tirada no vàlid' });

    const { data, error } = validateTiradaPayload(req.body);
    if (error) return res.status(400).json({ error });

    const conn = await pool.getConnection();
    let oldFoto = null;
    try {
        await conn.beginTransaction();

        const [existingRows] = await conn.query('SELECT foto_archivo FROM tiradas WHERE id = ?', [id]);
        if (existingRows.length === 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Tirada no trobada' });
        }
        oldFoto = existingRows[0].foto_archivo || null;

        await conn.query(
            `UPDATE tiradas
             SET punto_id = ?, cebo_id = ?, modalidad = ?, fecha_hora = COALESCE(?, fecha_hora),
                 rumbo_grados = ?, velocidad_nudos = ?,
                 viento_dir = ?, viento_nudos = ?, mar_estado = ?, marea_estado = ?,
                 cielo_estado = ?, peso_total_kg = ?, notas = ?, foto_archivo = ?
             WHERE id = ?`,
            [
                data.punto_id,
                data.cebo_id,
                data.modalidad,
                data.fecha_hora,
                data.rumbo_grados,
                data.velocidad_nudos,
                data.viento_dir,
                data.viento_nudos,
                data.mar_estado,
                data.marea_estado,
                data.cielo_estado,
                data.peso_total_kg,
                data.notas,
                data.foto_archivo,
                id,
            ]
        );

        await conn.query('DELETE FROM tirada_especies WHERE tirada_id = ?', [id]);

        for (const esp of data.especies) {
            await conn.query(
                `INSERT INTO tirada_especies (tirada_id, especie_id, actividad, talla, altura_fondo)
                 VALUES (?, ?, ?, ?, ?)`,
                [id, esp.especie_id, esp.actividad, esp.talla, esp.altura_fondo]
            );
        }

        await conn.commit();

        if (oldFoto && oldFoto !== data.foto_archivo) {
            await deletePhotoFileSafe(oldFoto);
        }

        const updated = await fetchTiradaById(pool, id);
        return res.json(updated);
    } catch (err) {
        await conn.rollback();
        return handleDbError(res, err, {
            foreignKey: 'El punt, el cebo o alguna espècie indicada no existeix a la base de dades',
        });
    } finally {
        conn.release();
    }
});

// DELETE — DELETE /api/tiradas/:id (ON DELETE CASCADE neteja tirada_especies)
router.delete('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de tirada no vàlid' });

    try {
        const [existing] = await pool.query('SELECT foto_archivo FROM tiradas WHERE id = ?', [id]);
        if (existing.length === 0) return res.status(404).json({ error: 'Tirada no trobada' });

        await pool.query('DELETE FROM tiradas WHERE id = ?', [id]);
        if (existing[0].foto_archivo) {
            await deletePhotoFileSafe(existing[0].foto_archivo);
        }
        return res.json({ ok: true, id });
    } catch (error) {
        return handleDbError(res, error);
    }
});

export default router;
