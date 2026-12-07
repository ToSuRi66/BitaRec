export const VALID_ACTIVIDADES = ['Poco', 'Normal', 'Mucho'];
export const VALID_TALLAS = ['Inferior minima', 'Pequeño', 'Mediano', 'Grande'];
export const VALID_ALTURAS = ['Fondo', 'Medio fondo'];

export function parseMultiEnum(value, validValues, defaultValue) {
    let rawItems = [];

    if (value === undefined || value === null || value === '') {
        rawItems = [defaultValue];
    } else if (Array.isArray(value)) {
        rawItems = value.map((v) => String(v ?? '').trim()).filter(Boolean);
    } else if (typeof value === 'string') {
        rawItems = value
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean);
    } else {
        return { ok: false, error: `Valor no vàlid; admet: ${validValues.join(', ')}` };
    }

    if (rawItems.length === 0) {
        rawItems = [defaultValue];
    }

    const picked = new Set();
    for (const item of rawItems) {
        if (!validValues.includes(item)) {
            return { ok: false, error: `Valor «${item}» no vàlid; admet: ${validValues.join(', ')}` };
        }
        picked.add(item);
    }

    // Ordenem segons l'ordre canònic per consistència en BD i estadístiques
    const ordered = validValues.filter((v) => picked.has(v));
    return {
        ok: true,
        list: ordered,
        value: ordered.join(','),
    };
}

export function parsePositiveInt(value) {
    if (value === undefined || value === null || value === '') return null;
    const num = Number(value);
    if (!Number.isInteger(num) || num <= 0) return null;
    return num;
}

export function parseOptionalNumber(value, { min = -Infinity, max = Infinity, integer = false } = {}) {
    if (value === undefined || value === null || value === '') {
        return { ok: true, value: null };
    }
    const num = Number(value);
    if (!Number.isFinite(num)) {
        return { ok: false, error: 'Ha de ser un valor numèric vàlid' };
    }
    if (integer && !Number.isInteger(num)) {
        return { ok: false, error: 'Ha de ser un nombre enter' };
    }
    if (num < min || num > max) {
        return { ok: false, error: `Ha d'estar entre ${min} i ${max}` };
    }
    return { ok: true, value: num };
}

export function parseRequiredNumber(value, opts = {}) {
    if (value === undefined || value === null || value === '') {
        return { ok: false, error: 'Aquest camp és obligatori' };
    }
    return parseOptionalNumber(value, opts);
}

export function parseOptionalString(value, maxLength = 255) {
    if (value === undefined || value === null) return { ok: true, value: null };
    const trimmed = String(value).trim();
    if (!trimmed) return { ok: true, value: null };
    if (trimmed.length > maxLength) {
        return { ok: false, error: `No pot superar els ${maxLength} caràcters` };
    }
    return { ok: true, value: trimmed };
}

export function parseRequiredString(value, maxLength = 60) {
    const res = parseOptionalString(value, maxLength);
    if (!res.ok) return res;
    if (res.value === null) {
        return { ok: false, error: 'Aquest camp és obligatori' };
    }
    return res;
}

export function handleDbError(res, error, messages = {}) {
    if (error?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            error: messages.duplicate || 'Ja existeix un registre amb aquest valor',
        });
    }
    if (error?.code === 'ER_NO_REFERENCED_ROW_2' || error?.code === 'ER_NO_REFERENCED_ROW') {
        return res.status(400).json({
            error: messages.foreignKey || 'Alguna referència indicada (punt, cebo o espècie) no existeix',
        });
    }
    if (error?.code === 'ER_ROW_IS_REFERENCED_2' || error?.code === 'ER_ROW_IS_REFERENCED') {
        return res.status(409).json({
            error: messages.inUse || 'No es pot eliminar perquè està en ús en alguna tirada registrada',
        });
    }

    console.error('[db-error]', error);
    return res.status(500).json({ error: 'Error intern del servidor' });
}
