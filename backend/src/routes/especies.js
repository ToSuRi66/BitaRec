import { Router } from 'express';
import { pool } from '../db.js';
import { handleDbError, parsePositiveInt, parseRequiredString } from '../utils/validation.js';

const router = Router();

// READ ALL — GET /api/especies
router.get('/', async (_req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT id, nombre, creado_en FROM especies ORDER BY nombre ASC'
        );
        return res.json(rows);
    } catch (error) {
        return handleDbError(res, error);
    }
});

// READ ONE — GET /api/especies/:id
router.get('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID d\'espècie no vàlid' });

    try {
        const [rows] = await pool.query(
            'SELECT id, nombre, creado_en FROM especies WHERE id = ?',
            [id]
        );
        if (rows.length === 0) return res.status(404).json({ error: 'Espècie no trobada' });
        return res.json(rows[0]);
    } catch (error) {
        return handleDbError(res, error);
    }
});

// CREATE — POST /api/especies
router.post('/', async (req, res) => {
    const nombre = parseRequiredString(req.body?.nombre, 60);
    if (!nombre.ok) return res.status(400).json({ error: `nombre: ${nombre.error}` });

    try {
        const [result] = await pool.query(
            'INSERT INTO especies (nombre) VALUES (?)',
            [nombre.value]
        );
        const [rows] = await pool.query(
            'SELECT id, nombre, creado_en FROM especies WHERE id = ?',
            [result.insertId]
        );
        return res.status(201).json(rows[0]);
    } catch (error) {
        return handleDbError(res, error, {
            duplicate: `Ja existeix una espècie anomenada "${nombre.value}"`,
        });
    }
});

// UPDATE — PUT /api/especies/:id
router.put('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID d\'espècie no vàlid' });

    const nombre = parseRequiredString(req.body?.nombre, 60);
    if (!nombre.ok) return res.status(400).json({ error: `nombre: ${nombre.error}` });

    try {
        const [result] = await pool.query(
            'UPDATE especies SET nombre = ? WHERE id = ?',
            [nombre.value, id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Espècie no trobada' });

        const [rows] = await pool.query(
            'SELECT id, nombre, creado_en FROM especies WHERE id = ?',
            [id]
        );
        return res.json(rows[0]);
    } catch (error) {
        return handleDbError(res, error, {
            duplicate: `Ja existeix una espècie anomenada "${nombre.value}"`,
        });
    }
});

// DELETE — DELETE /api/especies/:id
router.delete('/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID d\'espècie no vàlid' });

    try {
        const [result] = await pool.query('DELETE FROM especies WHERE id = ?', [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Espècie no trobada' });
        return res.json({ ok: true, id });
    } catch (error) {
        return handleDbError(res, error, {
            inUse: 'No es pot eliminar aquesta espècie perquè està registrada en alguna tirada',
        });
    }
});

export default router;
