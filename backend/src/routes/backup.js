import { Router } from 'express';
import { pool } from '../db.js';
import { handleDbError } from '../utils/validation.js';

const router = Router();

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

export default router;
