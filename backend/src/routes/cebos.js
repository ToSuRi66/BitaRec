import { Router } from 'express';
import { pool } from '../db.js';
import { handleDbError, parsePositiveInt, parseRequiredString } from '../utils/validation.js';

const router = Router();

// READ ALL — GET /api/cebos
router.get('/', async (_req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT id, nombre, es_natural, creado_en FROM cebos ORDER BY nombre ASC'
        );
        const data = rows.map((row) => ({ ...row, es_natural: Boolean(row.es_natural) }));
        return res.json(data);
    } catch (error) {
        return handleDbError(res, error);
    }
});

// READ ONE — GET /api/cebos/:id
router.get('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de cebo no vàlid' });

    try {
        const [rows] = await pool.query(
            'SELECT id, nombre, es_natural, creado_en FROM cebos WHERE id = ?',
            [id]
        );
        if (rows.length === 0) return res.status(404).json({ error: 'Cebo no trobat' });
        return res.json({ ...rows[0], es_natural: Boolean(rows[0].es_natural) });
    } catch (error) {
        return handleDbError(res, error);
    }
});

// CREATE — POST /api/cebos
router.post('/', async (req, res) => {
    const nombre = parseRequiredString(req.body?.nombre, 60);
    if (!nombre.ok) return res.status(400).json({ error: `nombre: ${nombre.error}` });

    const esNatural = req.body?.es_natural === undefined ? true : Boolean(req.body.es_natural);

    try {
        const [result] = await pool.query(
            'INSERT INTO cebos (nombre, es_natural) VALUES (?, ?)',
            [nombre.value, esNatural]
        );
        const [rows] = await pool.query(
            'SELECT id, nombre, es_natural, creado_en FROM cebos WHERE id = ?',
            [result.insertId]
        );
        return res.status(201).json({ ...rows[0], es_natural: Boolean(rows[0].es_natural) });
    } catch (error) {
        return handleDbError(res, error, {
            duplicate: `Ja existeix un cebo anomenat "${nombre.value}"`,
        });
    }
});

// UPDATE — PUT /api/cebos/:id
router.put('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de cebo no vàlid' });

    const nombre = parseRequiredString(req.body?.nombre, 60);
    if (!nombre.ok) return res.status(400).json({ error: `nombre: ${nombre.error}` });

    const esNatural = req.body?.es_natural === undefined ? true : Boolean(req.body.es_natural);

    try {
        const [result] = await pool.query(
            'UPDATE cebos SET nombre = ?, es_natural = ? WHERE id = ?',
            [nombre.value, esNatural, id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Cebo no trobat' });

        const [rows] = await pool.query(
            'SELECT id, nombre, es_natural, creado_en FROM cebos WHERE id = ?',
            [id]
        );
        return res.json({ ...rows[0], es_natural: Boolean(rows[0].es_natural) });
    } catch (error) {
        return handleDbError(res, error, {
            duplicate: `Ja existeix un cebo anomenat "${nombre.value}"`,
        });
    }
});

// DELETE — DELETE /api/cebos/:id
router.delete('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de cebo no vàlid' });

    try {
        const [result] = await pool.query('DELETE FROM cebos WHERE id = ?', [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Cebo no trobat' });
        return res.json({ ok: true, id });
    } catch (error) {
        return handleDbError(res, error, {
            inUse: 'No es pot eliminar aquest cebo perquè està associat a alguna tirada',
        });
    }
});

export default router;
