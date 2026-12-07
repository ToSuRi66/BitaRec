import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOADS_DIR = process.env.UPLOADS_DIR || path.resolve(__dirname, '../../../volums/fotos');

const MAX_PHOTO_BYTES = 3 * 1024 * 1024; // 3 MB màxim (el client comprimeix a ~150-300 KB)
const SAFE_FILENAME_RE = /^cap-\d+-[a-f0-9]{12}\.(jpg|png|webp)$/;

const MIME_TO_EXT = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

const EXT_TO_MIME = {
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
};

export function isValidPhotoFilename(name) {
    return typeof name === 'string' && SAFE_FILENAME_RE.test(name);
}

export async function deletePhotoFileSafe(filename) {
    if (!isValidPhotoFilename(filename)) return false;
    try {
        await fs.unlink(path.join(UPLOADS_DIR, filename));
        return true;
    } catch (err) {
        if (err?.code === 'ENOENT') return false;
        console.warn('[fotos] No s\'ha pogut eliminar el fitxer:', filename, err.message);
        return false;
    }
}

const router = Router();

// PUJAR FOTO COMPRIMIDA — POST /api/fotos (rep { data_url: "data:image/jpeg;base64,..." })
router.post('/', async (req, res) => {
    const dataUrl = typeof req.body?.data_url === 'string' ? req.body.data_url.trim() : '';
    const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) {
        return res.status(400).json({ error: 'Format d\'imatge no vàlid (admet JPEG, PNG o WebP en base64)' });
    }

    const mime = match[1].toLowerCase();
    const ext = MIME_TO_EXT[mime];
    const base64Data = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length === 0) {
        return res.status(400).json({ error: 'La imatge està buida' });
    }
    if (buffer.length > MAX_PHOTO_BYTES) {
        return res.status(400).json({ error: 'La imatge supera el límit màxim de 3 MB' });
    }

    const filename = `cap-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    try {
        await fs.mkdir(UPLOADS_DIR, { recursive: true });
        await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);
        return res.status(201).json({
            filename,
            url: `/api/fotos/${filename}`,
            bytes: buffer.length,
        });
    } catch (error) {
        console.error('[fotos] Error desant la foto:', error);
        return res.status(500).json({ error: 'No s\'ha pogut desar la foto al servidor' });
    }
});

// SERVIR FOTO — GET /api/fotos/:filename
router.get('/:filename', async (req, res) => {
    const { filename } = req.params;
    if (!isValidPhotoFilename(filename)) {
        return res.status(400).json({ error: 'Nom de fitxer no vàlid' });
    }

    const fullPath = path.join(UPLOADS_DIR, filename);
    try {
        await fs.access(fullPath);
        const ext = filename.split('.').pop();
        res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.sendFile(fullPath);
    } catch {
        return res.status(404).json({ error: 'Foto no trobada' });
    }
});

// ELIMINAR FOTO — DELETE /api/fotos/:filename
router.delete('/:filename', async (req, res) => {
    const { filename } = req.params;
    if (!isValidPhotoFilename(filename)) {
        return res.status(400).json({ error: 'Nom de fitxer no vàlid' });
    }

    const deleted = await deletePhotoFileSafe(filename);
    if (!deleted) {
        return res.status(404).json({ error: 'Foto no trobada' });
    }
    return res.json({ ok: true, filename });
});

export default router;
