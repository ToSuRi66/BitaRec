import { Router } from 'express';
import { pool } from '../db.js';
import { calcularFaseLunar } from '../utils/luna.js';
import { VALID_ALTURAS, VALID_TALLAS, handleDbError, parsePositiveInt } from '../utils/validation.js';

const router = Router();

const MESOS_CA = [
    'Gener',
    'Febrer',
    'Març',
    'Abril',
    'Maig',
    'Juny',
    'Juliol',
    'Agost',
    'Setembre',
    'Octubre',
    'Novembre',
    'Desembre',
];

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

function calcularFranjaJs(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return 'Nit';
    const mins = d.getHours() * 60 + d.getMinutes();
    if (mins >= 330 && mins < 510) return 'Alba';
    if (mins >= 510 && mins < 780) return 'Matí';
    if (mins >= 780 && mins < 990) return 'Migdia';
    if (mins >= 990 && mins < 1170) return 'Horabaixa';
    if (mins >= 1170 && mins < 1290) return 'Posta';
    return 'Nit';
}

// ESTADÍSTIQUES GLOBALS — GET /api/estadistiques
router.get('/', async (_req, res) => {
    try {
        const [
            [resumRows],
            [pesRows],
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
            [perModalitat],
            [tiradesLlunaRows],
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
            pool.query('SELECT COALESCE(SUM(peso_total_kg), 0) AS pes_total_kg FROM tiradas'),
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
            pool.query(`
                SELECT
                    t.modalidad AS modalitat,
                    COUNT(DISTINCT t.id) AS tirades,
                    COUNT(te.especie_id) AS captures
                FROM tiradas t
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                WHERE t.modalidad IS NOT NULL AND t.modalidad <> ''
                GROUP BY t.modalidad
                ORDER BY captures DESC, tirades DESC
            `),
            pool.query(`
                SELECT
                    t.id, t.fecha_hora, COUNT(te.especie_id) AS captures
                FROM tiradas t
                LEFT JOIN tirada_especies te ON te.tirada_id = t.id
                GROUP BY t.id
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

        const llunaMap = new Map();
        for (const row of tiradesLlunaRows) {
            const lluna = calcularFaseLunar(row.fecha_hora);
            if (!lluna) continue;
            const prev = llunaMap.get(lluna.nom) || { nom: lluna.nom, emoji: lluna.emoji, tirades: 0, captures: 0 };
            prev.tirades += 1;
            prev.captures += Number(row.captures || 0);
            llunaMap.set(lluna.nom, prev);
        }
        const perLluna = Array.from(llunaMap.values()).sort(
            (a, b) => b.captures - a.captures || b.tirades - a.tirades
        );

        return res.json({
            resum: {
                total_tirades: Number(r.total_tirades || 0),
                total_punts: Number(puntsCountRows[0]?.total_punts || 0),
                dies_pesca: Number(r.dies_pesca || 0),
                total_captures: totalCaptures,
                pes_total_kg: Number(Number(pesRows[0]?.pes_total_kg || 0).toFixed(2)),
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
            per_modalitat: perModalitat.map((m) => ({
                modalitat: m.modalitat,
                tirades: Number(m.tirades || 0),
                captures: Number(m.captures || 0),
            })),
            per_lluna: perLluna,
        });
    } catch (error) {
        return handleDbError(res, error);
    }
});

// RECAP DE TEMPORADA / ANUAL — GET /api/estadistiques/recap?any=2026 (o ?any=tots)
router.get('/recap', async (req, res) => {
    const anyParam = req.query.any !== undefined ? String(req.query.any).trim() : 'tots';
    let anyFilter = null;
    if (anyParam && anyParam.toLowerCase() !== 'tots') {
        const parsedAny = Number(anyParam);
        if (!Number.isInteger(parsedAny) || parsedAny < 2000 || parsedAny > 2100) {
            return res.status(400).json({ error: 'Paràmetre any no vàlid' });
        }
        anyFilter = parsedAny;
    }

    try {
        const [[anysRows], [tiradesRows]] = await Promise.all([
            pool.query('SELECT DISTINCT YEAR(fecha_hora) AS any_num FROM tiradas ORDER BY any_num DESC'),
            pool.query(
                `SELECT t.id, t.punto_id, p.numero_sonda, p.nombre AS punto_nombre,
                        t.cebo_id, c.nombre AS cebo_nombre, c.es_natural AS cebo_es_natural,
                        t.modalidad, t.fecha_hora, t.peso_total_kg, t.foto_archivo
                 FROM tiradas t
                 INNER JOIN puntos p ON p.id = t.punto_id
                 INNER JOIN cebos c ON c.id = t.cebo_id
                 ${anyFilter ? 'WHERE YEAR(t.fecha_hora) = ?' : ''}
                 ORDER BY t.fecha_hora DESC, t.id DESC`,
                anyFilter ? [anyFilter] : []
            ),
        ]);

        const anysDisponibles = anysRows.map((r) => Number(r.any_num)).filter(Number.isFinite);
        const tiradaIds = tiradesRows.map((t) => t.id);

        let teRows = [];
        if (tiradaIds.length > 0) {
            const placeholders = tiradaIds.map(() => '?').join(', ');
            const [rows] = await pool.query(
                `SELECT te.tirada_id, te.especie_id, e.nombre AS especie_nombre, te.talla
                 FROM tirada_especies te
                 INNER JOIN especies e ON e.id = te.especie_id
                 WHERE te.tirada_id IN (${placeholders})`,
                tiradaIds
            );
            teRows = rows;
        }

        const especiesPerTirada = new Map();
        const especieCounts = new Map();
        let totalCaptures = 0;
        let totalSotaMinima = 0;

        for (const te of teRows) {
            totalCaptures += 1;
            const tallas = te.talla ? String(te.talla).split(',').map((s) => s.trim()) : [];
            if (tallas.includes('Inferior minima')) totalSotaMinima += 1;

            if (!especiesPerTirada.has(te.tirada_id)) especiesPerTirada.set(te.tirada_id, []);
            especiesPerTirada.get(te.tirada_id).push(te.especie_nombre);

            const prev = especieCounts.get(te.especie_id) || {
                id: te.especie_id,
                nombre: te.especie_nombre,
                vegades: 0,
            };
            prev.vegades += 1;
            especieCounts.set(te.especie_id, prev);
        }

        const diesSet = new Set();
        const puntsMap = new Map();
        const esquersMap = new Map();
        const modalitatsMap = new Map();
        const llunesMap = new Map();
        const mesosMap = new Map();
        const frangesMap = new Map();
        const diesMap = new Map();
        const fotos = [];
        let pesTotalKg = 0;

        for (const t of tiradesRows) {
            const caps = (especiesPerTirada.get(t.id) || []).length;
            const pes = t.peso_total_kg !== null ? Number(t.peso_total_kg) : 0;
            pesTotalKg += pes;

            const d = new Date(t.fecha_hora);
            const diaIso = !Number.isNaN(d.getTime())
                ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                : null;
            if (diaIso) {
                diesSet.add(diaIso);
                const prevDia = diesMap.get(diaIso) || { data: diaIso, tirades: 0, captures: 0, pes_kg: 0 };
                prevDia.tirades += 1;
                prevDia.captures += caps;
                prevDia.pes_kg = Number((prevDia.pes_kg + pes).toFixed(2));
                diesMap.set(diaIso, prevDia);
            }

            if (!Number.isNaN(d.getTime())) {
                const mesIdx = d.getMonth();
                const prevMes = mesosMap.get(mesIdx) || {
                    mes: mesIdx + 1,
                    nom_mes: MESOS_CA[mesIdx],
                    tirades: 0,
                    captures: 0,
                };
                prevMes.tirades += 1;
                prevMes.captures += caps;
                mesosMap.set(mesIdx, prevMes);
            }

            const franja = calcularFranjaJs(t.fecha_hora);
            const prevFranja = frangesMap.get(franja) || { franja, tirades: 0, captures: 0 };
            prevFranja.tirades += 1;
            prevFranja.captures += caps;
            frangesMap.set(franja, prevFranja);

            const prevPunt = puntsMap.get(t.punto_id) || {
                id: t.punto_id,
                numero_sonda: t.numero_sonda,
                nombre: t.punto_nombre || null,
                tirades: 0,
                captures: 0,
            };
            prevPunt.tirades += 1;
            prevPunt.captures += caps;
            puntsMap.set(t.punto_id, prevPunt);

            const prevEsquer = esquersMap.get(t.cebo_id) || {
                id: t.cebo_id,
                nombre: t.cebo_nombre,
                es_natural: Boolean(t.cebo_es_natural),
                tirades: 0,
                captures: 0,
            };
            prevEsquer.tirades += 1;
            prevEsquer.captures += caps;
            esquersMap.set(t.cebo_id, prevEsquer);

            if (t.modalidad) {
                const prevMod = modalitatsMap.get(t.modalidad) || {
                    modalitat: t.modalidad,
                    tirades: 0,
                    captures: 0,
                };
                prevMod.tirades += 1;
                prevMod.captures += caps;
                modalitatsMap.set(t.modalidad, prevMod);
            }

            const lluna = calcularFaseLunar(t.fecha_hora);
            if (lluna) {
                const prevLluna = llunesMap.get(lluna.nom) || {
                    nom: lluna.nom,
                    emoji: lluna.emoji,
                    tirades: 0,
                    captures: 0,
                };
                prevLluna.tirades += 1;
                prevLluna.captures += caps;
                llunesMap.set(lluna.nom, prevLluna);
            }

            if (t.foto_archivo && fotos.length < 8) {
                fotos.push({
                    url: `/api/fotos/${t.foto_archivo}`,
                    numero_sonda: t.numero_sonda,
                    punto_nombre: t.punto_nombre || null,
                    fecha_hora: t.fecha_hora,
                    especies: especiesPerTirada.get(t.id) || [],
                });
            }
        }

        const topByCaptures = (map) =>
            Array.from(map.values()).sort((a, b) => b.captures - a.captures || b.tirades - a.tirades)[0] || null;

        const especieReina =
            Array.from(especieCounts.values()).sort((a, b) => b.vegades - a.vegades || a.nombre.localeCompare(b.nombre))[0] ||
            null;

        return res.json({
            any_seleccionat: anyFilter ?? 'tots',
            anys_disponibles: anysDisponibles,
            resum: {
                total_tirades: tiradesRows.length,
                dies_pesca: diesSet.size,
                total_captures: totalCaptures,
                pes_total_kg: Number(pesTotalKg.toFixed(2)),
                punts_visitats: puntsMap.size,
                especies_diferents: especieCounts.size,
                percent_sota_minima: totalCaptures > 0 ? Math.round((totalSotaMinima / totalCaptures) * 100) : 0,
                total_fotos: tiradesRows.filter((t) => Boolean(t.foto_archivo)).length,
            },
            destacats: {
                punt_estrella: topByCaptures(puntsMap),
                especie_reina: especieReina,
                esquer_guanyador: topByCaptures(esquersMap),
                millor_modalitat: topByCaptures(modalitatsMap),
                millor_lluna: topByCaptures(llunesMap),
                millor_mes: topByCaptures(mesosMap),
                millor_franja: topByCaptures(frangesMap),
                millor_dia: topByCaptures(diesMap),
            },
            fotos,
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
