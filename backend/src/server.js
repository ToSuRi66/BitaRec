import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { checkDbConnection, pool } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const FRONTEND_DIR = process.env.FRONTEND_DIR || path.resolve(__dirname, '../../frontend');

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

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

// Resposta JSON clara per a rutes /api no existents
app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint no trobat' });
});

// Servei del frontend estàtic sota el mateix port
app.use(express.static(FRONTEND_DIR));

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`BitaRec escoltant al port intern ${PORT} (frontend: ${FRONTEND_DIR})`);
});

async function shutdown(signal) {
    console.log(`Rebut ${signal}, tancant servidor BitaRec...`);
    server.close(async () => {
        try {
            await pool.end();
        } finally {
            process.exit(0);
        }
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
