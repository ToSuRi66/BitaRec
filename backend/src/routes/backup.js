import { Router } from 'express';
import { pool } from '../db.js';
import {
    VALID_ACTIVIDADES,
    VALID_ALTURAS,
    VALID_TALLAS,
    handleDbError,
    parseMultiEnum,
    parseOptionalNumber,
    parseOptionalString,
    parsePositiveInt,
    parseRequiredNumber,
    parseRequiredString,
} from '../utils/validation.js';

const router = Router();

function formatLocalSqlDateTime(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function parseBackupDateTime(value) {
    if (value === undefined || value === null || value === '') return null;
    const str = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)) {
        return str;
    }
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) {
        return undefined; // invàlid
    }
    return formatLocalSqlDateTime(parsed);
}

function validateBackupPayload(body) {
    if (!body || typeof body !== 'object') {
        return { error: 'El fitxer de còpia ha de ser un objecte JSON vàlid' };
    }
    if (body.app && body.app !== 'BitaRec') {
        return { error: `Còpia no reconeguda (app: ${body.app}). Només s'admeten còpies de BitaRec.` };
    }

    const data = body.data;
    if (!data || typeof data !== 'object') {
        return { error: 'Falta l\'objecte "data" dins el fitxer de còpia' };
    }

    const requiredKeys = ['puntos', 'cebos', 'especies', 'tiradas', 'tirada_especies'];
    for (const key of requiredKeys) {
        if (!Array.isArray(data[key])) {
            return { error: `El camp "data.${key}" ha de ser un array` };
        }
    }

    // 1. Cebos
    const ceboIds = new Set();
    const ceboNames = new Set();
    const cebos = [];
    for (const [idx, row] of data.cebos.entries()) {
        const id = parsePositiveInt(row?.id);
        if (!id || ceboIds.has(id)) {
            return { error: `cebos[${idx}]: ID no vàlid o duplicat` };
        }
        const nombre = parseRequiredString(row?.nombre, 60);
        if (!nombre.ok) return { error: `cebos[${idx}].nombre: ${nombre.error}` };
        const keyName = nombre.value.toLowerCase();
        if (ceboNames.has(keyName)) {
            return { error: `cebos[${idx}]: nom d'esquer duplicat («${nombre.value}»)` };
        }
        const creadoEn = parseBackupDateTime(row?.creado_en);
        if (creadoEn === undefined) return { error: `cebos[${idx}].creado_en: data no vàlida` };

        ceboIds.add(id);
        ceboNames.add(keyName);
        cebos.push({
            id,
            nombre: nombre.value,
            es_natural: row?.es_natural === undefined ? true : Boolean(row.es_natural),
            creado_en: creadoEn,
        });
    }

    // 2. Especies
    const especieIds = new Set();
    const especieNames = new Set();
    const especies = [];
    for (const [idx, row] of data.especies.entries()) {
        const id = parsePositiveInt(row?.id);
        if (!id || especieIds.has(id)) {
            return { error: `especies[${idx}]: ID no vàlid o duplicat` };
        }
        const nombre = parseRequiredString(row?.nombre, 60);
        if (!nombre.ok) return { error: `especies[${idx}].nombre: ${nombre.error}` };
        const keyName = nombre.value.toLowerCase();
        if (especieNames.has(keyName)) {
            return { error: `especies[${idx}]: nom d'espècie duplicat («${nombre.value}»)` };
        }
        const creadoEn = parseBackupDateTime(row?.creado_en);
        if (creadoEn === undefined) return { error: `especies[${idx}].creado_en: data no vàlida` };

        especieIds.add(id);
        especieNames.add(keyName);
        especies.push({
            id,
            nombre: nombre.value,
            creado_en: creadoEn,
        });
    }

    // 3. Puntos
    const puntoIds = new Set();
    const puntoSondas = new Set();
    const puntos = [];
    for (const [idx, row] of data.puntos.entries()) {
        const id = parsePositiveInt(row?.id);
        if (!id || puntoIds.has(id)) {
            return { error: `puntos[${idx}]: ID no vàlid o duplicat` };
        }
        const numSonda = parseRequiredNumber(row?.numero_sonda, { min: 1, max: 999999, integer: true });
        if (!numSonda.ok || puntoSondas.has(numSonda.value)) {
            return { error: `puntos[${idx}].numero_sonda: valor no vàlid o duplicat` };
        }
        const nombre = parseOptionalString(row?.nombre, 80);
        if (!nombre.ok) return { error: `puntos[${idx}].nombre: ${nombre.error}` };
        const lat = parseRequiredNumber(row?.latitud, { min: -90, max: 90 });
        if (!lat.ok) return { error: `puntos[${idx}].latitud: ${lat.error}` };
        const lon = parseRequiredNumber(row?.longitud, { min: -180, max: 180 });
        if (!lon.ok) return { error: `puntos[${idx}].longitud: ${lon.error}` };
        const prof = parseOptionalNumber(row?.profundidad_m, { min: 0, max: 9999.9 });
        if (!prof.ok) return { error: `puntos[${idx}].profundidad_m: ${prof.error}` };
        const tipoFondo = parseOptionalString(row?.tipo_fondo, 30);
        if (!tipoFondo.ok) return { error: `puntos[${idx}].tipo_fondo: ${tipoFondo.error}` };
        const creadoEn = parseBackupDateTime(row?.creado_en);
        if (creadoEn === undefined) return { error: `puntos[${idx}].creado_en: data no vàlida` };

        puntoIds.add(id);
        puntoSondas.add(numSonda.value);
        puntos.push({
            id,
            numero_sonda: numSonda.value,
            nombre: nombre.value,
            latitud: lat.value,
            longitud: lon.value,
            profundidad_m: prof.value,
            tipo_fondo: tipoFondo.value,
            creado_en: creadoEn,
        });
    }

    // 4. Tiradas
    const tiradaIds = new Set();
    const tiradas = [];
    for (const [idx, row] of data.tiradas.entries()) {
        const id = parsePositiveInt(row?.id);
        if (!id || tiradaIds.has(id)) {
            return { error: `tiradas[${idx}]: ID no vàlid o duplicat` };
        }
        const puntoId = parsePositiveInt(row?.punto_id);
        if (!puntoId || !puntoIds.has(puntoId)) {
            return { error: `tiradas[${idx}]: punto_id (${row?.punto_id}) no existeix dins la còpia` };
        }
        const ceboId = parsePositiveInt(row?.cebo_id);
        if (!ceboId || !ceboIds.has(ceboId)) {
            return { error: `tiradas[${idx}]: cebo_id (${row?.cebo_id}) no existeix dins la còpia` };
        }
        const modalidad = parseOptionalString(row?.modalidad, 30);
        if (!modalidad.ok) return { error: `tiradas[${idx}].modalidad: ${modalidad.error}` };
        const fechaHora = parseBackupDateTime(row?.fecha_hora);
        if (fechaHora === undefined) return { error: `tiradas[${idx}].fecha_hora: data no vàlida` };
        const rumbo = parseOptionalNumber(row?.rumbo_grados, { min: 0, max: 360, integer: true });
        if (!rumbo.ok) return { error: `tiradas[${idx}].rumbo_grados: ${rumbo.error}` };
        const velocidad = parseOptionalNumber(row?.velocidad_nudos, { min: 0, max: 99.9 });
        if (!velocidad.ok) return { error: `tiradas[${idx}].velocidad_nudos: ${velocidad.error}` };
        const vientoDir = parseOptionalString(row?.viento_dir, 30);
        if (!vientoDir.ok) return { error: `tiradas[${idx}].viento_dir: ${vientoDir.error}` };
        const vientoNudos = parseOptionalNumber(row?.viento_nudos, { min: 0, max: 99.9 });
        if (!vientoNudos.ok) return { error: `tiradas[${idx}].viento_nudos: ${vientoNudos.error}` };
        const marEstado = parseOptionalString(row?.mar_estado, 30);
        if (!marEstado.ok) return { error: `tiradas[${idx}].mar_estado: ${marEstado.error}` };
        const mareaEstado = parseOptionalString(row?.marea_estado, 20);
        if (!mareaEstado.ok) return { error: `tiradas[${idx}].marea_estado: ${mareaEstado.error}` };
        const cieloEstado = parseOptionalString(row?.cielo_estado, 30);
        if (!cieloEstado.ok) return { error: `tiradas[${idx}].cielo_estado: ${cieloEstado.error}` };
        const pesoTotal = parseOptionalNumber(row?.peso_total_kg, { min: 0, max: 999.99 });
        if (!pesoTotal.ok) return { error: `tiradas[${idx}].peso_total_kg: ${pesoTotal.error}` };
        const notas = parseOptionalString(row?.notas, 2000);
        if (!notas.ok) return { error: `tiradas[${idx}].notas: ${notas.error}` };
        const fotoArchivo = parseOptionalString(row?.foto_archivo, 120);
        if (!fotoArchivo.ok) return { error: `tiradas[${idx}].foto_archivo: ${fotoArchivo.error}` };

        tiradaIds.add(id);
        tiradas.push({
            id,
            punto_id: puntoId,
            cebo_id: ceboId,
            modalidad: modalidad.value,
            fecha_hora: fechaHora,
            rumbo_grados: rumbo.value,
            velocidad_nudos: velocidad.value,
            viento_dir: vientoDir.value,
            viento_nudos: vientoNudos.value,
            mar_estado: marEstado.value,
            marea_estado: mareaEstado.value,
            cielo_estado: cieloEstado.value,
            peso_total_kg: pesoTotal.value,
            notas: notas.value,
            foto_archivo: fotoArchivo.value,
        });
    }

    // 5. Tirada_especies
    const teKeys = new Set();
    const tiradaEspecies = [];
    for (const [idx, row] of data.tirada_especies.entries()) {
        const tiradaId = parsePositiveInt(row?.tirada_id);
        if (!tiradaId || !tiradaIds.has(tiradaId)) {
            return { error: `tirada_especies[${idx}]: tirada_id (${row?.tirada_id}) no existeix dins la còpia` };
        }
        const especieId = parsePositiveInt(row?.especie_id);
        if (!especieId || !especieIds.has(especieId)) {
            return { error: `tirada_especies[${idx}]: especie_id (${row?.especie_id}) no existeix dins la còpia` };
        }
        const pairKey = `${tiradaId}:${especieId}`;
        if (teKeys.has(pairKey)) {
            return { error: `tirada_especies[${idx}]: parella tirada_id/especie_id duplicada` };
        }

        const actividad = row?.actividad || 'Normal';
        if (!VALID_ACTIVIDADES.includes(actividad)) {
            return { error: `tirada_especies[${idx}].actividad: valor no vàlid` };
        }
        const talla = parseMultiEnum(row?.talla, VALID_TALLAS, 'Mediano');
        if (!talla.ok) return { error: `tirada_especies[${idx}].talla: ${talla.error}` };
        const altura = parseMultiEnum(row?.altura_fondo, VALID_ALTURAS, 'Fondo');
        if (!altura.ok) return { error: `tirada_especies[${idx}].altura_fondo: ${altura.error}` };

        teKeys.add(pairKey);
        tiradaEspecies.push({
            tirada_id: tiradaId,
            especie_id: especieId,
            actividad,
            talla: talla.value,
            altura_fondo: altura.value,
        });
    }

    return {
        data: { cebos, especies, puntos, tiradas, tirada_especies: tiradaEspecies },
        exported_at: typeof body.exported_at === 'string' ? body.exported_at : null,
    };
}

// EXPORT BACKUP — GET /api/backup (afegeix ?download=1 per descarregar com a fitxer)
router.get('/', async (req, res) => {
    try {
        const [[puntos], [cebos], [especies], [tiradas], [tiradaEspecies]] = await Promise.all([
            pool.query('SELECT * FROM puntos ORDER BY numero_sonda ASC'),
            pool.query('SELECT * FROM cebos ORDER BY id ASC'),
            pool.query('SELECT * FROM especies ORDER BY id ASC'),
            pool.query('SELECT * FROM tiradas ORDER BY fecha_hora DESC, id DESC'),
            pool.query('SELECT * FROM tirada_especies ORDER BY tirada_id DESC, especie_id ASC'),
        ]);

        const payload = {
            app: 'BitaRec',
            version: 1,
            exported_at: new Date().toISOString(),
            counts: {
                puntos: puntos.length,
                cebos: cebos.length,
                especies: especies.length,
                tiradas: tiradas.length,
                tirada_especies: tiradaEspecies.length,
            },
            data: {
                puntos,
                cebos: cebos.map((c) => ({ ...c, es_natural: Boolean(c.es_natural) })),
                especies,
                tiradas,
                tirada_especies: tiradaEspecies,
            },
        };

        if (req.query.download === '1' || req.query.download === 'true') {
            const dateTag = new Date().toISOString().slice(0, 10);
            res.setHeader('Content-Disposition', `attachment; filename="bitarec-backup-${dateTag}.json"`);
        }

        return res.json(payload);
    } catch (error) {
        return handleDbError(res, error);
    }
});

// RESTORE BACKUP — POST /api/backup/restore (suporta ?dry_run=1 per validar sense modificar la BD)
router.post('/restore', async (req, res) => {
    const validated = validateBackupPayload(req.body);
    if (validated.error) {
        return res.status(400).json({ error: validated.error });
    }

    const { cebos, especies, puntos, tiradas, tirada_especies: tiradaEspecies } = validated.data;
    const counts = {
        puntos: puntos.length,
        cebos: cebos.length,
        especies: especies.length,
        tiradas: tiradas.length,
        tirada_especies: tiradaEspecies.length,
    };

    const isDryRun =
        req.query.dry_run === '1' ||
        req.query.dry_run === 'true' ||
        req.body?.dry_run === true;

    if (isDryRun) {
        return res.json({
            ok: true,
            dry_run: true,
            exported_at: validated.exported_at,
            counts,
        });
    }

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        await conn.query('SET FOREIGN_KEY_CHECKS = 0');

        await conn.query('DELETE FROM tirada_especies');
        await conn.query('DELETE FROM tiradas');
        await conn.query('DELETE FROM puntos');
        await conn.query('DELETE FROM cebos');
        await conn.query('DELETE FROM especies');

        for (const c of cebos) {
            await conn.query(
                `INSERT INTO cebos (id, nombre, es_natural, creado_en)
                 VALUES (?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
                [c.id, c.nombre, c.es_natural ? 1 : 0, c.creado_en]
            );
        }

        for (const e of especies) {
            await conn.query(
                `INSERT INTO especies (id, nombre, creado_en)
                 VALUES (?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
                [e.id, e.nombre, e.creado_en]
            );
        }

        for (const p of puntos) {
            await conn.query(
                `INSERT INTO puntos (id, numero_sonda, nombre, latitud, longitud, profundidad_m, tipo_fondo, creado_en)
                 VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
                [p.id, p.numero_sonda, p.nombre, p.latitud, p.longitud, p.profundidad_m, p.tipo_fondo, p.creado_en]
            );
        }

        for (const t of tiradas) {
            await conn.query(
                `INSERT INTO tiradas (
                    id, punto_id, cebo_id, modalidad, fecha_hora, rumbo_grados, velocidad_nudos,
                    viento_dir, viento_nudos, mar_estado, marea_estado,
                    cielo_estado, peso_total_kg, notas, foto_archivo
                ) VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    t.id,
                    t.punto_id,
                    t.cebo_id,
                    t.modalidad,
                    t.fecha_hora,
                    t.rumbo_grados,
                    t.velocidad_nudos,
                    t.viento_dir,
                    t.viento_nudos,
                    t.mar_estado,
                    t.marea_estado,
                    t.cielo_estado,
                    t.peso_total_kg,
                    t.notas,
                    t.foto_archivo,
                ]
            );
        }

        for (const te of tiradaEspecies) {
            await conn.query(
                `INSERT INTO tirada_especies (tirada_id, especie_id, actividad, talla, altura_fondo)
                 VALUES (?, ?, ?, ?, ?)`,
                [te.tirada_id, te.especie_id, te.actividad, te.talla, te.altura_fondo]
            );
        }

        await conn.query('SET FOREIGN_KEY_CHECKS = 1');
        await conn.commit();

        // Ajustar els comptadors AUTO_INCREMENT fora de la transacció (ALTER fa commit implícit)
        const nextAuto = (rows) => rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
        await conn.query(`ALTER TABLE cebos AUTO_INCREMENT = ${nextAuto(cebos)}`);
        await conn.query(`ALTER TABLE especies AUTO_INCREMENT = ${nextAuto(especies)}`);
        await conn.query(`ALTER TABLE puntos AUTO_INCREMENT = ${nextAuto(puntos)}`);
        await conn.query(`ALTER TABLE tiradas AUTO_INCREMENT = ${nextAuto(tiradas)}`);

        return res.json({
            ok: true,
            exported_at: validated.exported_at,
            restored: counts,
        });
    } catch (error) {
        try {
            await conn.query('SET FOREIGN_KEY_CHECKS = 1');
        } catch {
            // Ignorem error secundari en restaurar FK checks
        }
        await conn.rollback();
        return handleDbError(res, error);
    } finally {
        conn.release();
    }
});

export default router;
