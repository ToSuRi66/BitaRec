// Càlcul astronòmic determinista de la fase lunar (mes sinòdic mitjà = 29.53058867 dies)
// Referència de Lluna Nova coneguda: 2000-01-06 18:14:00 UTC
const SYNODIC_MONTH = 29.53058867;
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export const VALID_MODALIDADES = ['Fondeig', 'Deriva', 'Jigging', 'Curricà', 'Calamar', 'Spinning'];

const PHASES = [
    { id: 'Lluna nova', emoji: '🌑' },
    { id: 'Creixent', emoji: '🌒' },
    { id: 'Quart creixent', emoji: '🌓' },
    { id: 'Gibosa creixent', emoji: '🌔' },
    { id: 'Lluna plena', emoji: '🌕' },
    { id: 'Gibosa minvant', emoji: '🌖' },
    { id: 'Quart minvant', emoji: '🌗' },
    { id: 'Minvant', emoji: '🌘' },
];

export function calcularFaseLunar(dateInput) {
    if (!dateInput) return null;
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return null;

    const diffDays = (d.getTime() - KNOWN_NEW_MOON_MS) / 86400000;
    const age = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
    const fraction = age / SYNODIC_MONTH;
    const illumination = Math.round(((1 - Math.cos(2 * Math.PI * fraction)) / 2) * 100);
    const index = Math.floor(((age + SYNODIC_MONTH / 16) % SYNODIC_MONTH) / (SYNODIC_MONTH / 8)) % 8;
    const phase = PHASES[index];

    return {
        nom: phase.id,
        emoji: phase.emoji,
        iluminacio: illumination,
        edat_dies: Number(age.toFixed(1)),
    };
}
