import { Router } from 'express';
import { parseRequiredNumber } from '../utils/validation.js';

const router = Router();

const DIRECTIONS_8 = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

function degreesToCompass(deg, speedKnots) {
    if (speedKnots !== null && speedKnots < 1.5) return 'Calma';
    if (deg === null || !Number.isFinite(deg)) return null;
    const normalized = ((deg % 360) + 360) % 360;
    const idx = Math.round(normalized / 45) % 8;
    return DIRECTIONS_8[idx];
}

function estimateSeaState(waveHeightM, windKnots) {
    if (waveHeightM !== null && Number.isFinite(waveHeightM)) {
        if (waveHeightM < 0.1) return { estado: 'Calma', font: 'marine' };
        if (waveHeightM < 0.5) return { estado: 'Arrissada', font: 'marine' };
        if (waveHeightM < 1.25) return { estado: 'Marejol', font: 'marine' };
        return { estado: 'Marejada', font: 'marine' };
    }

    // Fallback aproximat per vent si les coordenades queden terra endins
    if (windKnots !== null && Number.isFinite(windKnots)) {
        if (windKnots < 4) return { estado: 'Calma', font: 'vent' };
        if (windKnots < 10) return { estado: 'Arrissada', font: 'vent' };
        if (windKnots < 16) return { estado: 'Marejol', font: 'vent' };
        return { estado: 'Marejada', font: 'vent' };
    }

    return { estado: null, font: null };
}

function weatherCodeToSkyState(code) {
    if (code === null || code === undefined || !Number.isFinite(Number(code))) return null;
    const c = Number(code);
    if (c === 0 || c === 1) return 'Sol';
    if (c === 2) return 'Mig ennuvolat';
    if (c === 3) return 'Ennuvolat';
    if (c === 45 || c === 48) return 'Boira';
    if (c >= 51) return 'Pluja';
    return null;
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
    const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    return res.json();
}

// GET /api/meteo?lat=39.5696&lon=2.6502
router.get('/', async (req, res) => {
    const lat = parseRequiredNumber(req.query.lat, { min: -90, max: 90 });
    if (!lat.ok) return res.status(400).json({ error: `lat: ${lat.error}` });

    const lon = parseRequiredNumber(req.query.lon, { min: -180, max: 180 });
    if (!lon.ok) return res.status(400).json({ error: `lon: ${lon.error}` });

    const weatherUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat.value)}` +
        `&longitude=${encodeURIComponent(lon.value)}` +
        '&current=wind_speed_10m,wind_direction_10m,weather_code&wind_speed_unit=kn&timezone=auto';

    const marineUrl =
        `https://marine-api.open-meteo.com/v1/marine?latitude=${encodeURIComponent(lat.value)}` +
        `&longitude=${encodeURIComponent(lon.value)}` +
        '&current=wave_height&timezone=auto';

    const [weatherRes, marineRes] = await Promise.allSettled([
        fetchJsonWithTimeout(weatherUrl),
        fetchJsonWithTimeout(marineUrl),
    ]);

    if (weatherRes.status === 'rejected' && marineRes.status === 'rejected') {
        console.error('[meteo] Error consultant Open-Meteo:', weatherRes.reason?.message, marineRes.reason?.message);
        return res.status(502).json({
            error: 'No s\'ha pogut consultar Open-Meteo ara mateix. Pots omplir les dades manualment.',
        });
    }

    const rawSpeed = weatherRes.status === 'fulfilled' ? weatherRes.value?.current?.wind_speed_10m : null;
    const rawDeg = weatherRes.status === 'fulfilled' ? weatherRes.value?.current?.wind_direction_10m : null;
    const rawWmo = weatherRes.status === 'fulfilled' ? weatherRes.value?.current?.weather_code : null;
    const rawWave = marineRes.status === 'fulfilled' ? marineRes.value?.current?.wave_height : null;

    const vientoNudos = Number.isFinite(Number(rawSpeed)) ? Math.round(Number(rawSpeed) * 10) / 10 : null;
    const vientoGrados = Number.isFinite(Number(rawDeg)) ? Math.round(Number(rawDeg)) : null;
    const cieloEstado = weatherCodeToSkyState(rawWmo);
    const olaM = rawWave !== null && rawWave !== undefined && Number.isFinite(Number(rawWave))
        ? Math.round(Number(rawWave) * 100) / 100
        : null;

    const vientoDir = degreesToCompass(vientoGrados, vientoNudos);
    const { estado: marEstado, font: fontMar } = estimateSeaState(olaM, vientoNudos);

    return res.json({
        latitud: lat.value,
        longitud: lon.value,
        viento_dir: vientoDir,
        viento_grados: vientoGrados,
        viento_nudos: vientoNudos,
        mar_estado: marEstado,
        cielo_estado: cieloEstado,
        ola_m: olaM,
        font_mar: fontMar,
    });
});

export default router;
