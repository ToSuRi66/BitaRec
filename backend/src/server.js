import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { checkDbConnection, pool } from './db.js';
import { runMigrations } from './migrate.js';
import backupRouter from './routes/backup.js';
import cebosRouter from './routes/cebos.js';
import especiesRouter from './routes/especies.js';
import estadistiquesRouter from './routes/estadistiques.js';
import fotosRouter from './routes/fotos.js';
import meteoRouter from './routes/meteo.js';
import puntosRouter from './routes/puntos.js';
import tiradasRouter from './routes/tiradas.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const FRONTEND_DIR = process.env.FRONTEND_DIR || path.resolve(__dirname, '../../frontend');

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

// Comprovació de salut de l'API i connexió a MariaDB
app.get('/api/health', async (_req, res) => {
    try {
        const dbOk = await checkDbConnection();
        if (!dbOk) {
            return res.status(503).json({ ok: false, service: 'bitarec', db: 'error' });
        }
        return res.json({
            ok: true,
            service: 'bitarec',
            db: 'connected',
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        console.error('[health] Error de connexió a MariaDB:', error.message);
        return res.status(503).json({
            ok: false,
            service: 'bitarec',
            db: 'error',
            error: 'No s\'ha pogut connectar amb la base de dades',
        });
    }
});

// Endpoints CRUD i còpia de seguretat de l'API REST
app.use('/api/cebos', cebosRouter);
app.use('/api/especies', especiesRouter);
app.use('/api/puntos', puntosRouter);
app.use('/api/tiradas', tiradasRouter);
app.use('/api/backup', backupRouter);
app.use('/api/meteo', meteoRouter);
app.use('/api/estadistiques', estadistiquesRouter);
app.use('/api/fotos', fotosRouter);

// Resposta JSON clara per a rutes /api no existents
app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint no trobat' });
});

// Gestió d'errors de JSON mal formatat o errors inesperats
app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'El cos de la petició no és un JSON vàlid' });
    }
    console.error('[server-error]', err);
    return res.status(500).json({ error: 'Error intern del servidor' });
});

// Servei del frontend estàtic sota el mateix port
app.use(express.static(FRONTEND_DIR));

let server;

async function start() {
    await runMigrations();

    server = app.listen(PORT, '0.0.0.0', () => {
        console.log(`BitaRec escoltant al port intern ${PORT} (frontend: ${FRONTEND_DIR})`);
    });
}

async function shutdown(signal) {
    console.log(`Rebut ${signal}, tancant servidor BitaRec...`);
    if (server) {
        server.close(async () => {
            try {
                await pool.end();
            } finally {
                process.exit(0);
            }
        });
    } else {
        await pool.end();
        process.exit(0);
    }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch(async (error) => {
    console.error('[startup] Error arrencant BitaRec:', error);
    try {
        await pool.end();
    } finally {
        process.exit(1);
    }
});
