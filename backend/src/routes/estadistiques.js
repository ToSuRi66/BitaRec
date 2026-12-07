import { Router } from 'express';
import { pool } from '../db.js';
import { VALID_ALTURAS, VALID_TALLAS, handleDbError, parsePositiveInt } from '../utils/validation.js';

const router = Router();

const FRANJA_SQL = `
    CASE
        WHEN (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) >= 330 AND (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) < 510 THEN 'Alba'
        WHEN (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) >= 510 AND (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) < 780 THEN 'Matí'
        WHEN (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) >= 780 AND (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) < 990 THEN 'Migdia'
        WHEN (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) >= 990 AND (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) < 1170 THEN 'Horabaixa'
        WHEN (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) >= 1170 AND (HOUR(t.fecha_hora) * 60 + MINUTE(t.fecha_hora)) < 1290 THEN 'Posta'
        ELSE 'Nit'
    END
`;

// ESTADÍSTIQUES GLOBALS — GET /api/estadistiques
router.get('/', async (_req, res) => {
    try {
        const [
            [resumRows],
            [puntsCountRows],
            [topPunts],
            [topEspecies],
            [topEsquers],
            [natVsArt],
            [perFranja],
            [tallaColumnaRows],
            [perMarea],
            [perVent],
            [perCel],
        ] = await Promise.all([
            pool.query(`
                SELECT
                    COUNT(DISTINCT t.id) AS total_tirades,
                    COUNT(DISTINCT DATE(t.fecha_hora)) AS dies_pesca,
                    COUNT(te.especie_id) AS total_captures,
                    SUM(CASE WHEN FIND_IN_SET('Inferior minima', te.talla) > 0 THEN 1 ELSE 0 END) AS total_sota_minima
                FROM tiradas t
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
            `),
            pool.query('SELECT COUNT(*) AS total_punts FROM puntos'),
            pool.query(`
                SELECT
                    p.id, p.numero_sonda, p.nombre, p.profundidad_m, p.tipo_fondo,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM puntos p
                INNER JOIN tiradas t ON t.punto_id = p.id
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                GROUP BY p.id
                ORDER BY captures DESC, tirades DESC
                LIMIT 6
            `),
            pool.query(`
                SELECT
                    e.id, e.nombre,
                    COUNT(*) AS vegades,
                    SUM(CASE WHEN te.actividad = 'Mucho' THEN 1 ELSE 0 END) AS molt_count,
                    SUM(CASE WHEN FIND_IN_SET('Inferior minima', te.talla) > 0 THEN 1 ELSE 0 END) AS sota_minima_count
                FROM tirada_especies te
                INNER JOIN especies e ON e.id = te.especie_id
                GROUP BY e.id
                ORDER BY vegades DESC, e.nombre ASC
                LIMIT 8
            `),
            pool.query(`
                SELECT
                    c.id, c.nombre, c.es_natural,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM cebos c
                INNER JOIN tiradas t ON t.cebo_id = c.id
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                GROUP BY c.id
                ORDER BY captures DESC, tirades DESC
                LIMIT 6
            `),
            pool.query(`
                SELECT
                    c.es_natural,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM cebos c
                INNER JOIN tiradas t ON t.cebo_id = c.id
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                GROUP BY c.es_natural
            `),
            pool.query(`
                SELECT
                    ${FRANJA_SQL} AS franja,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM tiradas t
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                GROUP BY franja
                ORDER BY captures DESC, tirades DESC
            `),
            pool.query('SELECT talla, altura_fondo FROM tirada_especies'),
            pool.query(`
                SELECT
                    t.marea_estado AS marea,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM tiradas t
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                WHERE t.marea_estado IS NOT NULL AND t.marea_estado <> ''
                GROUP BY t.marea_estado
                ORDER BY captures DESC, tirades DESC
            `),
            pool.query(`
                SELECT
                    t.viento_dir AS vent,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM tiradas t
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                WHERE t.viento_dir IS NOT NULL AND t.viento_dir <> ''
                GROUP BY t.viento_dir
                ORDER BY captures DESC, tirades DESC
                LIMIT 6
            `),
            pool.query(`
                SELECT
                    t.cielo_estado AS cel,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM tiradas t
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                WHERE t.cielo_estado IS NOT NULL AND t.cielo_estado <> ''
                GROUP BY t.cielo_estado
                ORDER BY captures DESC, tirades DESC
            `),
        ]);

        const r = resumRows[0] || {};
        const totalCaptures = Number(r.total_captures || 0);
        const totalSotaMinima = Number(r.total_sota_minima || 0);

        const natSummary = { natural: { tirades: 0, captures: 0 }, artificial: { tirades: 0, captures: 0 } };
        for (const row of natVsArt) {
            const key = row.es_natural ? 'natural' : 'artificial';
            natSummary[key] = {
                tirades: Number(row.tirades || 0),
                captures: Number(row.captures || 0),
            };
        }

        const tallaCounts = new Map(VALID_TALLAS.map((t) => [t, 0]));
        const columnaCounts = new Map(VALID_ALTURAS.map((a) => [a, 0]));

        for (const row of tallaColumnaRows) {
            const tallas = row.talla ? String(row.talla).split(',').map((s) => s.trim()).filter(Boolean) : [];
            for (const t of tallas) {
                if (tallaCounts.has(t)) tallaCounts.set(t, tallaCounts.get(t) + 1);
            }
            const altures = row.altura_fondo
                ? String(row.altura_fondo).split(',').map((s) => s.trim()).filter(Boolean)
                : [];
            for (const a of altures) {
                if (columnaCounts.has(a)) columnaCounts.set(a, columnaCounts.get(a) + 1);
            }
        }

        const perTalla = VALID_TALLAS
            .map((t) => ({ talla: t, total: tallaCounts.get(t) || 0 }))
            .filter((item) => item.total > 0);

        const perColumna = VALID_ALTURAS
            .map((a) => ({ columna: a, total: columnaCounts.get(a) || 0 }))
            .filter((item) => item.total > 0)
            .sort((a, b) => b.total - a.total);

        return res.json({
            resum: {
                total_tirades: Number(r.total_tirades || 0),
                total_punts: Number(puntsCountRows[0]?.total_punts || 0),
                dies_pesca: Number(r.dies_pesca || 0),
                total_captures: totalCaptures,
                total_sota_minima: totalSotaMinima,
                percent_sota_minima: totalCaptures > 0 ? Math.round((totalSotaMinima / totalCaptures) * 100) : 0,
            },
            top_punts: topPunts.map((p) => ({
                ...p,
                profundidad_m: p.profundidad_m === null ? null : Number(p.profundidad_m),
                tirades: Number(p.tirades || 0),
                captures: Number(p.captures || 0),
            })),
            top_especies: topEspecies.map((e) => ({
                ...e,
                vegades: Number(e.vegades || 0),
                molt_count: Number(e.molt_count || 0),
                sota_minima_count: Number(e.sota_minima_count || 0),
            })),
            top_esquers: topEsquers.map((c) => ({
                ...c,
                es_natural: Boolean(c.es_natural),
                tirades: Number(c.tirades || 0),
                captures: Number(c.captures || 0),
            })),
            natural_vs_artificial: natSummary,
            per_franja: perFranja.map((f) => ({
                franja: f.franja,
                tirades: Number(f.tirades || 0),
                captures: Number(f.captures || 0),
            })),
            per_columna: perColumna,
            per_talla: perTalla,
            per_marea: perMarea.map((m) => ({
                marea: m.marea,
                tirades: Number(m.tirades || 0),
                captures: Number(m.captures || 0),
            })),
            per_vent: perVent.map((v) => ({
                vent: v.vent,
                tirades: Number(v.tirades || 0),
                captures: Number(v.captures || 0),
            })),
            per_cel: perCel.map((c) => ({
                cel: c.cel,
                tirades: Number(c.tirades || 0),
                captures: Number(c.captures || 0),
            })),
        });
    } catch (error) {
        return handleDbError(res, error);
    }
});

// MINI-RESUM INTEL·LIGENT D'UN PUNT — GET /api/estadistiques/punt/:id
router.get('/punt/:id', async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID de punt no vàlid' });

    try {
        const [[puntRows], [resumRows], [millorEsquerRows], [millorMareaRows], [millorVentRows], [especiesRows]] =
            await Promise.all([
                pool.query('SELECT id, numero_sonda, nombre, profundidad_m, tipo_fondo FROM puntos WHERE id = ?', [id]),
                pool.query(
                    'SELECT COUNT(*) AS total_tirades, MAX(fecha_hora) AS ultima_tirada FROM tiradas WHERE punto_id = ?',
                    [id]
                ),
                pool.query(
                    `SELECT c.nombre, COUNT(DISTINCT t.id) AS tirades, COUNT(te.especie_id) AS captures
                     FROM tiradas t
                     INNER JOIN cebos c ON c.id = t.cebo_id
                     LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                     WHERE t.punto_id = ?
                     GROUP BY c.id
                     ORDER BY captures DESC, tirades DESC
                     LIMIT 1`,
                    [id]
                ),
                pool.query(
                    `SELECT t.marea_estado AS marea, COUNT(DISTINCT t.id) AS tirades, COUNT(te.especie_id) AS captures
                     FROM tiradas t
                     LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                     WHERE t.punto_id = ? AND t.marea_estado IS NOT NULL AND t.marea_estado <> ''
                     GROUP BY t.marea_estado
                     ORDER BY captures DESC, tirades DESC
                     LIMIT 1`,
                    [id]
                ),
                pool.query(
                    `SELECT t.viento_dir AS vent, COUNT(DISTINCT t.id) AS tirades, COUNT(te.especie_id) AS captures
                     FROM tiradas t
                     LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                     WHERE t.punto_id = ? AND t.viento_dir IS NOT NULL AND t.viento_dir <> ''
                     GROUP BY t.viento_dir
                     ORDER BY captures DESC, tirades DESC
                     LIMIT 1`,
                    [id]
                ),
                pool.query(
                    `SELECT e.nombre, COUNT(*) AS vegades
                     FROM tirada_especies te
                     INNER JOIN tiradas t ON t.id = te.tirada_id
                     INNER JOIN especies e ON e.id = te.especie_id
                     WHERE t.punto_id = ?
                     GROUP BY e.id
                     ORDER BY vegades DESC, e.nombre ASC
                     LIMIT 4`,
                    [id]
                ),
            ]);

        if (puntRows.length === 0) {
            return res.status(404).json({ error: 'Punt de sonda no trobat' });
        }

        const p = puntRows[0];
        const tallaCounts = new Map(VALID_TALLAS.map((t) => [t, 0]));
        const columnaCounts = new Map(VALID_ALTURAS.map((a) => [a, 0]));

        for (const row of tallaColumnaRows) {
            const tallas = row.talla ? String(row.talla).split(',').map((s) => s.trim()).filter(Boolean) : [];
            for (const t of tallas) {
                if (tallaCounts.has(t)) tallaCounts.set(t, tallaCounts.get(t) + 1);
            }
            const altures = row.altura_fondo
                ? String(row.altura_fondo).split(',').map((s) => s.trim()).filter(Boolean)
                : [];
            for (const a of altures) {
                if (columnaCounts.has(a)) columnaCounts.set(a, columnaCounts.get(a) + 1);
            }
        }

        const perTalla = VALID_TALLAS
            .map((t) => ({ talla: t, total: tallaCounts.get(t) || 0 }))
            .filter((item) => item.total > 0);

        const perColumna = VALID_ALTURAS
            .map((a) => ({ columna: a, total: columnaCounts.get(a) || 0 }))
            .filter((item) => item.total > 0)
            .sort((a, b) => b.total - a.total);

        return res.json({
            punt: {
                ...p,
                profundidad_m: p.profundidad_m === null ? null : Number(p.profundidad_m),
            },
            total_tirades: Number(resumRows[0]?.total_tirades || 0),
            ultima_tirada: resumRows[0]?.ultima_tirada || null,
            millor_esquer: millorEsquerRows[0]?.nombre || null,
            millor_marea: millorMareaRows[0]?.marea || null,
            millor_vent: millorVentRows[0]?.vent || null,
            especies_habituals: especiesRows.map((e) => ({
                nombre: e.nombre,
                vegades: Number(e.vegades || 0),
            })),
        });
    } catch (error) {
        return handleDbError(res, error);
    }
});

export default router;
