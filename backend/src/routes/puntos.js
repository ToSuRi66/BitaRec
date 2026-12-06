import { Router } from 'express';
import { pool } from '../db.js';
import {
    handleDbError,
    parseOptionalNumber,
    parseOptionalString,
    parsePositiveInt,
    parseRequiredNumber,
} from '../utils/validation.js';

const router = Router();

function formatPunto(row) {
    return {
        ...row,
        nombre: row.nombre ?? null,
        latitud: Number(row.latitud),
        longitud: Number(row.longitud),
        profundidad_m: row.profundidad_m === null ? null : Number(row.profundidad_m),
        tipo_fondo: row.tipo_fondo ?? null,
    };
}

function validatePuntoPayload(body) {
    const numeroSonda = parseRequiredNumber(body?.numero_sonda, { min: 1, max: 999999, integer: true });
    if (!numeroSonda.ok) return { error: `numero_sonda: ${numeroSonda.error}` };

    const nombre = parseOptionalString(body?.nombre, 80);
    if (!nombre.ok) return { error: `nombre: ${nombre.error}` };

    const latitud = parseRequiredNumber(body?.latitud, { min: -90, max: 90 });
    if (!latitud.ok) return { error: `latitud: ${latitud.error}` };

    const longitud = parseRequiredNumber(body?.longitud, { min: -180, max: 180 });
    if (!longitud.ok) return { error: `longitud: ${longitud.error}` };

    const profundidad = parseOptionalNumber(body?.profundidad_m, { min: 0, max: 9999.9 });
    if (!profundidad.ok) return { error: `profundidad_m: ${profundidad.error}` };

    const tipoFondo = parseOptionalString(body?.tipo_fondo, 30);
    if (!tipoFondo.ok) return { error: `tipo_fondo: ${tipoFondo.error}` };

    return {
        data: {
            numero_sonda: numeroSonda.value,
            nombre: nombre.value,
            latitud: latitud.value,
            longitud: longitud.value,
            profundidad_m: profundidad.value,
            tipo_fondo: tipoFondo.value,
        },
    };
}

const SELECT_PUNTO_COLS = 'id, numero_sonda, nombre, latitud, longitud, profundidad_m, tipo_fondo, creado_en';

// READ ALL — GET /api/puntos
router.get('/', async (_req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT ${SELECT_PUNTO_COLS} FROM puntos ORDER BY numero_sonda ASC`
        );
        return res.json(rows.map(formatPunto));
    } catch (error) {
        return handleDbError(res, error);
    }
});

// READ ONE — GET /api/puntos/:id
router.get('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de punt no vàlid' });

    try {
        const [rows] = await pool.query(
            `SELECT ${SELECT_PUNTO_COLS} FROM puntos WHERE id = ?`,
            [id]
        );
        if (rows.length === 0) return res.status(404).json({ error: 'Punt de sonda no trobat' });
        return res.json(formatPunto(rows[0]));
    } catch (error) {
        return handleDbError(res, error);
    }
});

// CREATE — POST /api/puntos
router.post('/', async (req, res) => {
    const { data, error } = validatePuntoPayload(req.body);
    if (error) return res.status(400).json({ error });

    try {
        const [result] = await pool.query(
            `INSERT INTO puntos (numero_sonda, nombre, latitud, longitud, profundidad_m, tipo_fondo)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [data.numero_sonda, data.nombre, data.latitud, data.longitud, data.profundidad_m, data.tipo_fondo]
        );
        const [rows] = await pool.query(
            `SELECT ${SELECT_PUNTO_COLS} FROM puntos WHERE id = ?`,
            [result.insertId]
        );
        return res.status(201).json(formatPunto(rows[0]));
    } catch (err) {
        return handleDbError(res, err, {
            duplicate: `Ja existeix un punt amb el número de sonda ${data.numero_sonda}`,
        });
    }
});

// UPDATE — PUT /api/puntos/:id
router.put('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de punt no vàlid' });

    const { data, error } = validatePuntoPayload(req.body);
    if (error) return res.status(400).json({ error });

    try {
        const [result] = await pool.query(
            `UPDATE puntos
             SET numero_sonda = ?, nombre = ?, latitud = ?, longitud = ?, profundidad_m = ?, tipo_fondo = ?
             WHERE id = ?`,
            [data.numero_sonda, data.nombre, data.latitud, data.longitud, data.profundidad_m, data.tipo_fondo, id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Punt de sonda no trobat' });

        const [rows] = await pool.query(
            `SELECT ${SELECT_PUNTO_COLS} FROM puntos WHERE id = ?`,
            [id]
        );
        return res.json(formatPunto(rows[0]));
    } catch (err) {
        return handleDbError(res, err, {
            duplicate: `Ja existeix un punt amb el número de sonda ${data.numero_sonda}`,
        });
    }
});

// DELETE — DELETE /api/puntos/:id
router.delete('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de punt no vàlid' });

    try {
        const [result] = await pool.query('DELETE FROM puntos WHERE id = ?', [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Punt de sonda no trobat' });
        return res.json({ ok: true, id });
    } catch (err) {
        return handleDbError(res, err, {
            inUse: 'No es pot eliminar aquest punt perquè té tirades registrades',
        });
    }
});

export default router;
