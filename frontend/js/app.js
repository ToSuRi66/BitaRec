const API_BASE = '/api';
const STORAGE_ULTIMES_CONDICIONS = 'bitarec_ultimes_condicions';
const STORAGE_TEMA = 'bitarec_tema';
const STORAGE_CUA_OFFLINE = 'bitarec_cua_offline';
const STORAGE_CACHE_PREFIX = 'bitarec_cache_';

const TEMES = [
    {
        id: 'dia',
        label: 'Dia',
        toast: 'Mode Dia (carta nàutica)',
        icon: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    },
    {
        id: 'sol',
        label: 'Ple sol',
        toast: 'Mode Ple sol (alta visibilitat)',
        icon: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    },
    {
        id: 'nit',
        label: 'Nit',
        toast: 'Mode Nit (fosc suau a bord)',
        icon: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    },
    {
        id: 'sonda',
        label: 'Sonda',
        toast: 'Mode Sonda (visió nocturna vermella)',
        icon: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>',
    },
];

const PILL_DEFAULTS = {
    actividad: 'Normal',
    talla: 'Mediano',
    'altura-fondo': 'Fondo',
};

const LABELS_ACTIVITAT = {
    Poco: 'Poc',
    Normal: 'Normal',
    Mucho: 'Molt',
};

const LABELS_TALLA = {
    'Inferior minima': '< Mínima',
    'Pequeño': 'Petit',
    Mediano: 'Mitjà',
    Grande: 'Gran',
};

const LABELS_COLUMNA = {
    Fondo: 'Fons',
    'Medio fondo': 'Mig fons',
};

function splitMultiValors(raw) {
    if (Array.isArray(raw)) return raw.map((v) => String(v || '').trim()).filter(Boolean);
    return String(raw || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
}

function formatMultiLabel(raw, labelsMap) {
    const items = splitMultiValors(raw);
    if (items.length === 0) return '';
    return items.map((v) => labelsMap[v] || v).join(' + ');
}

function teTallaInferior(raw) {
    return splitMultiValors(raw).includes('Inferior minima');
}

let especiesTirada = [];
let catalegEspecies = [];
let catalegPunts = [];
let catalegCebos = [];
let editingPuntId = null;
let editingTiradaId = null;
let syncingOffline = false;
let vistaBitacora = 'targetes';
let ultimesTiradesFiltrades = [];
let totesLesTirades = [];
let filtreIniciCeboTipus = 'tots';
let cercaIniciCebos = '';
let cercaIniciEspecies = '';
let statsModeActiu = 'stats';
let fotoPujant = false;

// Estat del mapa Leaflet
let mapaPunts = null;
let capaNautica = null;
let capaSatellit = null;
let capaOpenSeaMap = null;
let capaActualMapa = 'nautica';
let grupMarcadors = null;
let marcadorTemp = null;
let modeMarcarMapa = false;
let ignorarMoveEnd = false;
let filtreMapaActiu = false;

function formatEtiquetaPunt(p) {
    const num = String(p.numero_sonda).padStart(3, '0');
    const nom = p.nombre ? ` · ${p.nombre}` : '';
    const prof = p.profundidad_m !== null && p.profundidad_m !== undefined ? ` (${p.profundidad_m} m)` : '';
    return `Punt ${num}${nom}${prof}`;
}

function escapeHtml(text) {
    const str = String(text ?? '');
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    };
    return str.replace(/[&<>"']/g, (char) => map[char]);
}

function formatDataHora(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    return d.toLocaleString('ca-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function datePerDatetimeLocal(dateObj = new Date()) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function establirHoraActual() {
    const input = document.getElementById('fecha-hora');
    if (input) input.value = datePerDatetimeLocal(new Date());
}

function momentDelDia(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    const mins = d.getHours() * 60 + d.getMinutes();
    if (mins >= 330 && mins < 510) return 'Alba';       // 05:30 - 08:29
    if (mins >= 510 && mins < 780) return 'Matí';       // 08:30 - 12:59
    if (mins >= 780 && mins < 990) return 'Migdia';     // 13:00 - 16:29
    if (mins >= 990 && mins < 1170) return 'Horabaixa'; // 16:30 - 19:29
    if (mins >= 1170 && mins < 1290) return 'Posta';    // 19:30 - 21:29
    return 'Nit';                                       // 21:30 - 05:29
}

const FASES_LUNARS_CA = [
    { nom: 'Lluna nova', emoji: '🌑' },
    { nom: 'Creixent', emoji: '🌒' },
    { nom: 'Quart creixent', emoji: '🌓' },
    { nom: 'Gibosa creixent', emoji: '🌔' },
    { nom: 'Lluna plena', emoji: '🌕' },
    { nom: 'Gibosa minvant', emoji: '🌖' },
    { nom: 'Quart minvant', emoji: '🌗' },
    { nom: 'Minvant', emoji: '🌘' },
];

function calcularFaseLunarLocal(dateInput) {
    if (!dateInput) return null;
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return null;

    const SYNODIC_MONTH = 29.53058867;
    const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
    const diffDays = (d.getTime() - KNOWN_NEW_MOON_MS) / 86400000;
    const age = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
    const fraction = age / SYNODIC_MONTH;
    const iluminacio = Math.round(((1 - Math.cos(2 * Math.PI * fraction)) / 2) * 100);
    const idx = Math.floor(((age + SYNODIC_MONTH / 16) % SYNODIC_MONTH) / (SYNODIC_MONTH / 8)) % 8;
    const f = FASES_LUNARS_CA[idx];
    return { nom: f.nom, emoji: f.emoji, iluminacio };
}

function actualitzarBadgeFaseLunar() {
    const badge = document.getElementById('badge-fase-lunar');
    const input = document.getElementById('fecha-hora');
    if (!badge) return;
    const lluna = calcularFaseLunarLocal(input?.value || new Date());
    if (!lluna) {
        badge.classList.add('hidden');
        return;
    }
    badge.classList.remove('hidden');
    badge.textContent = `${lluna.emoji} ${lluna.nom} · ${lluna.iluminacio}% il·luminació`;
}

function mostrarToast(missatge, tipus = 'ok') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const estils = {
        ok: 'toast-ok',
        error: 'toast-error',
        info: 'toast-info',
    };

    const toast = document.createElement('div');
    toast.className = `toast-enter pointer-events-auto px-4 py-3 rounded-xl border shadow-lg text-sm font-medium flex items-center justify-between gap-3 ${estils[tipus] || estils.info}`;
    toast.innerHTML = `<span>${escapeHtml(missatge)}</span>`;

    container.appendChild(toast);

    const duracio = tipus === 'error' ? 5000 : 3400;
    setTimeout(() => {
        toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(6px)';
        setTimeout(() => toast.remove(), 260);
    }, duracio);
}

async function apiFetch(path, options = {}) {
    const config = {
        headers: {
            Accept: 'application/json',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(options.headers || {}),
        },
        ...options,
    };

    const res = await fetch(`${API_BASE}${path}`, config);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        const err = new Error(data.error || `Error del servidor (HTTP ${res.status})`);
        err.status = res.status;
        throw err;
    }

    return data;
}

function esErrorXarxa(error) {
    if (!navigator.onLine) return true;
    if (!error) return false;
    if (error.status === 503) return true;
    if (error.name === 'TypeError') return true;
    return /Failed to fetch|NetworkError|Load failed|Sense connexi/i.test(String(error.message || ''));
}

function guardarCacheLocal(clau, dades) {
    try {
        window.localStorage.setItem(`${STORAGE_CACHE_PREFIX}${clau}`, JSON.stringify(dades));
    } catch {
        // Ignorem
    }
}

function llegirCacheLocal(clau) {
    try {
        const raw = window.localStorage.getItem(`${STORAGE_CACHE_PREFIX}${clau}`);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function llegirCuaOffline() {
    try {
        const raw = window.localStorage.getItem(STORAGE_CUA_OFFLINE);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function guardarCuaOffline(cua) {
    try {
        window.localStorage.setItem(STORAGE_CUA_OFFLINE, JSON.stringify(cua));
    } catch {
        // Ignorem
    }
    actualitzarBarraOffline();
}

function actualitzarBarraOffline() {
    const barra = document.getElementById('barra-offline-cua');
    const titol = document.getElementById('titol-offline-cua');
    const text = document.getElementById('text-offline-cua');
    const btnSync = document.getElementById('btn-sincronitzar-cua');
    if (!barra || !titol || !text || !btnSync) return;

    const cua = llegirCuaOffline();
    const offline = !navigator.onLine;

    if (!offline && cua.length === 0) {
        barra.classList.add('hidden');
        return;
    }

    barra.classList.remove('hidden');

    if (offline) {
        titol.textContent = 'Sense connexió · Mode Alta Mar';
        text.textContent =
            cua.length > 0
                ? `${cua.length === 1 ? '1 tirada pendent' : `${cua.length} tirades pendents`} a la cua local. S'enviaran soles quan tornis a tenir cobertura.`
                : 'Les tirades noves es guardaran en local i s\'enviaran automàticament en recuperar cobertura.';
        btnSync.classList.add('hidden');
    } else {
        titol.textContent = 'Tirades pendents de sincronitzar';
        text.textContent =
            cua.length === 1
                ? 'Hi ha 1 tirada guardada offline llesta per enviar al servidor.'
                : `Hi ha ${cua.length} tirades guardades offline llestes per enviar al servidor.`;
        btnSync.classList.remove('hidden');
    }
}

async function sincronitzarCuaOffline(silencios = false) {
    if (syncingOffline || !navigator.onLine) return;
    const cua = llegirCuaOffline();
    if (cua.length === 0) return;

    syncingOffline = true;
    const btnSync = document.getElementById('btn-sincronitzar-cua');
    if (btnSync) setButtonLoading(btnSync, true, 'Sincronitzant...', 'Sincronitzar ara');

    let enviades = 0;
    const pendents = [...cua];

    try {
        while (pendents.length > 0) {
            const item = pendents[0];
            const payload = { ...item.payload };

            // Si tenia un nou esquer pendent de crear offline, el donem d'alta primer
            if (item.nou_cebo && !payload.cebo_id) {
                const nouCebo = await apiFetch('/cebos', {
                    method: 'POST',
                    body: JSON.stringify(item.nou_cebo),
                });
                payload.cebo_id = nouCebo.id;
            }

            await apiFetch('/tiradas', {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            pendents.shift();
            enviades += 1;
            guardarCuaOffline(pendents);
        }

        if (enviades > 0) {
            await Promise.all([carregarCatalegs(), carregarHistorial()]);
            mostrarToast(
                enviades === 1
                    ? '1 tirada offline sincronitzada amb el servidor!'
                    : `${enviades} tirades offline sincronitzades amb el servidor!`,
                'ok'
            );
        }
    } catch (error) {
        if (!silencios) {
            mostrarToast(`Sincronització aturada: ${error.message}`, 'error');
        }
    } finally {
        syncingOffline = false;
        if (btnSync) setButtonLoading(btnSync, false, 'Sincronitzant...', 'Sincronitzar ara');
        actualitzarBarraOffline();
    }
}

function configurarPWAiOffline() {
    if ('serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
            console.warn('[sw] No s\'ha pogut registrar el Service Worker:', err.message);
        });
    }

    document.getElementById('btn-sincronitzar-cua')?.addEventListener('click', () => {
        sincronitzarCuaOffline(false);
    });

    window.addEventListener('online', () => {
        actualitzarBarraOffline();
        sincronitzarCuaOffline(true);
    });

    window.addEventListener('offline', () => {
        actualitzarBarraOffline();
        mostrarToast('Sense connexió: activat el mode Alta Mar (cua local).', 'info');
    });

    actualitzarBarraOffline();
}

function esEscriptori() {
    return window.innerWidth >= 1024;
}

function seccioInicial() {
    return esEscriptori() ? 'inici' : 'captura';
}

function mostrarSeccion(seccion) {
    const dest = seccion === 'inici' && !esEscriptori() ? 'captura' : seccion;

    document.querySelectorAll('.seccion').forEach((el) => {
        el.classList.add('hidden');
    });

    const target = document.getElementById(`sec-${dest}`);
    if (target) {
        target.classList.remove('hidden');
    }

    document.querySelectorAll('.nav-pill[data-seccion]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.seccion === dest);
    });

    if (dest === 'inici') {
        renderitzarPanellInici();
    } else if (dest === 'historial') {
        carregarHistorial();
    } else if (dest === 'punto') {
        inicialitzarOActualitzarMapa();
    } else if (dest === 'estadistiques') {
        if (statsModeActiu === 'recap') {
            carregarRecap();
        } else {
            carregarEstadistiques();
        }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function aplicarTema(temaId, mostrarAvis = false) {
    const tema = TEMES.find((t) => t.id === temaId) || TEMES[0];
    document.documentElement.dataset.theme = tema.id;

    try {
        window.localStorage.setItem(STORAGE_TEMA, tema.id);
    } catch {
        // Ignorem si localStorage no està disponible
    }

    document.querySelectorAll('[data-tema-icon]').forEach((el) => {
        el.innerHTML = tema.icon;
    });
    document.querySelectorAll('[data-tema-label]').forEach((el) => {
        el.textContent = tema.label;
    });

    if (mostrarAvis) {
        mostrarToast(tema.toast, 'info');
    }
}

function configurarTema() {
    let inicial = 'dia';
    try {
        const guardat = window.localStorage.getItem(STORAGE_TEMA);
        if (TEMES.some((t) => t.id === guardat)) inicial = guardat;
    } catch {
        // Ignorem
    }

    aplicarTema(inicial, false);

    document.querySelectorAll('[data-tema-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const actual = document.documentElement.dataset.theme || 'dia';
            const idx = TEMES.findIndex((t) => t.id === actual);
            const seguent = TEMES[(idx + 1) % TEMES.length];
            aplicarTema(seguent.id, true);
        });
    });
}

function configurarNavegacio() {
    document.querySelectorAll('.nav-pill[data-seccion]').forEach((btn) => {
        btn.addEventListener('click', () => {
            mostrarSeccion(btn.dataset.seccion);
        });
    });

    document.getElementById('brand-home-btn')?.addEventListener('click', () => {
        mostrarSeccion(seccioInicial());
    });

    window.addEventListener('resize', () => {
        const secInici = document.getElementById('sec-inici');
        if (secInici && !secInici.classList.contains('hidden') && !esEscriptori()) {
            mostrarSeccion('captura');
        }
    });

    document.getElementById('btn-anar-nou-punt')?.addEventListener('click', () => {
        mostrarSeccion('punto');
        document.getElementById('form-punto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.getElementById('nuevo-numero-sonda')?.focus();
    });

    document.getElementById('btn-saltar-form-punt')?.addEventListener('click', () => {
        document.getElementById('form-punto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.getElementById('nuevo-numero-sonda')?.focus();
    });
}

function configurarRosaVents() {
    const input = document.getElementById('viento-dir');
    const chips = Array.from(document.querySelectorAll('#rosa-vents [data-vent]'));
    if (!input || chips.length === 0) return;

    const sincronitzar = () => {
        const valor = input.value.trim().toLowerCase();
        chips.forEach((chip) => {
            chip.classList.toggle('active', chip.dataset.vent.toLowerCase() === valor);
        });
    };

    chips.forEach((chip) => {
        chip.addEventListener('click', () => {
            const direccio = chip.dataset.vent;
            if (input.value.trim().toLowerCase() === direccio.toLowerCase()) {
                input.value = '';
            } else {
                input.value = direccio;
            }
            sincronitzar();
        });
    });

    input.addEventListener('input', sincronitzar);
}

function configurarGrupsPills() {
    document.querySelectorAll('[data-pill-group]').forEach((group) => {
        const targetId = group.dataset.pillGroup;
        const isMulti = group.dataset.multi === 'true';
        const hiddenInput = document.getElementById(targetId);
        const buttons = Array.from(group.querySelectorAll('button[data-value]'));
        if (!hiddenInput || buttons.length === 0) return;

        const syncMultiValue = () => {
            const actius = buttons
                .filter((b) => b.classList.contains('active'))
                .map((b) => b.dataset.value);
            hiddenInput.value = actius.join(',');
        };

        buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!isMulti) {
                    hiddenInput.value = btn.dataset.value;
                    buttons.forEach((b) => b.classList.toggle('active', b === btn));
                    return;
                }

                const isActive = btn.classList.contains('active');
                const activeCount = buttons.filter((b) => b.classList.contains('active')).length;
                if (isActive && activeCount <= 1) {
                    // Sempre ha de quedar almenys una opció seleccionada
                    return;
                }
                btn.classList.toggle('active', !isActive);
                syncMultiValue();
            });
        });
    });
}

function reiniciarPillsQualitatius() {
    Object.entries(PILL_DEFAULTS).forEach(([id, defaultVal]) => {
        const hiddenInput = document.getElementById(id);
        const group = document.querySelector(`[data-pill-group="${id}"]`);
        if (hiddenInput) hiddenInput.value = defaultVal;
        if (group) {
            group.querySelectorAll('button[data-value]').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.value === defaultVal);
            });
        }
    });
}

function configurarEstatCel() {
    const hiddenInput = document.getElementById('cielo-estado');
    const chips = Array.from(document.querySelectorAll('#grup-cel [data-cel]'));
    if (!hiddenInput || chips.length === 0) return;

    const sincronitzar = () => {
        const valor = hiddenInput.value.trim();
        chips.forEach((chip) => {
            chip.classList.toggle('active', chip.dataset.cel === valor);
        });
    };

    chips.forEach((chip) => {
        chip.addEventListener('click', () => {
            const cel = chip.dataset.cel;
            hiddenInput.value = hiddenInput.value === cel ? '' : cel;
            sincronitzar();
        });
    });

    hiddenInput.addEventListener('change', sincronitzar);
}

function establirEstatCel(valor) {
    const hiddenInput = document.getElementById('cielo-estado');
    if (!hiddenInput) return;
    hiddenInput.value = valor ? String(valor) : '';
    hiddenInput.dispatchEvent(new Event('change'));
}

function configurarModalitat() {
    const hiddenInput = document.getElementById('modalidad');
    const chips = Array.from(document.querySelectorAll('#grup-modalitat [data-modalitat]'));
    if (!hiddenInput || chips.length === 0) return;

    const sincronitzar = () => {
        const valor = hiddenInput.value.trim();
        chips.forEach((chip) => {
            chip.classList.toggle('active', chip.dataset.modalitat === valor);
        });
    };

    chips.forEach((chip) => {
        chip.addEventListener('click', () => {
            const mod = chip.dataset.modalitat;
            hiddenInput.value = hiddenInput.value === mod ? '' : mod;
            sincronitzar();
        });
    });

    hiddenInput.addEventListener('change', sincronitzar);
}

function establirModalitat(valor) {
    const hiddenInput = document.getElementById('modalidad');
    if (!hiddenInput) return;
    hiddenInput.value = valor ? String(valor) : '';
    hiddenInput.dispatchEvent(new Event('change'));
}

function reiniciarControlsTactils() {
    document.querySelectorAll('#rosa-vents [data-vent]').forEach((chip) => {
        chip.classList.remove('active');
    });
    establirEstatCel('');
    establirModalitat('');
    netejarPreviewFotoCaptura();
    actualitzarAvisTallaLegal('');
    reiniciarPillsQualitatius();
}

function configurarCampoExtensible(selectId, boxId, inputId) {
    const select = document.getElementById(selectId);
    const box = document.getElementById(boxId);
    const input = document.getElementById(inputId);

    if (!select || !box || !input) return;

    select.addEventListener('change', () => {
        const esNuevo = select.value === '__nuevo__';
        box.classList.toggle('hidden', !esNuevo);
        input.required = esNuevo;
        if (esNuevo) {
            input.focus();
        } else {
            input.value = '';
        }
    });
}

function amagarCampNovaEspecie() {
    const espBox = document.getElementById('nueva-especie-box');
    const espInput = document.getElementById('nueva-especie-input');
    if (espBox) espBox.classList.add('hidden');
    if (espInput) {
        espInput.required = false;
        espInput.value = '';
    }
}

function amagarCampsExtensibles() {
    const ceboBox = document.getElementById('nuevo-cebo-box');
    const ceboInput = document.getElementById('nuevo-cebo-input');
    const ceboNatural = document.getElementById('nuevo-cebo-natural');
    if (ceboBox) ceboBox.classList.add('hidden');
    if (ceboInput) {
        ceboInput.required = false;
        ceboInput.value = '';
    }
    if (ceboNatural) ceboNatural.checked = true;

    amagarCampNovaEspecie();
}

// =======================================================
// MÚLTIPLES ESPÈCIES PER TIRADA
// =======================================================
function renderitzarEspeciesTirada() {
    const container = document.getElementById('llista-especies-tirada');
    if (!container) return;

    if (especiesTirada.length === 0) {
        container.innerHTML = '';
        container.classList.add('hidden');
        return;
    }

    container.classList.remove('hidden');
    container.innerHTML = especiesTirada
        .map((item) => {
            const act = LABELS_ACTIVITAT[item.actividad] || item.actividad;
            const tal = formatMultiLabel(item.talla, LABELS_TALLA);
            const col = formatMultiLabel(item.altura_fondo, LABELS_COLUMNA);
            const esInferior = teTallaInferior(item.talla);
            const talHtml = esInferior
                ? `<span class="text-boia-700 font-semibold">${escapeHtml(tal)}</span>`
                : escapeHtml(tal);

            return `
                <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl ${esInferior ? 'bg-boia-50/80 border-boia-200' : 'bg-mar-50/80 border-mar-200/80'} border text-sm">
                    <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span class="font-semibold ${esInferior ? 'text-boia-700' : 'text-mar-700'}">${escapeHtml(item.especie_nombre)}</span>
                        <span class="text-xs text-abis-500">· ${escapeHtml(act)} · ${talHtml} · ${escapeHtml(col)}</span>
                    </div>
                    <button type="button"
                            class="text-abis-400 hover:text-boia-700 p-1 rounded-lg transition-colors cursor-pointer shrink-0"
                            title="Treure espècie"
                            aria-label="Treure ${escapeHtml(item.especie_nombre)}"
                            data-treure-especie="${escapeHtml(item.especie_id)}">
                        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
            `;
        })
        .join('');

    container.querySelectorAll('[data-treure-especie]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = Number(btn.dataset.treureEspecie);
            especiesTirada = especiesTirada.filter((e) => e.especie_id !== id);
            renderitzarEspeciesTirada();
        });
    });
}

async function resoldreEspecieSeleccionada() {
    const select = document.getElementById('especie-id');
    if (!select || !select.value) return null;

    let especieId = select.value;
    let especieNombre = '';

    if (especieId === '__nuevo__') {
        const nomEspecie = String(document.getElementById('nueva-especie-input')?.value || '').trim();
        if (!nomEspecie) {
            throw new Error('Indica el nom de la nova espècie abans de continuar.');
        }

        const novaEspecie = await apiFetch('/especies', {
            method: 'POST',
            body: JSON.stringify({ nombre: nomEspecie }),
        });
        especieId = String(novaEspecie.id);
        especieNombre = novaEspecie.nombre;
        await carregarEspecies();
        amagarCampNovaEspecie();
    } else {
        const found = catalegEspecies.find((e) => String(e.id) === String(especieId));
        especieNombre = found ? found.nombre : select.options[select.selectedIndex]?.textContent || '';
    }

    return {
        especie_id: Number(especieId),
        especie_nombre: especieNombre,
        actividad: document.getElementById('actividad')?.value || 'Normal',
        talla: document.getElementById('talla')?.value || 'Mediano',
        altura_fondo: document.getElementById('altura-fondo')?.value || 'Fondo',
    };
}

function afegirOActualitzarEspecieLlista(entry) {
    const idx = especiesTirada.findIndex((e) => e.especie_id === entry.especie_id);
    if (idx >= 0) {
        especiesTirada[idx] = entry;
        return 'updated';
    }
    especiesTirada.push(entry);
    return 'added';
}

function configurarAfegirEspecie() {
    const btn = document.getElementById('btn-afegir-especie');
    const select = document.getElementById('especie-id');
    if (!btn || !select) return;

    btn.addEventListener('click', async () => {
        if (!select.value) {
            mostrarToast('Selecciona primer una espècie per afegir-la.', 'info');
            select.focus();
            return;
        }

        btn.disabled = true;
        try {
            const entry = await resoldreEspecieSeleccionada();
            if (!entry) return;

            const action = afegirOActualitzarEspecieLlista(entry);
            renderitzarEspeciesTirada();
            select.value = '';
            reiniciarPillsQualitatius();

            mostrarToast(
                action === 'updated'
                    ? `${entry.especie_nombre} actualitzada a la tirada.`
                    : `${entry.especie_nombre} afegida a la tirada.`,
                'info'
            );
        } catch (error) {
            mostrarToast(error.message, 'error');
        } finally {
            btn.disabled = false;
        }
    });
}

// =======================================================
// MAPA INTERACTIU DE MARQUES (LEAFLET + OPENSEAMAP)
// =======================================================
function configurarControlsMapa() {
    document.querySelectorAll('[data-capa-mapa]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const capa = btn.dataset.capaMapa;
            if (!mapaPunts || capa === capaActualMapa) return;
            capaActualMapa = capa;
            document.querySelectorAll('[data-capa-mapa]').forEach((b) => {
                b.classList.toggle('active', b.dataset.capaMapa === capa);
            });
            if (capa === 'satellit') {
                if (capaNautica) mapaPunts.removeLayer(capaNautica);
                if (capaSatellit) capaSatellit.addTo(mapaPunts);
            } else {
                if (capaSatellit) mapaPunts.removeLayer(capaSatellit);
                if (capaNautica) capaNautica.addTo(mapaPunts);
            }
            if (capaOpenSeaMap) capaOpenSeaMap.bringToFront();
        });
    });

    document.getElementById('btn-marcar-mapa')?.addEventListener('click', () => {
        modeMarcarMapa = !modeMarcarMapa;
        const btn = document.getElementById('btn-marcar-mapa');
        const avis = document.getElementById('avis-marcar-mapa');
        if (btn) {
            btn.classList.toggle('bg-mar-600', modeMarcarMapa);
            btn.classList.toggle('text-white', modeMarcarMapa);
            btn.classList.toggle('border-mar-600', modeMarcarMapa);
        }
        if (avis) avis.classList.toggle('hidden', !modeMarcarMapa);
    });

    document.getElementById('btn-veure-tots-punts')?.addEventListener('click', () => {
        filtreMapaActiu = false;
        ajustarVistaMapaATots();
        renderitzarLlistaPunts(catalegPunts, false);
    });
}

function inicialitzarOActualitzarMapa() {
    const mapaEl = document.getElementById('mapa-punts');
    const offlineAvis = document.getElementById('mapa-offline-avis');
    if (!mapaEl) return;

    if (typeof window.L === 'undefined') {
        mapaEl.classList.add('hidden');
        if (offlineAvis) offlineAvis.classList.remove('hidden');
        return;
    }

    mapaEl.classList.remove('hidden');
    if (offlineAvis) offlineAvis.classList.add('hidden');

    if (!mapaPunts) {
        const L = window.L;
        mapaPunts = L.map(mapaEl, {
            center: [39.6, 2.9], // Mallorca / Balears per defecte fins que hi hagi punts
            zoom: 10,
            zoomControl: true,
        });

        capaNautica = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap',
        });

        capaSatellit = L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            {
                maxZoom: 18,
                attribution: '&copy; Esri',
            }
        );

        capaOpenSeaMap = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
            maxZoom: 18,
            opacity: 0.9,
            attribution: '&copy; OpenSeaMap',
        });

        capaNautica.addTo(mapaPunts);
        capaOpenSeaMap.addTo(mapaPunts);
        grupMarcadors = L.layerGroup().addTo(mapaPunts);

        mapaPunts.on('moveend zoomend', () => {
            if (ignorarMoveEnd || catalegPunts.length === 0) return;
            sincronitzarLlistaAmbMapa();
        });

        mapaPunts.on('click', (e) => {
            if (!modeMarcarMapa) return;
            const lat = e.latlng.lat;
            const lon = e.latlng.lng;

            const latInput = document.getElementById('nuevo-latitud');
            const lonInput = document.getElementById('nuevo-longitud');
            if (latInput) latInput.value = lat.toFixed(7);
            if (lonInput) lonInput.value = lon.toFixed(7);

            if (marcadorTemp) mapaPunts.removeLayer(marcadorTemp);
            marcadorTemp = L.marker([lat, lon], {
                icon: L.divIcon({
                    className: '',
                    html: '<span class="bitarec-pin bitarec-pin-temp">Nou</span>',
                    iconSize: [40, 22],
                    iconAnchor: [20, 11],
                }),
            }).addTo(mapaPunts);

            // Sortim del mode marcar
            modeMarcarMapa = false;
            const btn = document.getElementById('btn-marcar-mapa');
            const avis = document.getElementById('avis-marcar-mapa');
            btn?.classList.remove('bg-mar-600', 'text-white', 'border-mar-600');
            avis?.classList.add('hidden');

            document.getElementById('form-punto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            mostrarToast('Coordenades omplertes des del mapa!', 'ok');
        });
    }

    setTimeout(() => {
        if (!mapaPunts) return;
        mapaPunts.invalidateSize();
        actualitzarMarcadorsMapa(true);
    }, 60);
}

function ajustarVistaMapaATots() {
    if (!mapaPunts || catalegPunts.length === 0 || typeof window.L === 'undefined') return;
    ignorarMoveEnd = true;
    const coords = catalegPunts.map((p) => [p.latitud, p.longitud]);
    if (coords.length === 1) {
        mapaPunts.setView(coords[0], 14);
    } else {
        mapaPunts.fitBounds(window.L.latLngBounds(coords), { padding: [36, 36], maxZoom: 15 });
    }
    setTimeout(() => {
        ignorarMoveEnd = false;
    }, 250);
}

function actualitzarMarcadorsMapa(ajustarVista = false) {
    if (!mapaPunts || !grupMarcadors || typeof window.L === 'undefined') return;
    const L = window.L;
    grupMarcadors.clearLayers();

    catalegPunts.forEach((p) => {
        const num = String(p.numero_sonda).padStart(3, '0');
        const marker = L.marker([p.latitud, p.longitud], {
            icon: L.divIcon({
                className: '',
                html: `<span class="bitarec-pin">${escapeHtml(num)}</span>`,
                iconSize: [38, 22],
                iconAnchor: [19, 11],
            }),
        });

        const detalls = [];
        if (p.profundidad_m !== null) detalls.push(`${p.profundidad_m} m`);
        if (p.tipo_fondo) detalls.push(p.tipo_fondo);

        const popupHtml = `
            <div style="min-width:150px;">
                <p style="font-weight:700;margin:0 0 2px 0;font-size:13px;">Punt ${escapeHtml(num)}${p.nombre ? ` · ${escapeHtml(p.nombre)}` : ''}</p>
                ${detalls.length ? `<p style="margin:0 0 8px 0;font-size:11px;opacity:0.75;">${escapeHtml(detalls.join(' · '))}</p>` : ''}
                <button type="button"
                        data-popup-usar-punt="${escapeHtml(p.id)}"
                        style="width:100%;padding:5px 10px;border-radius:8px;background:#145580;color:#fff;font-size:12px;font-weight:600;border:0;cursor:pointer;">
                    Usar a Captura
                </button>
            </div>
        `;
        marker.bindPopup(popupHtml);
        marker.on('popupopen', (ev) => {
            const btn = ev.popup.getElement()?.querySelector('[data-popup-usar-punt]');
            if (btn) {
                btn.addEventListener('click', () => {
                    const select = document.getElementById('punto-id');
                    if (select) {
                        select.value = btn.dataset.popupUsarPunt;
                        carregarResumPunt(select.value);
                    }
                    mapaPunts.closePopup();
                    mostrarSeccion('captura');
                    mostrarToast(`Punt ${num} seleccionat per a la tirada.`, 'info');
                });
            }
        });

        grupMarcadors.addLayer(marker);
    });

    if (ajustarVista) {
        filtreMapaActiu = false;
        ajustarVistaMapaATots();
    }
}

function sincronitzarLlistaAmbMapa() {
    if (!mapaPunts || catalegPunts.length === 0) return;
    const bounds = mapaPunts.getBounds();
    const visibles = catalegPunts.filter((p) => bounds.contains([p.latitud, p.longitud]));
    const estaFiltrat = visibles.length < catalegPunts.length;
    filtreMapaActiu = estaFiltrat;
    renderitzarLlistaPunts(visibles, estaFiltrat);
}

// =======================================================
// CATÀLEGS I LLISTA DE PUNTS
// =======================================================
function renderitzarLlistaPunts(punts, compacte = false) {
    const llista = document.getElementById('llista-punts');
    const comptador = document.getElementById('comptador-punts');
    const infoFiltre = document.getElementById('info-filtre-mapa');
    const btnVeureTots = document.getElementById('btn-veure-tots-punts');

    if (comptador) {
        if (compacte) {
            comptador.textContent = `${punts.length} de ${catalegPunts.length}`;
        } else {
            comptador.textContent = punts.length === 1 ? '1 punt' : `${punts.length} punts`;
        }
    }
    if (btnVeureTots) btnVeureTots.classList.toggle('hidden', !compacte);
    if (infoFiltre) {
        if (compacte) {
            infoFiltre.textContent = `Mostrant ${punts.length} de ${catalegPunts.length} marques visibles en aquesta zona del mapa (vista compacta).`;
            infoFiltre.classList.remove('hidden');
        } else {
            infoFiltre.classList.add('hidden');
        }
    }
    if (!llista) return;

    if (punts.length === 0) {
        llista.innerHTML = compacte
            ? '<p class="text-sm text-abis-400 italic">Cap marca en aquesta zona del mapa. Allunya el zoom o clica «Veure tots».</p>'
            : '<p class="text-sm text-abis-400 italic">Encara no tens cap marca de sonda guardada. Afegeix la primera al formulari de sota.</p>';
        return;
    }

    llista.innerHTML = punts
        .map((p) => {
            const num = String(p.numero_sonda).padStart(3, '0');
            const prof = p.profundidad_m !== null ? `${p.profundidad_m} m` : 'Prof. n/d';
            const lat = Number(p.latitud).toFixed(5);
            const lon = Number(p.longitud).toFixed(5);
            const nomHtml = p.nombre
                ? `<p class="${compacte ? 'text-xs' : 'text-sm'} font-semibold text-abis-900 truncate">${escapeHtml(p.nombre)}</p>`
                : '';
            const fonsHtml =
                !compacte && p.tipo_fondo
                    ? `<span class="px-2 py-0.5 rounded-md bg-mar-50 border border-mar-200/80 text-mar-700 text-[11px] font-medium">${escapeHtml(p.tipo_fondo)}</span>`
                    : '';

            return `
                <div class="flex items-center justify-between gap-2.5 ${compacte ? 'px-2.5 py-2' : 'p-3'} rounded-xl bg-carta-100 border border-carta-300/80">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <button type="button"
                                data-centrar-punt="${escapeHtml(p.id)}"
                                title="Centrar al mapa"
                                class="px-2.5 py-1 rounded-lg bg-llauto-50 border border-llauto-200 text-llauto-600 text-xs font-semibold tabular-nums shrink-0 cursor-pointer hover:bg-llauto-100 transition-colors">
                            Punt ${escapeHtml(num)}
                        </button>
                        <div class="min-w-0 ${compacte ? '' : 'space-y-0.5'}">
                            ${nomHtml}
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-xs font-medium text-abis-700 tabular-nums">${escapeHtml(prof)}${compacte && p.tipo_fondo ? ` · ${escapeHtml(p.tipo_fondo)}` : ''}</span>
                                ${fonsHtml}
                            </div>
                            ${compacte ? '' : `<p class="text-xs text-abis-400 tabular-nums truncate">${escapeHtml(lat)}, ${escapeHtml(lon)}</p>`}
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button"
                                class="btn-secundario"
                                data-usar-punt="${escapeHtml(p.id)}">
                            Usar
                        </button>
                        <button type="button"
                                class="inline-flex items-center justify-center p-1.5 rounded-xl border border-carta-300 bg-carta-50 text-abis-400 hover:text-mar-700 hover:bg-mar-50 hover:border-mar-200 transition-colors cursor-pointer"
                                title="Editar marca"
                                aria-label="Editar Punt ${escapeHtml(num)}"
                                data-editar-punt="${escapeHtml(p.id)}">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M12 20h9"/>
                                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                            </svg>
                        </button>
                        <button type="button"
                                class="inline-flex items-center justify-center p-1.5 rounded-xl border border-carta-300 bg-carta-50 text-abis-400 hover:text-boia-700 hover:bg-boia-50 hover:border-boia-200 transition-colors cursor-pointer"
                                title="Eliminar marca"
                                aria-label="Eliminar Punt ${escapeHtml(num)}"
                                data-eliminar-punt="${escapeHtml(p.id)}"
                                data-eliminar-num="${escapeHtml(num)}">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                        </button>
                    </div>
                </div>
            `;
        })
        .join('');

    llista.querySelectorAll('[data-centrar-punt]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const p = catalegPunts.find((item) => String(item.id) === String(btn.dataset.centrarPunt));
            if (p && mapaPunts) {
                mapaPunts.setView([p.latitud, p.longitud], Math.max(mapaPunts.getZoom(), 14), { animate: true });
                document.getElementById('card-mapa-punts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    llista.querySelectorAll('[data-usar-punt]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const select = document.getElementById('punto-id');
            if (select) {
                select.value = btn.dataset.usarPunt;
                carregarResumPunt(select.value);
            }
            mostrarSeccion('captura');
            mostrarToast('Punt seleccionat per a la nova tirada.', 'info');
        });
    });

    llista.querySelectorAll('[data-editar-punt]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const punt = catalegPunts.find((p) => String(p.id) === String(btn.dataset.editarPunt));
            if (punt) iniciarEdicioPunt(punt);
        });
    });

    llista.querySelectorAll('[data-eliminar-punt]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.eliminarPunt;
            const num = btn.dataset.eliminarNum;
            if (!window.confirm(`Vols eliminar la marca Punt ${num}?`)) return;

            btn.disabled = true;
            try {
                await apiFetch(`/puntos/${id}`, { method: 'DELETE' });
                if (editingPuntId && String(editingPuntId) === String(id)) {
                    cancelarEdicioPunt();
                }
                await carregarPunts();
                mostrarToast(`Marca Punt ${num} eliminada.`, 'ok');
            } catch (error) {
                mostrarToast(error.message, 'error');
                btn.disabled = false;
            }
        });
    });
}

function omplirSelectFiltre(selectId, items, placeholderText, labelFn) {
    const select = document.getElementById(selectId);
    if (!select) return;

    const previ = select.value;
    select.innerHTML = '';

    const def = document.createElement('option');
    def.value = '';
    def.textContent = placeholderText;
    select.appendChild(def);

    items.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = String(item.id);
        opt.textContent = labelFn(item);
        select.appendChild(opt);
    });

    if (previ && items.some((i) => String(i.id) === String(previ))) {
        select.value = String(previ);
    }
}

async function carregarPunts(selectedId = null) {
    const select = document.getElementById('punto-id');
    const btnAnarNouPunt = document.getElementById('btn-anar-nou-punt');
    if (!select) return;

    const previ = selectedId ?? select.value;
    let punts;
    try {
        punts = await apiFetch('/puntos');
        guardarCacheLocal('puntos', punts);
    } catch (error) {
        const cached = llegirCacheLocal('puntos');
        if (cached) {
            punts = cached;
        } else {
            throw error;
        }
    }
    catalegPunts = punts;

    renderitzarLlistaPunts(punts, false);
    if (mapaPunts) {
        actualitzarMarcadorsMapa(!filtreMapaActiu);
    }
    omplirSelectFiltre('filtre-punt', punts, 'Tots els punts', formatEtiquetaPunt);

    select.innerHTML = '';

    if (punts.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Cap punt creat encara';
        select.appendChild(opt);
        if (btnAnarNouPunt) btnAnarNouPunt.classList.remove('hidden');
        return;
    }

    if (btnAnarNouPunt) btnAnarNouPunt.classList.add('hidden');

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Selecciona un punt...';
    select.appendChild(placeholder);

    punts.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = String(p.id);
        opt.textContent = formatEtiquetaPunt(p);
        select.appendChild(opt);
    });

    if (previ && punts.some((p) => String(p.id) === String(previ))) {
        select.value = String(previ);
        carregarResumPunt(select.value);
    } else {
        carregarResumPunt('');
    }

    renderitzarPanellInici();
}

// =======================================================
// ESTADÍSTIQUES GLOBALS I MINI-RESUM PER PUNT
// =======================================================
async function carregarResumPunt(puntId) {
    const box = document.getElementById('resum-punt-captura');
    if (!box) return;

    if (!puntId) {
        box.innerHTML = '';
        box.classList.add('hidden');
        return;
    }

    try {
        const info = await apiFetch(`/estadistiques/punt/${puntId}`);
        if (!info || info.total_tirades === 0) {
            box.innerHTML = '<p class="text-abis-500">Primera tirada en aquest punt — encara no hi ha històric.</p>';
            box.classList.remove('hidden');
            return;
        }

        const chips = [];
        chips.push(`<strong>${info.total_tirades} ${info.total_tirades === 1 ? 'tirada' : 'tirades'}</strong>`);
        if (info.millor_esquer) chips.push(`Millor esquer: <strong>${escapeHtml(info.millor_esquer)}</strong>`);
        if (info.millor_marea) chips.push(`Marea: <strong>${escapeHtml(info.millor_marea)}</strong>`);
        if (info.millor_vent) chips.push(`Vent: <strong>${escapeHtml(info.millor_vent)}</strong>`);

        const espText =
            info.especies_habituals && info.especies_habituals.length > 0
                ? info.especies_habituals.map((e) => `${escapeHtml(e.nombre)} (${e.vegades})`).join(', ')
                : 'Sense espècies registrades encara';

        box.innerHTML = `
            <p class="text-mar-700">${chips.join(' · ')}</p>
            <p class="text-abis-500">Espècies habituals: <span class="text-abis-700 font-medium">${espText}</span></p>
        `;
        box.classList.remove('hidden');
    } catch {
        box.classList.add('hidden');
    }
}

function renderBarRow(label, sublabel, value, maxVal, colorClass = 'bg-mar-600', extraAttrs = '') {
    const pct = maxVal > 0 ? Math.max(6, Math.round((value / maxVal) * 100)) : 0;
    return `
        <div class="space-y-1" ${extraAttrs}>
            <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-medium text-abis-900 truncate">${label}</span>
                <span class="text-abis-500 tabular-nums shrink-0">${sublabel}</span>
            </div>
            <div class="w-full h-2 rounded-full bg-carta-200 overflow-hidden">
                <div class="h-full rounded-full ${colorClass}" style="width:${pct}%"></div>
            </div>
        </div>
    `;
}

function renderitzarEstadistiques(stats) {
    const container = document.getElementById('contingut-estadistiques');
    if (!container) return;

    const r = stats.resum || {};
    if (!r.total_tirades) {
        container.innerHTML = `
            <div class="card-nautica text-center py-8 space-y-3">
                <p class="font-serif text-lg text-abis-700">Encara no hi ha prou dades per a estadístiques.</p>
                <p class="text-xs text-abis-400">Quan registris les primeres tirades veuràs aquí els millors punts, esquers, franges i patrons.</p>
                <button type="button" id="btn-stats-primera-tirada" class="btn-secundario">Anar a Captura</button>
            </div>
        `;
        document.getElementById('btn-stats-primera-tirada')?.addEventListener('click', () => {
            mostrarSeccion('captura');
        });
        return;
    }

    // 1. Targetes KPI (amb accents de color nàutics)
    const kpiHtml = `
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div class="card-nautica kpi-mar p-4 text-center">
                <p class="text-[11px] uppercase tracking-wider text-mar-700 font-semibold">Tirades</p>
                <p class="font-serif text-3xl font-semibold text-mar-700 mt-1 tabular-nums">${r.total_tirades}</p>
            </div>
            <div class="card-nautica kpi-llauto p-4 text-center">
                <p class="text-[11px] uppercase tracking-wider text-llauto-600 font-semibold">Dies de pesca</p>
                <p class="font-serif text-3xl font-semibold text-llauto-600 mt-1 tabular-nums">${r.dies_pesca}</p>
            </div>
            <div class="card-nautica kpi-posidonia p-4 text-center">
                <p class="text-[11px] uppercase tracking-wider text-posidonia-700 font-semibold">Captures</p>
                <p class="font-serif text-3xl font-semibold text-posidonia-700 mt-1 tabular-nums">${r.total_captures}</p>
            </div>
            <div class="card-nautica kpi-llauto p-4 text-center">
                <p class="text-[11px] uppercase tracking-wider text-llauto-600 font-semibold">Pes acumulat</p>
                <p class="font-serif text-3xl font-semibold text-llauto-600 mt-1 tabular-nums">${Number(r.pes_total_kg || 0)} kg</p>
            </div>
            <div class="card-nautica kpi-boia p-4 text-center col-span-2 sm:col-span-1">
                <p class="text-[11px] uppercase tracking-wider text-boia-700 font-semibold">&lt; Mínima</p>
                <p class="font-serif text-3xl font-semibold text-boia-700 mt-1 tabular-nums">${r.percent_sota_minima}%</p>
            </div>
        </div>
    `;

    // 2. Top Punts
    const maxPuntVal = Math.max(1, ...(stats.top_punts || []).map((p) => p.captures || p.tirades));
    const puntsRows =
        (stats.top_punts || []).length > 0
            ? stats.top_punts
                  .map((p) => {
                      const num = String(p.numero_sonda).padStart(3, '0');
                      const nom = p.nombre ? ` · ${escapeHtml(p.nombre)}` : '';
                      const sub = `${p.captures} cap. · ${p.tirades} tir.`;
                      return `<button type="button" data-stat-punt="${escapeHtml(p.id)}" class="w-full text-left hover:opacity-85 transition-opacity cursor-pointer">
                          ${renderBarRow(`Punt ${escapeHtml(num)}${nom}`, sub, p.captures || p.tirades, maxPuntVal, 'bg-llauto-500')}
                      </button>`;
                  })
                  .join('')
            : '<p class="text-xs text-abis-400 italic">Sense dades encara.</p>';

    // 3. Top Espècies
    const maxEspVal = Math.max(1, ...(stats.top_especies || []).map((e) => e.vegades));
    const especiesRows =
        (stats.top_especies || []).length > 0
            ? stats.top_especies
                  .map((e) => {
                      const extra = e.sota_minima_count > 0 ? ` (${e.sota_minima_count} < mín.)` : '';
                      return renderBarRow(escapeHtml(e.nombre), `${e.vegades}x${extra}`, e.vegades, maxEspVal, 'bg-mar-600');
                  })
                  .join('')
            : '<p class="text-xs text-abis-400 italic">Cap espècie registrada encara.</p>';

    // 4. Esquers + Natural vs Artificial
    const nat = stats.natural_vs_artificial?.natural || { tirades: 0, captures: 0 };
    const art = stats.natural_vs_artificial?.artificial || { tirades: 0, captures: 0 };
    const totalNatArt = nat.tirades + art.tirades;
    const natPct = totalNatArt > 0 ? Math.round((nat.tirades / totalNatArt) * 100) : 0;
    const artPct = totalNatArt > 0 ? 100 - natPct : 0;

    const maxEsquerVal = Math.max(1, ...(stats.top_esquers || []).map((c) => c.captures || c.tirades));
    const esquersRows =
        (stats.top_esquers || []).length > 0
            ? stats.top_esquers
                  .map((c) =>
                      renderBarRow(
                          `${escapeHtml(c.nombre)}${c.es_natural ? '' : ' (art.)'}`,
                          `${c.captures} cap. · ${c.tirades} tir.`,
                          c.captures || c.tirades,
                          maxEsquerVal,
                          c.es_natural ? 'bg-posidonia-600' : 'bg-mar-500'
                      )
                  )
                  .join('')
            : '<p class="text-xs text-abis-400 italic">Sense dades encara.</p>';

    // 5. Franges horàries + Columna + Talles
    const maxFranja = Math.max(1, ...(stats.per_franja || []).map((f) => f.captures || f.tirades));
    const frangesRows =
        (stats.per_franja || []).length > 0
            ? stats.per_franja
                  .map((f) =>
                      renderBarRow(
                          escapeHtml(f.franja),
                          `${f.captures} cap. · ${f.tirades} tir.`,
                          f.captures || f.tirades,
                          maxFranja,
                          'bg-mar-600'
                      )
                  )
                  .join('')
            : '<p class="text-xs text-abis-400 italic">Sense dades encara.</p>';

    const columnaPills =
        (stats.per_columna || []).length > 0
            ? stats.per_columna
                  .map(
                      (c) =>
                          `<span class="px-2.5 py-1 rounded-lg bg-mar-50 border border-mar-200/80 text-xs text-mar-700 font-medium tabular-nums">${escapeHtml(LABELS_COLUMNA[c.columna] || c.columna)}: <strong>${c.total}</strong></span>`
                  )
                  .join('')
            : '<span class="text-xs text-abis-400 italic">Sense dades</span>';

    const tallaPills =
        (stats.per_talla || []).length > 0
            ? stats.per_talla
                  .map((t) => {
                      const esInf = t.talla === 'Inferior minima';
                      return `<span class="px-2.5 py-1 rounded-lg border text-xs font-medium tabular-nums ${
                          esInf
                              ? 'bg-boia-50 border-boia-200 text-boia-700'
                              : 'bg-carta-100 border-carta-300 text-abis-700'
                      }">${escapeHtml(LABELS_TALLA[t.talla] || t.talla)}: <strong>${t.total}</strong></span>`;
                  })
                  .join('')
            : '<span class="text-xs text-abis-400 italic">Sense dades</span>';

    const renderCondPills = (arr, key) =>
        arr && arr.length > 0
            ? arr
                  .map(
                      (item) =>
                          `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700 tabular-nums">${escapeHtml(item[key])}: <strong>${item.captures}</strong> cap. (${item.tirades})</span>`
                  )
                  .join('')
            : '<span class="text-xs text-abis-400 italic">Sense registres</span>';

    const maxModVal = Math.max(1, ...(stats.per_modalitat || []).map((m) => m.captures || m.tirades));
    const modalitatRows =
        (stats.per_modalitat || []).length > 0
            ? stats.per_modalitat
                  .map((m) =>
                      renderBarRow(
                          escapeHtml(m.modalitat),
                          `${m.captures} cap. · ${m.tirades} tir.`,
                          m.captures || m.tirades,
                          maxModVal,
                          'bg-posidonia-600'
                      )
                  )
                  .join('')
            : '<p class="text-xs text-abis-400 italic">Encara no has marcat modalitats a les tirades.</p>';

    const llunaPills =
        (stats.per_lluna || []).length > 0
            ? stats.per_lluna
                  .map(
                      (l) =>
                          `<span class="px-2.5 py-1 rounded-lg bg-mar-50 border border-mar-200/80 text-xs text-mar-700 font-medium tabular-nums">${escapeHtml(l.emoji)} ${escapeHtml(l.nom)}: <strong>${l.captures}</strong> cap. (${l.tirades})</span>`
                  )
                  .join('')
            : '<span class="text-xs text-abis-400 italic">Sense registres</span>';

    container.innerHTML = `
        ${kpiHtml}

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div class="card-nautica card-accent-llauto space-y-3">
                <h2 class="card-titol">Millors punts de sonda</h2>
                <div class="space-y-3">${puntsRows}</div>
                <p class="text-[11px] text-abis-400 pt-1">Toca un punt per filtrar les seves tirades a la Bitàcora.</p>
            </div>

            <div class="card-nautica card-accent-mar space-y-3">
                <h2 class="card-titol">Espècies més capturades</h2>
                <div class="space-y-3">${especiesRows}</div>
            </div>

            <div class="card-nautica card-accent-posidonia space-y-3 md:col-span-2 lg:col-span-1">
                <h2 class="card-titol">Rendiment d'esquers</h2>
                <div class="p-3 rounded-xl bg-carta-100 border border-carta-200 space-y-1.5">
                    <div class="flex items-center justify-between text-xs font-medium">
                        <span class="text-posidonia-700">Natural: ${natPct}% (${nat.captures} cap.)</span>
                        <span class="text-mar-700">Artificial: ${artPct}% (${art.captures} cap.)</span>
                    </div>
                    <div class="w-full h-2.5 rounded-full bg-mar-500 overflow-hidden flex">
                        <div class="h-full bg-posidonia-600" style="width:${natPct}%"></div>
                    </div>
                </div>
                <div class="space-y-3 pt-1">${esquersRows}</div>
            </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div class="card-nautica card-accent-mar space-y-3">
                <h2 class="card-titol">Franges horàries</h2>
                <div class="space-y-3">${frangesRows}</div>
            </div>

            <div class="card-nautica card-accent-posidonia space-y-3">
                <h2 class="card-titol">Modalitats de pesca</h2>
                <div class="space-y-3">${modalitatRows}</div>
                <div class="pt-2 space-y-1.5">
                    <p class="text-xs font-semibold uppercase tracking-wider text-abis-400">Fases lunars</p>
                    <div class="flex flex-wrap gap-1.5">${llunaPills}</div>
                </div>
            </div>

            <div class="card-nautica card-accent-llauto space-y-4 md:col-span-2 lg:col-span-1">
                <h2 class="card-titol">Patrons i condicions</h2>
                <div class="space-y-1.5">
                    <p class="text-xs font-semibold uppercase tracking-wider text-abis-400">Columna d'aigua</p>
                    <div class="flex flex-wrap gap-1.5">${columnaPills}</div>
                </div>
                <div class="space-y-1.5">
                    <p class="text-xs font-semibold uppercase tracking-wider text-abis-400">Distribució de talles</p>
                    <div class="flex flex-wrap gap-1.5">${tallaPills}</div>
                </div>
                <div class="space-y-1.5">
                    <p class="text-xs font-semibold uppercase tracking-wider text-abis-400">Marea</p>
                    <div class="flex flex-wrap gap-1.5">${renderCondPills(stats.per_marea, 'marea')}</div>
                </div>
                <div class="space-y-1.5">
                    <p class="text-xs font-semibold uppercase tracking-wider text-abis-400">Vent</p>
                    <div class="flex flex-wrap gap-1.5">${renderCondPills(stats.per_vent, 'vent')}</div>
                </div>
                <div class="space-y-1.5">
                    <p class="text-xs font-semibold uppercase tracking-wider text-abis-400">Estat del cel</p>
                    <div class="flex flex-wrap gap-1.5">${renderCondPills(stats.per_cel, 'cel')}</div>
                </div>
            </div>
        </div>
    `;

    container.querySelectorAll('[data-stat-punt]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const filtrePunt = document.getElementById('filtre-punt');
            if (filtrePunt) filtrePunt.value = btn.dataset.statPunt;
            mostrarSeccion('historial');
        });
    });
}

async function carregarEstadistiques() {
    try {
        const stats = await apiFetch('/estadistiques');
        guardarCacheLocal('estadistiques', stats);
        renderitzarEstadistiques(stats);
    } catch (error) {
        const cached = llegirCacheLocal('estadistiques');
        if (cached) {
            renderitzarEstadistiques(cached);
        } else {
            mostrarToast(`No s'han pogut carregar les estadístiques: ${error.message}`, 'error');
        }
    }
}

function renderitzarRecap(recap) {
    const container = document.getElementById('contingut-recap');
    const selectAny = document.getElementById('select-recap-any');
    if (!container) return;

    if (selectAny && Array.isArray(recap.anys_disponibles)) {
        const currentVal = String(recap.any_seleccionat ?? 'tots');
        selectAny.innerHTML =
            '<option value="tots">Totes les temporades</option>' +
            recap.anys_disponibles.map((y) => `<option value="${y}">Temporada ${y}</option>`).join('');
        selectAny.value = currentVal;
    }

    const r = recap.resum || {};
    const d = recap.destacats || {};
    const titolPeriode = recap.any_seleccionat === 'tots' ? 'Històric complet' : `Temporada ${recap.any_seleccionat}`;

    if (!r.total_tirades) {
        container.innerHTML = `
            <div class="card-nautica text-center py-10 space-y-2">
                <p class="font-serif text-xl text-abis-900">Encara no hi ha sortides per generar el Recap.</p>
                <p class="text-xs text-abis-500">Quan registris tirades apareixerà aquí el teu resum mariner.</p>
            </div>
        `;
        return;
    }

    const spotlightCard = (accentClass, eyebrow, title, subtitle) => `
        <div class="p-5 rounded-2xl border ${accentClass} space-y-1.5">
            <p class="text-[11px] uppercase tracking-wider font-semibold text-abis-500">${escapeHtml(eyebrow)}</p>
            <p class="font-serif text-2xl font-semibold text-abis-900">${escapeHtml(title)}</p>
            <p class="text-xs text-abis-600 tabular-nums">${escapeHtml(subtitle)}</p>
        </div>
    `;

    const puntTitle = d.punt_estrella
        ? `Punt ${String(d.punt_estrella.numero_sonda).padStart(3, '0')}${d.punt_estrella.nombre ? ` · ${d.punt_estrella.nombre}` : ''}`
        : '—';
    const puntSub = d.punt_estrella
        ? `${d.punt_estrella.captures} captures en ${d.punt_estrella.tirades} ${d.punt_estrella.tirades === 1 ? 'tirada' : 'tirades'}`
        : 'Sense dades';

    const espTitle = d.especie_reina ? d.especie_reina.nombre : '—';
    const espSub = d.especie_reina ? `Capturada ${d.especie_reina.vegades} vegades` : 'Sense captures';

    const esqTitle = d.esquer_guanyador ? d.esquer_guanyador.nombre : '—';
    const esqSub = d.esquer_guanyador
        ? `${d.esquer_guanyador.captures} captures (${d.esquer_guanyador.es_natural ? 'Natural' : 'Artificial'})`
        : 'Sense dades';

    const llunaTitle = d.millor_lluna ? `${d.millor_lluna.emoji} ${d.millor_lluna.nom}` : '—';
    const llunaSub = d.millor_lluna
        ? `${d.millor_lluna.captures} captures · ${d.millor_lluna.tirades} tirades`
        : 'Sense dades';

    const modTitle = d.millor_modalitat ? d.millor_modalitat.modalitat : 'Sense modalitat';
    const modSub = d.millor_modalitat
        ? `${d.millor_modalitat.captures} captures · ${d.millor_modalitat.tirades} tirades`
        : 'Marca la modalitat a les properes tirades';

    const mesTitle = d.millor_mes ? d.millor_mes.nom_mes : '—';
    const mesSub = d.millor_mes
        ? `${d.millor_mes.captures} captures · ${d.millor_mes.tirades} tirades`
        : 'Sense dades';

    const franjaTitle = d.millor_franja ? d.millor_franja.franja : '—';
    const franjaSub = d.millor_franja
        ? `${d.millor_franja.captures} captures · ${d.millor_franja.tirades} tirades`
        : 'Sense dades';

    const diaTitle = d.millor_dia ? d.millor_dia.data.split('-').reverse().join('/') : '—';
    const diaSub = d.millor_dia
        ? `${d.millor_dia.captures} captures · ${d.millor_dia.tirades} tir.${d.millor_dia.pes_kg ? ` · ${d.millor_dia.pes_kg} kg` : ''}`
        : 'Sense dades';

    const fotosHtml =
        recap.fotos && recap.fotos.length > 0
            ? `
                <div class="card-nautica card-accent-mar space-y-3">
                    <div class="flex items-center justify-between gap-2 pb-2 border-b border-carta-200">
                        <h3 class="font-serif text-xl font-semibold text-abis-900">Galeria de la temporada</h3>
                        <span class="text-xs text-abis-500 tabular-nums">${r.total_fotos} ${r.total_fotos === 1 ? 'foto' : 'fotos'}</span>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        ${recap.fotos
                            .map((f) => {
                                const num = String(f.numero_sonda).padStart(3, '0');
                                const cap = `Punt ${num}${f.punto_nombre ? ` · ${f.punto_nombre}` : ''} · ${formatDataHora(f.fecha_hora)}${f.especies.length ? ` · ${f.especies.join(', ')}` : ''}`;
                                return `
                                    <button type="button"
                                            data-obrir-foto="${escapeHtml(f.url)}"
                                            data-foto-caption="${escapeHtml(cap)}"
                                            class="group relative overflow-hidden rounded-xl border border-carta-300 aspect-square bg-carta-100 cursor-pointer">
                                        <img src="${escapeHtml(f.url)}" alt="${escapeHtml(cap)}" class="foto-captura-img w-full h-full object-cover group-hover:scale-105 transition-transform">
                                        <span class="absolute bottom-1.5 left-1.5 right-1.5 px-2 py-0.5 rounded-lg bg-abis-900/75 text-white text-[10px] font-medium truncate">
                                            Punt ${escapeHtml(num)}${f.especies.length ? ` · ${escapeHtml(f.especies[0])}` : ''}
                                        </span>
                                    </button>
                                `;
                            })
                            .join('')}
                    </div>
                </div>
            `
            : '';

    container.innerHTML = `
        <!-- Hero mariner del Recap -->
        <div class="recap-hero rounded-2xl p-6 sm:p-8 shadow-md border border-mar-600/30 space-y-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p class="text-xs uppercase tracking-[0.22em] opacity-80 font-semibold">BitaRec Wrapped · ${escapeHtml(titolPeriode)}</p>
                    <h2 class="font-serif text-3xl sm:text-4xl font-semibold mt-1">El teu quadern a la mar</h2>
                </div>
                <span class="px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 text-xs font-semibold tabular-nums">
                    ${r.dies_pesca} ${r.dies_pesca === 1 ? 'dia de pesca' : 'dies de pesca'}
                </span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div class="p-3.5 rounded-xl bg-white/12 border border-white/20">
                    <p class="text-[11px] uppercase tracking-wider opacity-80">Tirades</p>
                    <p class="font-serif text-3xl font-semibold tabular-nums mt-0.5">${r.total_tirades}</p>
                </div>
                <div class="p-3.5 rounded-xl bg-white/12 border border-white/20">
                    <p class="text-[11px] uppercase tracking-wider opacity-80">Captures</p>
                    <p class="font-serif text-3xl font-semibold tabular-nums mt-0.5">${r.total_captures}</p>
                </div>
                <div class="p-3.5 rounded-xl bg-white/12 border border-white/20">
                    <p class="text-[11px] uppercase tracking-wider opacity-80">Pes acumulat</p>
                    <p class="font-serif text-3xl font-semibold tabular-nums mt-0.5">${Number(r.pes_total_kg || 0)} kg</p>
                </div>
                <div class="p-3.5 rounded-xl bg-white/12 border border-white/20">
                    <p class="text-[11px] uppercase tracking-wider opacity-80">Punts / Espècies</p>
                    <p class="font-serif text-3xl font-semibold tabular-nums mt-0.5">${r.punts_visitats} / ${r.especies_diferents}</p>
                </div>
            </div>
        </div>

        <!-- Targetes destacades -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            ${spotlightCard('recap-card-llauto', 'Punt estrella', puntTitle, puntSub)}
            ${spotlightCard('recap-card-mar', 'Espècie reina', espTitle, espSub)}
            ${spotlightCard('recap-card-posidonia', 'Esquer guanyador', esqTitle, esqSub)}
            ${spotlightCard('recap-card-boia', 'Dia rècord', diaTitle, diaSub)}
            ${spotlightCard('recap-card-mar', 'Millor lluna', llunaTitle, llunaSub)}
            ${spotlightCard('recap-card-posidonia', 'Modalitat reina', modTitle, modSub)}
            ${spotlightCard('recap-card-llauto', 'Millor mes', mesTitle, mesSub)}
            ${spotlightCard('recap-card-boia', 'Franja daurada', franjaTitle, franjaSub)}
        </div>

        ${fotosHtml}
    `;

    container.querySelectorAll('[data-obrir-foto]').forEach((btn) => {
        btn.addEventListener('click', () => {
            obrirModalFoto(btn.dataset.obrirFoto, btn.dataset.fotoCaption || '');
        });
    });
}

async function carregarRecap() {
    const selectAny = document.getElementById('select-recap-any');
    const anyVal = selectAny?.value || 'tots';
    try {
        const recap = await apiFetch(`/estadistiques/recap?any=${encodeURIComponent(anyVal)}`);
        renderitzarRecap(recap);
    } catch (error) {
        mostrarToast(`No s'ha pogut carregar el Recap: ${error.message}`, 'error');
    }
}

function configurarStatsRecap() {
    const statsBox = document.getElementById('contingut-estadistiques');
    const recapBox = document.getElementById('contingut-recap');
    const selectAny = document.getElementById('select-recap-any');

    document.querySelectorAll('[data-stats-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
            statsModeActiu = btn.dataset.statsMode;
            document.querySelectorAll('[data-stats-mode]').forEach((b) => {
                b.classList.toggle('active', b.dataset.statsMode === statsModeActiu);
            });
            const esRecap = statsModeActiu === 'recap';
            statsBox?.classList.toggle('hidden', esRecap);
            recapBox?.classList.toggle('hidden', !esRecap);
            selectAny?.classList.toggle('hidden', !esRecap);
            if (esRecap) {
                carregarRecap();
            } else {
                carregarEstadistiques();
            }
        });
    });

    selectAny?.addEventListener('change', carregarRecap);
}

async function carregarEsquers(selectedId = null) {
    const select = document.getElementById('cebo-id');
    if (!select) return;

    const previ = selectedId ?? select.value;
    let cebos;
    try {
        cebos = await apiFetch('/cebos');
        guardarCacheLocal('cebos', cebos);
    } catch (error) {
        const cached = llegirCacheLocal('cebos');
        if (cached) {
            cebos = cached;
        } else {
            throw error;
        }
    }
    catalegCebos = cebos;

    omplirSelectFiltre('filtre-cebo', cebos, 'Tots els esquers', (c) =>
        c.es_natural ? c.nombre : `${c.nombre} (art.)`
    );

    select.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Selecciona esquer...';
    select.appendChild(placeholder);

    cebos.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = String(c.id);
        opt.textContent = c.es_natural ? c.nombre : `${c.nombre} (artificial)`;
        select.appendChild(opt);
    });

    const optNou = document.createElement('option');
    optNou.value = '__nuevo__';
    optNou.textContent = '+ Afegir nou esquer...';
    select.appendChild(optNou);

    if (previ && cebos.some((c) => String(c.id) === String(previ))) {
        select.value = String(previ);
    }

    renderitzarPanellInici();
}

async function carregarEspecies(selectedId = null) {
    const select = document.getElementById('especie-id');
    if (!select) return;

    const previ = selectedId ?? select.value;
    let especies;
    try {
        especies = await apiFetch('/especies');
        guardarCacheLocal('especies', especies);
    } catch (error) {
        const cached = llegirCacheLocal('especies');
        if (cached) {
            especies = cached;
        } else {
            throw error;
        }
    }
    catalegEspecies = especies;

    omplirSelectFiltre('filtre-especie', especies, 'Totes les espècies', (e) => e.nombre);

    select.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Sense captura / Triar espècie...';
    select.appendChild(placeholder);

    especies.forEach((e) => {
        const opt = document.createElement('option');
        opt.value = String(e.id);
        opt.textContent = e.nombre;
        select.appendChild(opt);
    });

    const optNova = document.createElement('option');
    optNova.value = '__nuevo__';
    optNova.textContent = '+ Afegir nova espècie...';
    select.appendChild(optNova);

    if (previ && especies.some((e) => String(e.id) === String(previ))) {
        select.value = String(previ);
    }

    renderitzarPanellInici();
}

// =======================================================
// FUNCIONS EXCLUSIVES D'ESCRIPTORI (INICI, SIDEBAR, CSV, TAULA)
// =======================================================
function actualitzarDesktopResum(tirades) {
    const kpiBox = document.getElementById('desktop-kpi-resum');
    const feedBox = document.getElementById('desktop-ultimes-tirades');

    if (kpiBox) {
        const totalCaptures = tirades.reduce((acc, t) => acc + (t.especies?.length || 0), 0);
        kpiBox.innerHTML = `
            <span class="px-2.5 py-1 rounded-full kpi-llauto border text-llauto-600 text-xs font-semibold tabular-nums">${catalegPunts.length} punts</span>
            <span class="px-2.5 py-1 rounded-full kpi-mar border text-mar-700 text-xs font-semibold tabular-nums">${tirades.length} tirades</span>
            <span class="px-2.5 py-1 rounded-full kpi-posidonia border text-posidonia-700 text-xs font-semibold tabular-nums">${totalCaptures} captures</span>
        `;
    }

    if (!feedBox) return;

    const recents = tirades.slice(0, 5);
    if (recents.length === 0) {
        feedBox.innerHTML = '<p class="text-xs text-abis-400 italic">Encara no hi ha tirades registrades.</p>';
        return;
    }

    feedBox.innerHTML = recents
        .map((t) => {
            const num = String(t.numero_sonda).padStart(3, '0');
            const franja = momentDelDia(t.fecha_hora);
            const dataCurta = formatDataHora(t.fecha_hora);
            const espNames =
                t.especies && t.especies.length > 0
                    ? t.especies.map((e) => e.especie_nombre).join(', ')
                    : 'Sense captura';

            return `
                <div class="p-3 rounded-xl bg-carta-100 border border-carta-300/80 space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="px-2 py-0.5 rounded-md bg-llauto-50 border border-llauto-200 text-llauto-600 text-[11px] font-semibold tabular-nums">
                            Punt ${escapeHtml(num)}${t.punto_nombre ? ` · ${escapeHtml(t.punto_nombre)}` : ''}
                        </span>
                        <span class="text-[11px] text-abis-400 tabular-nums">${escapeHtml(dataCurta)}${franja ? ` · ${escapeHtml(franja)}` : ''}</span>
                    </div>
                    <p class="text-xs text-abis-700 truncate">
                        <strong class="text-posidonia-700">${escapeHtml(t.cebo_nombre)}</strong> · ${escapeHtml(espNames)}
                    </p>
                    <div class="flex items-center justify-end gap-1.5 pt-0.5">
                        <button type="button" class="btn-secundario py-1 px-2 text-[11px]" data-desktop-copiar="${escapeHtml(t.id)}">
                            Copiar condicions
                        </button>
                        <button type="button" class="btn-secundario py-1 px-2 text-[11px]" data-desktop-editar="${escapeHtml(t.id)}">
                            Editar
                        </button>
                    </div>
                </div>
            `;
        })
        .join('');

    feedBox.querySelectorAll('[data-desktop-copiar]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const t = recents.find((item) => String(item.id) === String(btn.dataset.desktopCopiar));
            if (!t) return;
            aplicarCondicionsDeTirada(t);
        });
    });

    feedBox.querySelectorAll('[data-desktop-editar]').forEach((btn) => {
        btn.addEventListener('click', () => {
            iniciarEdicioTirada(btn.dataset.desktopEditar);
        });
    });
}

function aplicarCondicionsDeTirada(t) {
    const setSelectIfExists = (id, value) => {
        const el = document.getElementById(id);
        if (!el || value === null || value === undefined) return;
        const strVal = String(value);
        if (Array.from(el.options).some((opt) => opt.value === strVal)) {
            el.value = strVal;
        }
    };
    const setInputValue = (id, value) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = value !== null && value !== undefined ? String(value) : '';
    };

    amagarCampsExtensibles();
    setSelectIfExists('punto-id', t.punto_id);
    carregarResumPunt(document.getElementById('punto-id')?.value || '');
    setSelectIfExists('cebo-id', t.cebo_id);
    establirModalitat(t.modalidad);
    setInputValue('rumbo-grados', t.rumbo_grados);
    setInputValue('velocidad-nudos', t.velocidad_nudos);
    setInputValue('viento-dir', t.viento_dir);
    setInputValue('viento-nudos', t.viento_nudos);
    setSelectIfExists('mar-estado', t.mar_estado);
    setSelectIfExists('marea-estado', t.marea_estado);
    establirEstatCel(t.cielo_estado);
    document.getElementById('viento-dir')?.dispatchEvent(new Event('input'));

    const num = String(t.numero_sonda).padStart(3, '0');
    mostrarToast(`Condicions copiades del Punt ${num}.`, 'info');
}

function calcularComptadorsUsInici() {
    const usPerCebo = new Map();
    const capturesPerEspecie = new Map();
    const tiradesPerPunt = new Map();

    for (const t of totesLesTirades) {
        if (t.cebo_id) {
            usPerCebo.set(t.cebo_id, (usPerCebo.get(t.cebo_id) || 0) + 1);
        }
        if (t.punto_id) {
            tiradesPerPunt.set(t.punto_id, (tiradesPerPunt.get(t.punto_id) || 0) + 1);
        }
        for (const e of t.especies || []) {
            capturesPerEspecie.set(e.especie_id, (capturesPerEspecie.get(e.especie_id) || 0) + 1);
        }
    }

    return { usPerCebo, capturesPerEspecie, tiradesPerPunt };
}

function renderitzarIniciCebos(usPerCebo) {
    const listEl = document.getElementById('llista-inici-cebos');
    const countEl = document.getElementById('inici-count-cebos');
    if (!listEl) return;

    if (countEl) countEl.textContent = String(catalegCebos.length);

    const query = cercaIniciCebos.trim().toLowerCase();
    const filtrats = catalegCebos.filter((c) => {
        if (filtreIniciCeboTipus === 'natural' && !c.es_natural) return false;
        if (filtreIniciCeboTipus === 'artificial' && c.es_natural) return false;
        if (query && !c.nombre.toLowerCase().includes(query)) return false;
        return true;
    });

    if (filtrats.length === 0) {
        listEl.innerHTML = '<p class="text-xs text-abis-400 italic py-2">Cap esquer coincideix amb el filtre.</p>';
        return;
    }

    listEl.innerHTML = filtrats
        .map((c) => {
            const usos = usPerCebo.get(c.id) || 0;
            const tipusBadge = c.es_natural
                ? '<span class="px-2 py-0.5 rounded-md bg-posidonia-50 border border-posidonia-200 text-posidonia-700 text-[11px] font-medium">Natural</span>'
                : '<span class="px-2 py-0.5 rounded-md bg-mar-50 border border-mar-200 text-mar-700 text-[11px] font-medium">Artificial</span>';
            const usText = usos === 1 ? '1 tirada' : `${usos} tirades`;

            return `
                <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-carta-100/80 border border-carta-300/70 hover:border-posidonia-200 transition-colors">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-sm font-medium text-abis-900 truncate">${escapeHtml(c.nombre)}</span>
                            ${tipusBadge}
                        </div>
                        <p class="text-[11px] text-abis-400 tabular-nums mt-0.5">${usText}</p>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button"
                                class="p-1.5 rounded-lg border border-carta-300 bg-carta-50 text-abis-500 hover:text-mar-700 hover:bg-mar-50 transition-colors cursor-pointer"
                                title="Editar ${escapeHtml(c.nombre)}"
                                aria-label="Editar ${escapeHtml(c.nombre)}"
                                data-edit-inici-cebo="${escapeHtml(c.id)}">
                            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M12 20h9"/>
                                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                            </svg>
                        </button>
                        <button type="button"
                                class="p-1.5 rounded-lg border border-carta-300 bg-carta-50 text-abis-500 hover:text-boia-700 hover:bg-boia-50 transition-colors cursor-pointer"
                                title="Eliminar ${escapeHtml(c.nombre)}"
                                aria-label="Eliminar ${escapeHtml(c.nombre)}"
                                data-del-inici-cebo="${escapeHtml(c.id)}"
                                data-del-inici-cebo-nom="${escapeHtml(c.nombre)}">
                            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                        </button>
                    </div>
                </div>
            `;
        })
        .join('');

    listEl.querySelectorAll('[data-edit-inici-cebo]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const c = catalegCebos.find((item) => String(item.id) === String(btn.dataset.editIniciCebo));
            if (!c) return;
            iniciarEdicioIniciCebo(c);
        });
    });

    listEl.querySelectorAll('[data-del-inici-cebo]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.delIniciCebo;
            const nom = btn.dataset.delIniciCeboNom;
            if (!window.confirm(`Vols eliminar l'esquer "${nom}" del catàleg?`)) return;
            try {
                await apiFetch(`/cebos/${id}`, { method: 'DELETE' });
                if (document.getElementById('inici-cebo-edit-id')?.value === String(id)) {
                    cancelarEdicioIniciCebo();
                }
                await carregarEsquers();
                mostrarToast(`Esquer "${nom}" eliminat.`, 'ok');
            } catch (error) {
                mostrarToast(error.message, 'error');
            }
        });
    });
}

function renderitzarIniciEspecies(capturesPerEspecie) {
    const listEl = document.getElementById('llista-inici-especies');
    const countEl = document.getElementById('inici-count-especies');
    if (!listEl) return;

    if (countEl) countEl.textContent = String(catalegEspecies.length);

    const query = cercaIniciEspecies.trim().toLowerCase();
    const filtrades = catalegEspecies.filter((e) => {
        if (query && !e.nombre.toLowerCase().includes(query)) return false;
        return true;
    });

    if (filtrades.length === 0) {
        listEl.innerHTML = '<p class="text-xs text-abis-400 italic py-2">Cap espècie coincideix amb la cerca.</p>';
        return;
    }

    listEl.innerHTML = filtrades
        .map((e) => {
            const caps = capturesPerEspecie.get(e.id) || 0;
            const capsText = caps === 1 ? '1 captura registrada' : `${caps} captures registrades`;
            const refLegal = cercarTallaLegalPerNom(e.nombre);
            const legalPill = refLegal
                ? `<button type="button" data-inici-veure-talla="${escapeHtml(e.nombre)}" title="${escapeHtml(refLegal.nota || 'Veure normativa a la guia')}" class="px-1.5 py-0.5 rounded-md bg-llauto-50 border border-llauto-200 text-llauto-600 text-[10px] font-semibold tabular-nums hover:bg-llauto-100 transition-colors cursor-pointer shrink-0">${escapeHtml(refLegal.talla_badge)}</button>`
                : '';

            return `
                <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-carta-100/80 border border-carta-300/70 hover:border-mar-200 transition-colors">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-sm font-medium text-abis-900 truncate">${escapeHtml(e.nombre)}</span>
                            ${legalPill}
                        </div>
                        <p class="text-[11px] text-abis-400 tabular-nums mt-0.5">${capsText}</p>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button"
                                class="p-1.5 rounded-lg border border-carta-300 bg-carta-50 text-abis-500 hover:text-mar-700 hover:bg-mar-50 transition-colors cursor-pointer"
                                title="Editar ${escapeHtml(e.nombre)}"
                                aria-label="Editar ${escapeHtml(e.nombre)}"
                                data-edit-inici-especie="${escapeHtml(e.id)}">
                            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M12 20h9"/>
                                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                            </svg>
                        </button>
                        <button type="button"
                                class="p-1.5 rounded-lg border border-carta-300 bg-carta-50 text-abis-500 hover:text-boia-700 hover:bg-boia-50 transition-colors cursor-pointer"
                                title="Eliminar ${escapeHtml(e.nombre)}"
                                aria-label="Eliminar ${escapeHtml(e.nombre)}"
                                data-del-inici-especie="${escapeHtml(e.id)}"
                                data-del-inici-especie-nom="${escapeHtml(e.nombre)}">
                            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                        </button>
                    </div>
                </div>
            `;
        })
        .join('');

    listEl.querySelectorAll('[data-inici-veure-talla]').forEach((btn) => {
        btn.addEventListener('click', () => {
            obrirModalGuiaTalles(btn.dataset.iniciVeureTalla || '');
        });
    });

    listEl.querySelectorAll('[data-edit-inici-especie]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const e = catalegEspecies.find((item) => String(item.id) === String(btn.dataset.editIniciEspecie));
            if (!e) return;
            iniciarEdicioIniciEspecie(e);
        });
    });

    listEl.querySelectorAll('[data-del-inici-especie]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.delIniciEspecie;
            const nom = btn.dataset.delIniciEspecieNom;
            if (!window.confirm(`Vols eliminar l'espècie "${nom}" del catàleg?`)) return;
            try {
                await apiFetch(`/especies/${id}`, { method: 'DELETE' });
                if (document.getElementById('inici-especie-edit-id')?.value === String(id)) {
                    cancelarEdicioIniciEspecie();
                }
                await carregarEspecies();
                mostrarToast(`Espècie "${nom}" eliminada.`, 'ok');
            } catch (error) {
                mostrarToast(error.message, 'error');
            }
        });
    });
}

function renderitzarIniciActivitatIPunts(tiradesPerPunt) {
    const feedBox = document.getElementById('inici-ultimes-tirades');
    const puntsBox = document.getElementById('inici-llista-punts');

    if (feedBox) {
        const recents = totesLesTirades.slice(0, 5);
        if (recents.length === 0) {
            feedBox.innerHTML = '<p class="text-xs text-abis-400 italic">Encara no hi ha tirades registrades.</p>';
        } else {
            feedBox.innerHTML = recents
                .map((t) => {
                    const num = String(t.numero_sonda).padStart(3, '0');
                    const franja = momentDelDia(t.fecha_hora);
                    const dataCurta = formatDataHora(t.fecha_hora);
                    const espPills =
                        t.especies && t.especies.length > 0
                            ? t.especies
                                  .map((e) => {
                                      const esInf = teTallaInferior(e.talla);
                                      const tal = formatMultiLabel(e.talla, LABELS_TALLA);
                                      return `<span class="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                          esInf
                                              ? 'bg-boia-50 text-boia-700 border border-boia-200'
                                              : 'bg-mar-50 text-mar-700 border border-mar-200/80'
                                      }">${escapeHtml(e.especie_nombre)} · ${escapeHtml(tal)}</span>`;
                                  })
                                  .join('')
                            : '<span class="text-xs text-abis-400 italic">Sense captura</span>';

                    return `
                        <div class="p-3 rounded-xl bg-carta-100 border border-carta-300/80 space-y-2">
                            <div class="flex items-center justify-between gap-2">
                                <span class="px-2 py-0.5 rounded-md bg-llauto-50 border border-llauto-200 text-llauto-600 text-[11px] font-semibold tabular-nums">
                                    Punt ${escapeHtml(num)}${t.punto_nombre ? ` · ${escapeHtml(t.punto_nombre)}` : ''}
                                </span>
                                <span class="text-[11px] text-abis-400 tabular-nums">${escapeHtml(dataCurta)}${franja ? ` · ${escapeHtml(franja)}` : ''}</span>
                            </div>
                            <p class="text-xs text-abis-700">
                                Esquer: <strong class="text-posidonia-700">${escapeHtml(t.cebo_nombre)}</strong>
                            </p>
                            <div class="flex flex-wrap gap-1">${espPills}</div>
                            <div class="flex items-center justify-end gap-1.5 pt-0.5">
                                <button type="button" class="btn-secundario py-1 px-2 text-[11px]" data-inici-editar-tirada="${escapeHtml(t.id)}">
                                    Editar
                                </button>
                            </div>
                        </div>
                    `;
                })
                .join('');

            feedBox.querySelectorAll('[data-inici-editar-tirada]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    iniciarEdicioTirada(btn.dataset.iniciEditarTirada);
                });
            });
        }
    }

    if (puntsBox) {
        if (catalegPunts.length === 0) {
            puntsBox.innerHTML = '<p class="text-xs text-abis-400 italic">Encara no hi ha marques registrades.</p>';
        } else {
            const ordenats = [...catalegPunts].sort((a, b) => {
                const diff = (tiradesPerPunt.get(b.id) || 0) - (tiradesPerPunt.get(a.id) || 0);
                if (diff !== 0) return diff;
                return a.numero_sonda - b.numero_sonda;
            });

            puntsBox.innerHTML = ordenats
                .map((p) => {
                    const num = String(p.numero_sonda).padStart(3, '0');
                    const nTir = tiradesPerPunt.get(p.id) || 0;
                    const meta = [
                        p.profundidad_m !== null ? `${p.profundidad_m} m` : null,
                        p.tipo_fondo || null,
                    ]
                        .filter(Boolean)
                        .join(' · ');

                    return `
                        <button type="button"
                                data-inici-filtrar-punt="${escapeHtml(p.id)}"
                                class="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-carta-100/80 border border-carta-300/70 hover:border-boia-200 hover:bg-carta-50 transition-colors cursor-pointer">
                            <div class="min-w-0">
                                <p class="text-xs font-semibold text-abis-900 truncate tabular-nums">
                                    Punt ${escapeHtml(num)}${p.nombre ? ` · ${escapeHtml(p.nombre)}` : ''}
                                </p>
                                ${meta ? `<p class="text-[11px] text-abis-500 truncate">${escapeHtml(meta)}</p>` : ''}
                            </div>
                            <span class="px-2 py-0.5 rounded-md bg-carta-50 border border-carta-300 text-[11px] font-semibold text-abis-700 tabular-nums shrink-0">
                                ${nTir} ${nTir === 1 ? 'tirada' : 'tirades'}
                            </span>
                        </button>
                    `;
                })
                .join('');

            puntsBox.querySelectorAll('[data-inici-filtrar-punt]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const puntId = btn.dataset.iniciFiltrarPunt;
                    const sel = document.getElementById('filtre-punt');
                    if (sel) sel.value = puntId;
                    mostrarSeccion('historial');
                });
            });
        }
    }
}

function renderitzarPanellInici() {
    const kpiGrid = document.getElementById('inici-kpi-grid');
    if (!kpiGrid) return;

    const { usPerCebo, capturesPerEspecie, tiradesPerPunt } = calcularComptadorsUsInici();

    const totalCaptures = totesLesTirades.reduce((acc, t) => acc + (t.especies?.length || 0), 0);
    const naturalsCount = catalegCebos.filter((c) => c.es_natural).length;
    const artificialsCount = catalegCebos.length - naturalsCount;
    const especiesAmbCaptures = capturesPerEspecie.size;

    kpiGrid.innerHTML = `
        <button type="button" data-inici-goto="punto" class="text-left p-4 rounded-2xl kpi-llauto border hover:shadow-sm transition-shadow cursor-pointer">
            <p class="text-[11px] uppercase tracking-wider font-semibold text-llauto-600">Punts de sonda</p>
            <p class="font-serif text-3xl font-semibold text-abis-900 tabular-nums mt-1">${catalegPunts.length}</p>
            <p class="text-[11px] text-abis-500 mt-0.5">Veure al mapa →</p>
        </button>
        <button type="button" data-inici-goto="historial" class="text-left p-4 rounded-2xl kpi-mar border hover:shadow-sm transition-shadow cursor-pointer">
            <p class="text-[11px] uppercase tracking-wider font-semibold text-mar-700">Tirades</p>
            <p class="font-serif text-3xl font-semibold text-abis-900 tabular-nums mt-1">${totesLesTirades.length}</p>
            <p class="text-[11px] text-abis-500 mt-0.5">Obrir bitàcora →</p>
        </button>
        <button type="button" data-inici-goto="estadistiques" class="text-left p-4 rounded-2xl kpi-posidonia border hover:shadow-sm transition-shadow cursor-pointer">
            <p class="text-[11px] uppercase tracking-wider font-semibold text-posidonia-700">Captures totals</p>
            <p class="font-serif text-3xl font-semibold text-abis-900 tabular-nums mt-1">${totalCaptures}</p>
            <p class="text-[11px] text-abis-500 mt-0.5">Anàlisi i patrons →</p>
        </button>
        <div class="p-4 rounded-2xl kpi-posidonia border">
            <p class="text-[11px] uppercase tracking-wider font-semibold text-posidonia-700">Esquers</p>
            <p class="font-serif text-3xl font-semibold text-abis-900 tabular-nums mt-1">${catalegCebos.length}</p>
            <p class="text-[11px] text-abis-500 tabular-nums mt-0.5">${naturalsCount} nat. · ${artificialsCount} art.</p>
        </div>
        <div class="p-4 rounded-2xl kpi-mar border">
            <p class="text-[11px] uppercase tracking-wider font-semibold text-mar-700">Espècies</p>
            <p class="font-serif text-3xl font-semibold text-abis-900 tabular-nums mt-1">${catalegEspecies.length}</p>
            <p class="text-[11px] text-abis-500 tabular-nums mt-0.5">${especiesAmbCaptures} amb captures</p>
        </div>
    `;

    kpiGrid.querySelectorAll('[data-inici-goto]').forEach((btn) => {
        btn.addEventListener('click', () => mostrarSeccion(btn.dataset.iniciGoto));
    });

    renderitzarIniciCebos(usPerCebo);
    renderitzarIniciEspecies(capturesPerEspecie);
    renderitzarIniciActivitatIPunts(tiradesPerPunt);
}

function iniciarEdicioIniciCebo(cebo) {
    const idInput = document.getElementById('inici-cebo-edit-id');
    const nomInput = document.getElementById('input-inici-cebo-nom');
    const natCheck = document.getElementById('check-inici-cebo-nat');
    const banner = document.getElementById('banner-edit-inici-cebo');
    const text = document.getElementById('text-edit-inici-cebo');
    const btn = document.getElementById('btn-submit-inici-cebo');

    if (idInput) idInput.value = String(cebo.id);
    if (nomInput) {
        nomInput.value = cebo.nombre;
        nomInput.focus();
    }
    if (natCheck) natCheck.checked = Boolean(cebo.es_natural);
    if (text) text.textContent = `Editant: ${cebo.nombre}`;
    banner?.classList.remove('hidden');
    if (btn) btn.textContent = 'Guardar';
}

function cancelarEdicioIniciCebo() {
    const idInput = document.getElementById('inici-cebo-edit-id');
    const nomInput = document.getElementById('input-inici-cebo-nom');
    const natCheck = document.getElementById('check-inici-cebo-nat');
    const banner = document.getElementById('banner-edit-inici-cebo');
    const btn = document.getElementById('btn-submit-inici-cebo');

    if (idInput) idInput.value = '';
    if (nomInput) nomInput.value = '';
    if (natCheck) natCheck.checked = true;
    banner?.classList.add('hidden');
    if (btn) btn.textContent = '+ Afegir';
}

function iniciarEdicioIniciEspecie(especie) {
    const idInput = document.getElementById('inici-especie-edit-id');
    const nomInput = document.getElementById('input-inici-especie-nom');
    const banner = document.getElementById('banner-edit-inici-especie');
    const text = document.getElementById('text-edit-inici-especie');
    const btn = document.getElementById('btn-submit-inici-especie');

    if (idInput) idInput.value = String(especie.id);
    if (nomInput) {
        nomInput.value = especie.nombre;
        nomInput.focus();
    }
    if (text) text.textContent = `Editant: ${especie.nombre}`;
    banner?.classList.remove('hidden');
    if (btn) btn.textContent = 'Guardar';
}

function cancelarEdicioIniciEspecie() {
    const idInput = document.getElementById('inici-especie-edit-id');
    const nomInput = document.getElementById('input-inici-especie-nom');
    const banner = document.getElementById('banner-edit-inici-especie');
    const btn = document.getElementById('btn-submit-inici-especie');

    if (idInput) idInput.value = '';
    if (nomInput) nomInput.value = '';
    banner?.classList.add('hidden');
    if (btn) btn.textContent = '+ Afegir';
}

function configurarDesktopControls() {
    document.getElementById('btn-desktop-veure-bitacora')?.addEventListener('click', () => {
        mostrarSeccion('historial');
    });

    document.getElementById('btn-captura-anar-inici')?.addEventListener('click', () => {
        mostrarSeccion('inici');
    });

    document.getElementById('btn-inici-nova-tirada')?.addEventListener('click', () => {
        mostrarSeccion('captura');
    });

    document.getElementById('btn-inici-anar-mapa')?.addEventListener('click', () => {
        mostrarSeccion('punto');
    });

    document.getElementById('btn-inici-veure-punts')?.addEventListener('click', () => {
        mostrarSeccion('punto');
    });

    document.getElementById('btn-inici-veure-bitacora')?.addEventListener('click', () => {
        mostrarSeccion('historial');
    });

    document.getElementById('btn-inici-exportar-csv')?.addEventListener('click', () => {
        exportarBitacoraCSV(totesLesTirades);
    });

    document.getElementById('btn-cancel-inici-cebo')?.addEventListener('click', cancelarEdicioIniciCebo);
    document.getElementById('btn-cancel-inici-especie')?.addEventListener('click', cancelarEdicioIniciEspecie);

    document.getElementById('cerca-inici-cebos')?.addEventListener('input', (ev) => {
        cercaIniciCebos = ev.target.value || '';
        const { usPerCebo } = calcularComptadorsUsInici();
        renderitzarIniciCebos(usPerCebo);
    });

    document.querySelectorAll('[data-filtre-cebo-tipus]').forEach((btn) => {
        btn.addEventListener('click', () => {
            filtreIniciCeboTipus = btn.dataset.filtreCeboTipus;
            document.querySelectorAll('[data-filtre-cebo-tipus]').forEach((b) => {
                b.classList.toggle('active', b.dataset.filtreCeboTipus === filtreIniciCeboTipus);
            });
            const { usPerCebo } = calcularComptadorsUsInici();
            renderitzarIniciCebos(usPerCebo);
        });
    });

    document.getElementById('cerca-inici-especies')?.addEventListener('input', (ev) => {
        cercaIniciEspecies = ev.target.value || '';
        const { capturesPerEspecie } = calcularComptadorsUsInici();
        renderitzarIniciEspecies(capturesPerEspecie);
    });

    document.getElementById('form-inici-cebo')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const editId = document.getElementById('inici-cebo-edit-id')?.value || '';
        const nomInput = document.getElementById('input-inici-cebo-nom');
        const esNat = Boolean(document.getElementById('check-inici-cebo-nat')?.checked);
        const nom = String(nomInput?.value || '').trim();
        if (!nom) return;

        try {
            if (editId) {
                await apiFetch(`/cebos/${editId}`, {
                    method: 'PUT',
                    body: JSON.stringify({ nombre: nom, es_natural: esNat }),
                });
                cancelarEdicioIniciCebo();
                await Promise.all([carregarEsquers(), carregarHistorial()]);
                mostrarToast(`Esquer "${nom}" actualitzat.`, 'ok');
            } else {
                await apiFetch('/cebos', {
                    method: 'POST',
                    body: JSON.stringify({ nombre: nom, es_natural: esNat }),
                });
                cancelarEdicioIniciCebo();
                await carregarEsquers();
                mostrarToast(`Esquer "${nom}" afegit al catàleg.`, 'ok');
            }
        } catch (error) {
            mostrarToast(error.message, 'error');
        }
    });

    document.getElementById('form-inici-especie')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const editId = document.getElementById('inici-especie-edit-id')?.value || '';
        const nomInput = document.getElementById('input-inici-especie-nom');
        const nom = String(nomInput?.value || '').trim();
        if (!nom) return;

        try {
            if (editId) {
                await apiFetch(`/especies/${editId}`, {
                    method: 'PUT',
                    body: JSON.stringify({ nombre: nom }),
                });
                cancelarEdicioIniciEspecie();
                await Promise.all([carregarEspecies(), carregarHistorial()]);
                mostrarToast(`Espècie "${nom}" actualitzada.`, 'ok');
            } else {
                await apiFetch('/especies', {
                    method: 'POST',
                    body: JSON.stringify({ nombre: nom }),
                });
                cancelarEdicioIniciEspecie();
                await carregarEspecies();
                mostrarToast(`Espècie "${nom}" afegida al catàleg.`, 'ok');
            }
        } catch (error) {
            mostrarToast(error.message, 'error');
        }
    });

    document.querySelectorAll('[data-vista-bitacora]').forEach((btn) => {
        btn.addEventListener('click', () => {
            vistaBitacora = btn.dataset.vistaBitacora;
            document.querySelectorAll('[data-vista-bitacora]').forEach((b) => {
                b.classList.toggle('active', b.dataset.vistaBitacora === vistaBitacora);
            });
            carregarHistorial();
        });
    });

    document.getElementById('btn-exportar-csv')?.addEventListener('click', () => exportarBitacoraCSV());
}

function exportarBitacoraCSV(llistaCustom = null) {
    const llista = Array.isArray(llistaCustom) ? llistaCustom : ultimesTiradesFiltrades;
    if (!llista || llista.length === 0) {
        mostrarToast('No hi ha tirades per exportar amb els filtres actuals.', 'info');
        return;
    }

    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
        'Data i hora',
        'Franja',
        'Lluna',
        'Punt',
        'Nom punt',
        'Profunditat (m)',
        'Fons',
        'Esquer',
        'Modalitat',
        'Pes (kg)',
        'Rumb (°)',
        'Deriva (nus)',
        'Vent dir.',
        'Vent (nus)',
        'Mar',
        'Marea',
        'Cel',
        'Espècies',
        'Notes',
    ];

    const rows = llista.map((t) => {
        const lluna = t.fase_lunar || calcularFaseLunarLocal(t.fecha_hora);
        const espStr = (t.especies || [])
            .map(
                (e) =>
                    `${e.especie_nombre} (${LABELS_ACTIVITAT[e.actividad] || e.actividad} / ${formatMultiLabel(e.talla, LABELS_TALLA)} / ${formatMultiLabel(e.altura_fondo, LABELS_COLUMNA)})`
            )
            .join('; ');
        return [
            formatDataHora(t.fecha_hora),
            momentDelDia(t.fecha_hora),
            lluna ? lluna.nom : '',
            `Punt ${String(t.numero_sonda).padStart(3, '0')}`,
            t.punto_nombre || '',
            t.profundidad_m ?? '',
            t.punto_tipo_fondo || '',
            t.cebo_nombre || '',
            t.modalidad || '',
            t.peso_total_kg ?? '',
            t.rumbo_grados ?? '',
            t.velocidad_nudos ?? '',
            t.viento_dir || '',
            t.viento_nudos ?? '',
            t.mar_estado || '',
            t.marea_estado || '',
            t.cielo_estado || '',
            espStr,
            t.notas || '',
        ]
            .map(csvEscape)
            .join(',');
    });

    const csvContent = `\uFEFF${headers.map(csvEscape).join(',')}\r\n${rows.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bitarec-bitacora-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    mostrarToast(`Exportades ${ultimesTiradesFiltrades.length} tirades a CSV.`, 'ok');
}

// =======================================================
// HISTORIAL DE TIRADES
// =======================================================
function renderitzarTargetesPendentsOffline() {
    const cua = llegirCuaOffline();
    if (cua.length === 0) return '';

    return cua
        .map((item) => {
            const rawData = item.payload?.fecha_hora || item.queued_at;
            const dataText = formatDataHora(rawData);
            const franja = momentDelDia(rawData);
            const puntText = item.meta?.punt_label || `Punt #${item.payload.punto_id}`;
            const ceboText = item.meta?.cebo_label || item.nou_cebo?.nombre || 'Esquer';
            const espHtml =
                item.meta?.especies_labels && item.meta.especies_labels.length > 0
                    ? item.meta.especies_labels
                          .map(
                              (lbl) =>
                                  `<span class="inline-flex items-center px-2.5 py-1 rounded-lg bg-mar-50 border border-mar-200/90 text-xs text-mar-700 font-medium">${escapeHtml(lbl)}</span>`
                          )
                          .join('')
                    : '<span class="text-xs text-abis-400 italic">Sense captura registrada</span>';

            return `
                <article class="card-nautica border-llauto-200 bg-llauto-50/40 space-y-2.5">
                    <div class="flex items-start justify-between gap-2 pb-2 border-b border-llauto-200/80">
                        <div class="flex flex-wrap items-center gap-2 min-w-0">
                            <span class="px-2.5 py-1 rounded-lg bg-llauto-100 border border-llauto-200 text-llauto-600 text-xs font-semibold">
                                Pendent offline
                            </span>
                            <span class="text-xs font-semibold text-abis-900 tabular-nums">${escapeHtml(puntText)}</span>
                            <span class="text-xs text-abis-400 tabular-nums">${escapeHtml(dataText)}${franja ? ` · ${escapeHtml(franja)}` : ''}</span>
                        </div>
                        <button type="button"
                                class="text-xs text-boia-700 hover:underline cursor-pointer shrink-0"
                                data-descartar-offline="${escapeHtml(item.local_id)}">
                            Descartar
                        </button>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700">Esquer: ${escapeHtml(ceboText)}</span>
                        ${item.payload.cielo_estado ? `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700">Cel: ${escapeHtml(item.payload.cielo_estado)}</span>` : ''}
                    </div>
                    <div class="flex flex-wrap gap-1.5">${espHtml}</div>
                </article>
            `;
        })
        .join('');
}

function renderitzarHistorial(tirades, teFiltres) {
    const llista = document.getElementById('llista-tirades');
    const comptador = document.getElementById('comptador-tirades');
    const pendentsHtml = teFiltres ? '' : renderitzarTargetesPendentsOffline();
    const numPendents = teFiltres ? 0 : llegirCuaOffline().length;
    const total = tirades.length + numPendents;

    if (comptador) {
        comptador.textContent = total === 1 ? '1 tirada' : `${total} tirades`;
    }
    if (!llista) return;

    if (tirades.length === 0 && !pendentsHtml) {
        llista.innerHTML = teFiltres
            ? '<div class="card-nautica text-center py-8"><p class="text-sm text-abis-500">Cap tirada coincideix amb els filtres seleccionats.</p></div>'
            : `<div class="card-nautica text-center py-8 space-y-3">
                    <p class="font-serif text-lg text-abis-700">Encara no hi ha cap tirada registrada.</p>
                    <p class="text-xs text-abis-400">Quan registris la primera captura apareixerà aquí com a entrada del quadern.</p>
                    <button type="button" id="btn-primera-tirada" class="btn-secundario">Registrar la primera tirada</button>
               </div>`;

        document.getElementById('btn-primera-tirada')?.addEventListener('click', () => {
            mostrarSeccion('captura');
        });
        return;
    }

    const cardsHtml = tirades
        .map((t) => {
            const num = String(t.numero_sonda).padStart(3, '0');
            const nomPunt = t.punto_nombre ? ` · ${t.punto_nombre}` : '';
            const prof = t.profundidad_m !== null ? ` · ${t.profundidad_m} m` : '';
            const dataText = formatDataHora(t.fecha_hora);
            const franja = momentDelDia(t.fecha_hora);

            const metaChips = [];
            const ceboBadgeClass = t.cebo_es_natural
                ? 'bg-posidonia-50 border-posidonia-200 text-posidonia-700'
                : 'bg-carta-200/80 border-carta-300 text-abis-700';
            metaChips.push(
                `<span class="px-2.5 py-1 rounded-lg border text-xs font-medium ${ceboBadgeClass}">Esquer: ${escapeHtml(t.cebo_nombre)}</span>`
            );

            if (t.modalidad) {
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-mar-50 border border-mar-200/80 text-xs font-medium text-mar-700">${escapeHtml(t.modalidad)}</span>`
                );
            }

            if (t.peso_total_kg !== null && t.peso_total_kg !== undefined) {
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-llauto-50 border border-llauto-200 text-xs font-semibold text-llauto-600 tabular-nums">${escapeHtml(t.peso_total_kg)} kg</span>`
                );
            }

            const lluna = t.fase_lunar || calcularFaseLunarLocal(t.fecha_hora);
            if (lluna) {
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700">${escapeHtml(lluna.emoji)} ${escapeHtml(lluna.nom)}</span>`
                );
            }

            if (t.punto_tipo_fondo) {
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700">Fons: ${escapeHtml(t.punto_tipo_fondo)}</span>`
                );
            }

            if (t.rumbo_grados !== null || t.velocidad_nudos !== null) {
                const parts = [];
                if (t.rumbo_grados !== null) parts.push(`${t.rumbo_grados}°`);
                if (t.velocidad_nudos !== null) parts.push(`${t.velocidad_nudos} nus`);
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700 tabular-nums">Deriva: ${escapeHtml(parts.join(' · '))}</span>`
                );
            }

            if (t.viento_dir || t.viento_nudos !== null) {
                const parts = [];
                if (t.viento_dir) parts.push(t.viento_dir);
                if (t.viento_nudos !== null) parts.push(`${t.viento_nudos} nus`);
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700 tabular-nums">Vent: ${escapeHtml(parts.join(' · '))}</span>`
                );
            }

            if (t.mar_estado) {
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700">Mar: ${escapeHtml(t.mar_estado)}</span>`
                );
            }

            if (t.marea_estado) {
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700">Marea: ${escapeHtml(t.marea_estado)}</span>`
                );
            }

            if (t.cielo_estado) {
                metaChips.push(
                    `<span class="px-2.5 py-1 rounded-lg bg-carta-100 border border-carta-300/80 text-xs text-abis-700">Cel: ${escapeHtml(t.cielo_estado)}</span>`
                );
            }

            const especiesHtml =
                t.especies && t.especies.length > 0
                    ? t.especies
                          .map((e) => {
                              const act = LABELS_ACTIVITAT[e.actividad] || e.actividad;
                              const tal = formatMultiLabel(e.talla, LABELS_TALLA);
                              const col = formatMultiLabel(e.altura_fondo, LABELS_COLUMNA);
                              const esInferior = teTallaInferior(e.talla);
                              const chipClass = esInferior
                                  ? 'bg-boia-50 border-boia-200'
                                  : 'bg-mar-50 border-mar-200/90';
                              const nomClass = esInferior ? 'text-boia-700' : 'text-mar-700';
                              const talHtml = esInferior
                                  ? `<strong class="text-boia-700 font-semibold">${escapeHtml(tal)}</strong>`
                                  : escapeHtml(tal);
                              return `
                                  <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${chipClass}">
                                      <strong class="${nomClass} font-semibold">${escapeHtml(e.especie_nombre)}</strong>
                                      <span class="text-abis-500">${escapeHtml(act)} · ${talHtml} · ${escapeHtml(col)}</span>
                                  </span>
                              `;
                          })
                          .join('')
                    : '<span class="text-xs text-abis-400 italic">Sense captura registrada</span>';

            const notasHtml = t.notas
                ? `<p class="text-sm text-abis-700 bg-carta-100/90 border border-carta-200 rounded-xl px-3.5 py-2.5 leading-relaxed">${escapeHtml(t.notas)}</p>`
                : '';

            const fotoCaption = `Punt ${num}${nomPunt} · ${dataText}`;
            const fotoHtml = t.foto_url
                ? `<button type="button"
                           data-obrir-foto="${escapeHtml(t.foto_url)}"
                           data-foto-caption="${escapeHtml(fotoCaption)}"
                           class="block w-full overflow-hidden rounded-xl border border-carta-300/90 bg-carta-100 group cursor-pointer">
                       <img src="${escapeHtml(t.foto_url)}" alt="${escapeHtml(fotoCaption)}" class="foto-captura-img w-full h-44 object-cover group-hover:scale-[1.02] transition-transform" loading="lazy">
                   </button>`
                : '';

            return `
                <article class="card-nautica card-accent-llauto space-y-3">
                    <div class="flex items-start justify-between gap-3 pb-2.5 border-b border-carta-200">
                        <div class="flex flex-wrap items-center gap-2 min-w-0">
                            <span class="px-2.5 py-1 rounded-lg bg-llauto-50 border border-llauto-200 text-llauto-600 text-xs font-semibold tabular-nums">
                                Punt ${escapeHtml(num)}${escapeHtml(nomPunt)}${escapeHtml(prof)}
                            </span>
                            <span class="text-xs text-abis-400 tabular-nums">${escapeHtml(dataText)}${franja ? ` · ${escapeHtml(franja)}` : ''}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button"
                                    class="inline-flex items-center justify-center p-1.5 rounded-xl border border-carta-300 bg-carta-50 text-abis-400 hover:text-mar-700 hover:bg-mar-50 hover:border-mar-200 transition-colors cursor-pointer"
                                    title="Editar tirada"
                                    aria-label="Editar tirada del Punt ${escapeHtml(num)}"
                                    data-editar-tirada="${escapeHtml(t.id)}">
                                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M12 20h9"/>
                                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                                </svg>
                            </button>
                            <button type="button"
                                    class="inline-flex items-center justify-center p-1.5 rounded-xl border border-carta-300 bg-carta-50 text-abis-400 hover:text-boia-700 hover:bg-boia-50 hover:border-boia-200 transition-colors cursor-pointer"
                                    title="Eliminar tirada"
                                    aria-label="Eliminar tirada del Punt ${escapeHtml(num)}"
                                    data-eliminar-tirada="${escapeHtml(t.id)}"
                                    data-eliminar-punt-num="${escapeHtml(num)}">
                                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <polyline points="3 6 5 6 21 6"/>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                                </svg>
                            </button>
                        </div>
                    </div>

                    <div class="flex flex-wrap gap-1.5">${metaChips.join('')}</div>

                    <div class="flex flex-wrap items-center gap-1.5">${especiesHtml}</div>

                    ${fotoHtml}

                    ${notasHtml}
                </article>
            `;
        })
        .join('');

    const esDesktopTaula = vistaBitacora === 'taula' && window.innerWidth >= 1024 && tirades.length > 0;
    if (esDesktopTaula) {
        const tableRows = tirades
            .map((t) => {
                const num = String(t.numero_sonda).padStart(3, '0');
                const franja = momentDelDia(t.fecha_hora);
                const meteoParts = [t.viento_dir ? `${t.viento_dir}${t.viento_nudos !== null ? ` ${t.viento_nudos}n` : ''}` : null, t.mar_estado, t.cielo_estado].filter(Boolean);
                const espHtml =
                    t.especies && t.especies.length > 0
                        ? t.especies
                              .map((e) => {
                                  const esInf = teTallaInferior(e.talla);
                                  return `<span class="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium mr-1 mb-1 ${
                                      esInf
                                          ? 'bg-boia-50 text-boia-700 border border-boia-200'
                                          : 'bg-mar-50 text-mar-700 border border-mar-200/80'
                                  }">${escapeHtml(e.especie_nombre)} (${escapeHtml(formatMultiLabel(e.talla, LABELS_TALLA))})</span>`;
                              })
                              .join('')
                        : '<span class="text-xs text-abis-400 italic">—</span>';

                return `
                    <tr class="border-t border-carta-200 hover:bg-carta-100/70 transition-colors">
                        <td class="px-3 py-2.5 text-xs text-abis-500 tabular-nums whitespace-nowrap">
                            <div>${escapeHtml(formatDataHora(t.fecha_hora))}</div>
                            ${franja ? `<div class="text-[11px] text-abis-400">${escapeHtml(franja)}</div>` : ''}
                        </td>
                        <td class="px-3 py-2.5 whitespace-nowrap">
                            <span class="px-2 py-0.5 rounded-md bg-llauto-50 border border-llauto-200 text-llauto-600 text-xs font-semibold tabular-nums">Punt ${escapeHtml(num)}</span>
                            ${t.punto_nombre ? `<div class="text-[11px] text-abis-500 mt-0.5">${escapeHtml(t.punto_nombre)}</div>` : ''}
                        </td>
                        <td class="px-3 py-2.5 text-xs font-medium text-posidonia-700 whitespace-nowrap">
                            <div>${escapeHtml(t.cebo_nombre)}</div>
                            ${t.modalidad ? `<div class="text-[11px] text-mar-700 font-normal">${escapeHtml(t.modalidad)}</div>` : ''}
                            ${t.peso_total_kg !== null && t.peso_total_kg !== undefined ? `<div class="text-[11px] text-llauto-600 tabular-nums">${escapeHtml(t.peso_total_kg)} kg</div>` : ''}
                        </td>
                        <td class="px-3 py-2.5 text-xs text-abis-700">
                            <div>${escapeHtml(meteoParts.join(' · ') || '—')}</div>
                            ${(() => {
                                const ll = t.fase_lunar || calcularFaseLunarLocal(t.fecha_hora);
                                return ll ? `<div class="text-[11px] text-abis-400">${escapeHtml(ll.emoji)} ${escapeHtml(ll.nom)}</div>` : '';
                            })()}
                        </td>
                        <td class="px-3 py-2.5">
                            <div class="flex items-center gap-2">
                                ${t.foto_url ? `<button type="button" data-obrir-foto="${escapeHtml(t.foto_url)}" data-foto-caption="Punt ${escapeHtml(num)} · ${escapeHtml(formatDataHora(t.fecha_hora))}" class="shrink-0 cursor-pointer"><img src="${escapeHtml(t.foto_url)}" alt="Miniatura captura" class="foto-captura-img w-10 h-10 rounded-lg object-cover border border-carta-300"></button>` : ''}
                                <div>${espHtml}</div>
                            </div>
                        </td>
                        <td class="px-3 py-2.5 whitespace-nowrap text-right">
                            <div class="inline-flex items-center gap-1">
                                <button type="button" class="btn-secundario px-2 py-1 text-[11px]" data-editar-tirada="${escapeHtml(t.id)}">Editar</button>
                                <button type="button" class="btn-secundario px-2 py-1 text-[11px] text-boia-700" data-eliminar-tirada="${escapeHtml(t.id)}" data-eliminar-punt-num="${escapeHtml(num)}">×</button>
                            </div>
                        </td>
                    </tr>
                `;
            })
            .join('');

        llista.innerHTML = `
            ${pendentsHtml}
            <div class="card-nautica card-accent-llauto p-0 overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-carta-100 text-[11px] uppercase tracking-wider text-abis-500">
                            <tr>
                                <th class="px-3 py-2.5 font-semibold">Data</th>
                                <th class="px-3 py-2.5 font-semibold">Punt</th>
                                <th class="px-3 py-2.5 font-semibold">Esquer</th>
                                <th class="px-3 py-2.5 font-semibold">Meteo</th>
                                <th class="px-3 py-2.5 font-semibold">Captures</th>
                                <th class="px-3 py-2.5 font-semibold text-right">Accions</th>
                            </tr>
                        </thead>
                        <tbody>${tableRows}</tbody>
                    </table>
                </div>
            </div>
        `;
    } else {
        llista.innerHTML = `${pendentsHtml}<div class="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-4">${cardsHtml}</div>`;
    }

    llista.querySelectorAll('[data-obrir-foto]').forEach((btn) => {
        btn.addEventListener('click', () => {
            obrirModalFoto(btn.dataset.obrirFoto, btn.dataset.fotoCaption || '');
        });
    });

    llista.querySelectorAll('[data-descartar-offline]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const localId = btn.dataset.descartarOffline;
            if (!window.confirm('Vols descartar aquesta tirada pendent d\'enviar?')) return;
            const novaCua = llegirCuaOffline().filter((item) => item.local_id !== localId);
            guardarCuaOffline(novaCua);
            carregarHistorial();
            mostrarToast('Tirada pendent descartada.', 'info');
        });
    });

    llista.querySelectorAll('[data-editar-tirada]').forEach((btn) => {
        btn.addEventListener('click', () => {
            iniciarEdicioTirada(btn.dataset.editarTirada);
        });
    });

    llista.querySelectorAll('[data-eliminar-tirada]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.eliminarTirada;
            const num = btn.dataset.eliminarPuntNum;
            if (!window.confirm(`Vols eliminar aquesta tirada del Punt ${num}?`)) return;

            btn.disabled = true;
            try {
                await apiFetch(`/tiradas/${id}`, { method: 'DELETE' });
                if (editingTiradaId && String(editingTiradaId) === String(id)) {
                    cancelarEdicioTirada(false);
                }
                await carregarHistorial();
                mostrarToast('Tirada eliminada de la bitàcora.', 'ok');
            } catch (error) {
                mostrarToast(error.message, 'error');
                btn.disabled = false;
            }
        });
    });
}

async function carregarHistorial() {
    const filtrePunt = document.getElementById('filtre-punt')?.value || '';
    const filtreCebo = document.getElementById('filtre-cebo')?.value || '';
    const filtreEspecie = document.getElementById('filtre-especie')?.value || '';
    const filtreModalitat = document.getElementById('filtre-modalitat')?.value || '';
    const filtreVent = document.getElementById('filtre-vent')?.value || '';
    const filtreDataDes = document.getElementById('filtre-data-des')?.value || '';
    const filtreDataFins = document.getElementById('filtre-data-fins')?.value || '';
    const btnNetejar = document.getElementById('btn-netejar-filtres');

    const teFiltres = Boolean(filtrePunt || filtreCebo || filtreEspecie || filtreModalitat || filtreVent || filtreDataDes || filtreDataFins);
    if (btnNetejar) btnNetejar.classList.toggle('hidden', !teFiltres);

    const params = new URLSearchParams();
    if (filtrePunt) params.set('punto_id', filtrePunt);
    if (filtreCebo) params.set('cebo_id', filtreCebo);
    if (filtreEspecie) params.set('especie_id', filtreEspecie);
    if (filtreModalitat) params.set('modalidad', filtreModalitat);

    const qs = params.toString();

    const aplicarFiltresExtra = (llista) =>
        llista.filter((t) => {
            if (filtreVent && String(t.viento_dir || '').trim().toLowerCase() !== filtreVent.toLowerCase()) {
                return false;
            }
            if (filtreDataDes || filtreDataFins) {
                const d = new Date(t.fecha_hora);
                if (Number.isNaN(d.getTime())) return false;
                const isoDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                if (filtreDataDes && isoDay < filtreDataDes) return false;
                if (filtreDataFins && isoDay > filtreDataFins) return false;
            }
            return true;
        });

    try {
        const tirades = await apiFetch(`/tiradas${qs ? `?${qs}` : ''}`);
        if (!qs) {
            totesLesTirades = tirades;
            guardarCacheLocal('tiradas', tirades);
            actualitzarDesktopResum(tirades);
            renderitzarPanellInici();
        }
        const filtrades = aplicarFiltresExtra(tirades);
        ultimesTiradesFiltrades = filtrades;
        renderitzarHistorial(filtrades, teFiltres);
    } catch (error) {
        const cached = !qs ? llegirCacheLocal('tiradas') : null;
        if (cached) {
            totesLesTirades = cached;
            actualitzarDesktopResum(cached);
            renderitzarPanellInici();
            const filtrades = aplicarFiltresExtra(cached);
            ultimesTiradesFiltrades = filtrades;
            renderitzarHistorial(filtrades, teFiltres);
        } else {
            ultimesTiradesFiltrades = [];
            renderitzarHistorial([], teFiltres);
            mostrarToast(`No s'ha pogut carregar la bitàcora: ${error.message}`, 'error');
        }
    }
}

function configurarFiltresHistorial() {
    const filtrePunt = document.getElementById('filtre-punt');
    const filtreCebo = document.getElementById('filtre-cebo');
    const filtreEspecie = document.getElementById('filtre-especie');
    const filtreModalitat = document.getElementById('filtre-modalitat');
    const filtreVent = document.getElementById('filtre-vent');
    const filtreDataDes = document.getElementById('filtre-data-des');
    const filtreDataFins = document.getElementById('filtre-data-fins');
    const btnNetejar = document.getElementById('btn-netejar-filtres');

    [filtrePunt, filtreCebo, filtreEspecie, filtreModalitat, filtreVent, filtreDataDes, filtreDataFins].forEach((el) => {
        el?.addEventListener('change', carregarHistorial);
    });

    btnNetejar?.addEventListener('click', () => {
        if (filtrePunt) filtrePunt.value = '';
        if (filtreCebo) filtreCebo.value = '';
        if (filtreEspecie) filtreEspecie.value = '';
        if (filtreModalitat) filtreModalitat.value = '';
        if (filtreVent) filtreVent.value = '';
        if (filtreDataDes) filtreDataDes.value = '';
        if (filtreDataFins) filtreDataFins.value = '';
        carregarHistorial();
    });
}

async function carregarCatalegs() {
    try {
        await Promise.all([carregarPunts(), carregarEsquers(), carregarEspecies()]);
    } catch (error) {
        mostrarToast(`No s'han pogut carregar les dades: ${error.message}`, 'error');
    }
}

function setButtonLoading(btn, loading, loadingText, defaultText) {
    btn.disabled = loading;
    const label = btn.querySelector('span');
    if (label) {
        label.textContent = loading ? loadingText : defaultText;
    } else {
        btn.textContent = loading ? loadingText : defaultText;
    }
}

function obtenirPosicioGPS() {
    return new Promise((resolve, reject) => {
        if (!window.isSecureContext) {
            reject(new Error('El GPS requereix obrir BitaRec per HTTPS (Tailscale Serve).'));
            return;
        }
        if (!('geolocation' in navigator)) {
            reject(new Error('Aquest navegador no suporta geolocalització GPS.'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                resolve({
                    latitud: pos.coords.latitude,
                    longitud: pos.coords.longitude,
                    precisio: pos.coords.accuracy,
                });
            },
            (err) => {
                if (err.code === err.PERMISSION_DENIED) {
                    reject(new Error('Has denegat el permís d\'ubicació al navegador.'));
                } else if (err.code === err.POSITION_UNAVAILABLE) {
                    reject(new Error('No s\'ha pogut detectar la posició GPS ara mateix.'));
                } else if (err.code === err.TIMEOUT) {
                    reject(new Error('S\'ha esgotat el temps esperant senyal GPS. Torna-ho a provar.'));
                } else {
                    reject(new Error('No s\'ha pogut obtenir la posició GPS.'));
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 12000,
                maximumAge: 0,
            }
        );
    });
}

function configurarBotoGPS() {
    const btn = document.getElementById('btn-gps-actual');
    const latInput = document.getElementById('nuevo-latitud');
    const lonInput = document.getElementById('nuevo-longitud');
    if (!btn || !latInput || !lonInput) return;

    const textOriginal = btn.querySelector('span')?.textContent || 'GPS actual';

    btn.addEventListener('click', async () => {
        setButtonLoading(btn, true, 'Cercant GPS...', textOriginal);
        try {
            const { latitud, longitud, precisio } = await obtenirPosicioGPS();
            latInput.value = latitud.toFixed(7);
            lonInput.value = longitud.toFixed(7);
            const precText = Number.isFinite(precisio) ? ` (±${Math.round(precisio)} m)` : '';
            mostrarToast(`Posició GPS capturada${precText}.`, 'ok');
        } catch (error) {
            mostrarToast(error.message, 'error');
        } finally {
            setButtonLoading(btn, false, 'Cercant GPS...', textOriginal);
        }
    });
}

function configurarBotoMeteo() {
    const btn = document.getElementById('btn-omplir-meteo');
    if (!btn) return;

    const textOriginal = btn.querySelector('span')?.textContent || 'Omplir meteo';

    btn.addEventListener('click', async () => {
        setButtonLoading(btn, true, 'Consultant...', textOriginal);

        try {
            let lat = null;
            let lon = null;
            let origen = '';

            // 1. Si hi ha un punt de sonda seleccionat, fem servir les seves coordenades
            const puntId = document.getElementById('punto-id')?.value;
            if (puntId) {
                const punt = catalegPunts.find((p) => String(p.id) === String(puntId));
                if (punt) {
                    lat = punt.latitud;
                    lon = punt.longitud;
                    origen = `Punt ${String(punt.numero_sonda).padStart(3, '0')}`;
                }
            }

            // 2. Si no hi ha punt seleccionat, agafem la posició GPS actual del mòbil
            if (lat === null || lon === null) {
                setButtonLoading(btn, true, 'Cercant GPS...', textOriginal);
                const pos = await obtenirPosicioGPS();
                lat = pos.latitud;
                lon = pos.longitud;
                origen = 'GPS';
                setButtonLoading(btn, true, 'Consultant...', textOriginal);
            }

            const meteo = await apiFetch(`/meteo?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);

            const vientoDirInput = document.getElementById('viento-dir');
            const vientoNudosInput = document.getElementById('viento-nudos');
            const marSelect = document.getElementById('mar-estado');

            if (vientoDirInput && meteo.viento_dir) {
                vientoDirInput.value = meteo.viento_dir;
                vientoDirInput.dispatchEvent(new Event('input'));
            }
            if (vientoNudosInput && meteo.viento_nudos !== null) {
                vientoNudosInput.value = String(meteo.viento_nudos);
            }
            if (marSelect && meteo.mar_estado) {
                marSelect.value = meteo.mar_estado;
            }
            if (meteo.cielo_estado) {
                establirEstatCel(meteo.cielo_estado);
            }

            const detall = [];
            if (meteo.viento_dir) {
                detall.push(
                    meteo.viento_nudos !== null
                        ? `Vent ${meteo.viento_dir} (${meteo.viento_nudos} nus)`
                        : `Vent ${meteo.viento_dir}`
                );
            }
            if (meteo.mar_estado) {
                detall.push(
                    meteo.ola_m !== null ? `${meteo.mar_estado} (${meteo.ola_m} m)` : meteo.mar_estado
                );
            }
            if (meteo.cielo_estado) {
                detall.push(meteo.cielo_estado);
            }

            mostrarToast(`Meteo (${origen}): ${detall.join(' · ') || 'dades carregades'}.`, 'ok');
        } catch (error) {
            mostrarToast(error.message, 'error');
        } finally {
            setButtonLoading(btn, false, 'Consultant...', textOriginal);
        }
    });
}

function iniciarEdicioPunt(punt) {
    editingPuntId = punt.id;

    const num = String(punt.numero_sonda).padStart(3, '0');
    const titol = document.getElementById('titol-form-punt');
    const btnCancel = document.getElementById('btn-cancelar-edicio-punt');
    const btnSave = document.getElementById('btn-guardar-punto');

    if (titol) titol.textContent = `Editar marca Punt ${num}`;
    if (btnCancel) btnCancel.classList.remove('hidden');
    if (btnSave) {
        const span = btnSave.querySelector('span');
        if (span) span.textContent = 'Guardar canvis';
    }

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val !== null && val !== undefined ? String(val) : '';
    };

    setVal('nuevo-numero-sonda', punt.numero_sonda);
    setVal('nuevo-nombre-punt', punt.nombre);
    setVal('nuevo-profundidad', punt.profundidad_m);
    setVal('nuevo-tipo-fondo', punt.tipo_fondo);
    setVal('nuevo-latitud', punt.latitud);
    setVal('nuevo-longitud', punt.longitud);

    document.getElementById('form-punto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    mostrarToast(`Editant Punt ${num}.`, 'info');
}

function cancelarEdicioPunt() {
    editingPuntId = null;
    document.getElementById('form-punto')?.reset();

    const titol = document.getElementById('titol-form-punt');
    const btnCancel = document.getElementById('btn-cancelar-edicio-punt');
    const btnSave = document.getElementById('btn-guardar-punto');

    if (titol) titol.textContent = 'Afegir nova marca';
    if (btnCancel) btnCancel.classList.add('hidden');
    if (btnSave) {
        const span = btnSave.querySelector('span');
        if (span) span.textContent = 'Guardar marca de sonda';
    }
}

function configurarFormulariPunt() {
    const form = document.getElementById('form-punto');
    const btn = document.getElementById('btn-guardar-punto');
    if (!form || !btn) return;

    document.getElementById('btn-cancelar-edicio-punt')?.addEventListener('click', () => {
        cancelarEdicioPunt();
        mostrarToast('Edició cancel·lada.', 'info');
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const esEdicio = editingPuntId !== null;
        const textDefault = esEdicio ? 'Guardar canvis' : 'Guardar marca de sonda';

        const formData = new FormData(form);
        const payload = {
            numero_sonda: Number(formData.get('numero_sonda')),
            nombre: String(formData.get('nombre') || '').trim() || null,
            latitud: Number(formData.get('latitud')),
            longitud: Number(formData.get('longitud')),
            profundidad_m: formData.get('profundidad_m') !== '' ? Number(formData.get('profundidad_m')) : null,
            tipo_fondo: String(formData.get('tipo_fondo') || '').trim() || null,
        };

        setButtonLoading(btn, true, esEdicio ? 'Actualitzant...' : 'Guardant marca...', textDefault);

        try {
            if (esEdicio) {
                const actualitzat = await apiFetch(`/puntos/${editingPuntId}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                cancelarEdicioPunt();
                await carregarPunts();
                const num = String(actualitzat.numero_sonda).padStart(3, '0');
                mostrarToast(`Marca Punt ${num} actualitzada.`, 'ok');
            } else {
                const creat = await apiFetch('/puntos', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });

                form.reset();
                await carregarPunts(creat.id);
                mostrarSeccion('captura');
                const num = String(creat.numero_sonda).padStart(3, '0');
                mostrarToast(`Marca Punt ${num} guardada i seleccionada.`, 'ok');
            }
        } catch (error) {
            mostrarToast(`Error guardant la marca: ${error.message}`, 'error');
        } finally {
            const finalText = editingPuntId !== null ? 'Guardar canvis' : 'Guardar marca de sonda';
            setButtonLoading(btn, false, 'Guardant...', finalText);
        }
    });
}

function llegirUltimesCondicions() {
    try {
        const raw = window.localStorage.getItem(STORAGE_ULTIMES_CONDICIONS);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

function guardarUltimesCondicions(payload, tirada) {
    try {
        const snapshot = {
            saved_at: new Date().toISOString(),
            punto_id: payload.punto_id,
            numero_sonda: tirada.numero_sonda,
            cebo_id: payload.cebo_id,
            cebo_nombre: tirada.cebo_nombre,
            modalidad: payload.modalidad,
            rumbo_grados: payload.rumbo_grados,
            velocidad_nudos: payload.velocidad_nudos,
            viento_dir: payload.viento_dir,
            viento_nudos: payload.viento_nudos,
            mar_estado: payload.mar_estado,
            marea_estado: payload.marea_estado,
            cielo_estado: payload.cielo_estado,
        };
        window.localStorage.setItem(STORAGE_ULTIMES_CONDICIONS, JSON.stringify(snapshot));
    } catch {
        // Ignorem silenciosament si localStorage no està disponible
    }
    actualitzarBarraUltimesCondicions();
}

function actualitzarBarraUltimesCondicions() {
    const barra = document.getElementById('barra-ultimes-condicions');
    const resum = document.getElementById('resum-ultimes-condicions');
    if (!barra || !resum) return;

    if (editingTiradaId !== null) {
        barra.classList.add('hidden');
        return;
    }

    const cond = llegirUltimesCondicions();
    if (!cond) {
        barra.classList.add('hidden');
        return;
    }

    const parts = [];
    if (cond.numero_sonda !== undefined && cond.numero_sonda !== null) {
        parts.push(`Punt ${String(cond.numero_sonda).padStart(3, '0')}`);
    }
    if (cond.cebo_nombre) parts.push(cond.cebo_nombre);
    if (cond.viento_dir) parts.push(`Vent ${cond.viento_dir}`);
    if (cond.cielo_estado) parts.push(cond.cielo_estado);
    if (cond.marea_estado) parts.push(cond.marea_estado);

    resum.textContent = parts.join(' · ') || 'Condicions anteriors guardades';
    barra.classList.remove('hidden');
}

function aplicarUltimesCondicions() {
    const cond = llegirUltimesCondicions();
    if (!cond) {
        mostrarToast('Encara no hi ha condicions anteriors guardades.', 'info');
        return;
    }

    const setSelectIfExists = (id, value) => {
        const el = document.getElementById(id);
        if (!el || value === null || value === undefined) return;
        const strVal = String(value);
        if (Array.from(el.options).some((opt) => opt.value === strVal)) {
            el.value = strVal;
        }
    };

    const setInputValue = (id, value) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = value !== null && value !== undefined ? String(value) : '';
    };

    amagarCampsExtensibles();
    setSelectIfExists('punto-id', cond.punto_id);
    carregarResumPunt(document.getElementById('punto-id')?.value || '');
    setSelectIfExists('cebo-id', cond.cebo_id);
    establirModalitat(cond.modalidad);
    setInputValue('rumbo-grados', cond.rumbo_grados);
    setInputValue('velocidad-nudos', cond.velocidad_nudos);
    setInputValue('viento-dir', cond.viento_dir);
    setInputValue('viento-nudos', cond.viento_nudos);
    setSelectIfExists('mar-estado', cond.mar_estado);
    setSelectIfExists('marea-estado', cond.marea_estado);
    establirEstatCel(cond.cielo_estado);

    // Sincronitzar el ressaltat de la rosa dels vents
    document.getElementById('viento-dir')?.dispatchEvent(new Event('input'));

    mostrarToast('Condicions anteriors carregades. Només falta la captura!', 'info');
}

function configurarUltimesCondicions() {
    document.getElementById('btn-mateixes-condicions')?.addEventListener('click', aplicarUltimesCondicions);
    actualitzarBarraUltimesCondicions();
}

async function iniciarEdicioTirada(id) {
    try {
        const t = await apiFetch(`/tiradas/${id}`);
        editingTiradaId = t.id;

        mostrarSeccion('captura');
        amagarCampsExtensibles();

        const num = String(t.numero_sonda).padStart(3, '0');
        const eyebrow = document.getElementById('eyebrow-captura');
        const titol = document.getElementById('titol-captura');
        const barraEdicio = document.getElementById('barra-edicio-tirada');
        const resumEdicio = document.getElementById('resum-edicio-tirada');
        const btnSave = document.getElementById('btn-guardar-tirada');

        if (eyebrow) eyebrow.textContent = 'Edició de registre';
        if (titol) titol.textContent = 'Editar tirada';
        if (resumEdicio) resumEdicio.textContent = `Punt ${num} · ${formatDataHora(t.fecha_hora)}`;
        if (barraEdicio) barraEdicio.classList.remove('hidden');
        if (btnSave) {
            const span = btnSave.querySelector('span');
            if (span) span.textContent = 'Guardar canvis de la tirada';
        }
        actualitzarBarraUltimesCondicions();

        const setVal = (elId, val) => {
            const el = document.getElementById(elId);
            if (el) el.value = val !== null && val !== undefined ? String(val) : '';
        };

        setVal('punto-id', t.punto_id);
        setVal('cebo-id', t.cebo_id);
        establirModalitat(t.modalidad);
        setVal('fecha-hora', datePerDatetimeLocal(t.fecha_hora));
        actualitzarBadgeFaseLunar();
        setVal('rumbo-grados', t.rumbo_grados);
        setVal('velocidad-nudos', t.velocidad_nudos);
        setVal('viento-dir', t.viento_dir);
        document.getElementById('viento-dir')?.dispatchEvent(new Event('input'));
        setVal('viento-nudos', t.viento_nudos);
        setVal('mar-estado', t.mar_estado);
        setVal('marea-estado', t.marea_estado);
        establirEstatCel(t.cielo_estado);
        setVal('peso-total-kg', t.peso_total_kg);
        establirPreviewFotoCaptura(t.foto_archivo, t.foto_url);
        setVal('notas', t.notas);
        setVal('especie-id', '');
        reiniciarPillsQualitatius();

        especiesTirada = (t.especies || []).map((e) => ({
            especie_id: e.especie_id,
            especie_nombre: e.especie_nombre,
            actividad: e.actividad,
            talla: e.talla,
            altura_fondo: e.altura_fondo,
        }));
        renderitzarEspeciesTirada();

        mostrarToast(`Editant tirada del Punt ${num}.`, 'info');
    } catch (error) {
        mostrarToast(`No s'ha pogut carregar la tirada: ${error.message}`, 'error');
    }
}

function cancelarEdicioTirada(mostrarAvis = true) {
    editingTiradaId = null;

    const form = document.getElementById('form-tirada');
    form?.reset();
    establirHoraActual();
    especiesTirada = [];
    renderitzarEspeciesTirada();
    amagarCampsExtensibles();
    reiniciarControlsTactils();

    const eyebrow = document.getElementById('eyebrow-captura');
    const titol = document.getElementById('titol-captura');
    const barraEdicio = document.getElementById('barra-edicio-tirada');
    const btnSave = document.getElementById('btn-guardar-tirada');

    if (eyebrow) eyebrow.textContent = 'Nova entrada a la bitàcora';
    if (titol) titol.textContent = 'Registrar una tirada';
    if (barraEdicio) barraEdicio.classList.add('hidden');
    if (btnSave) {
        const span = btnSave.querySelector('span');
        if (span) span.textContent = 'Guardar tirada a la bitàcora';
    }

    actualitzarBarraUltimesCondicions();

    if (mostrarAvis) {
        mostrarToast('Edició de tirada cancel·lada.', 'info');
    }
}

function configurarFormulariTirada() {
    const form = document.getElementById('form-tirada');
    const btn = document.getElementById('btn-guardar-tirada');
    if (!form || !btn) return;

    document.getElementById('btn-cancelar-edicio-tirada')?.addEventListener('click', () => {
        cancelarEdicioTirada(true);
    });

    document.getElementById('btn-hora-ara')?.addEventListener('click', () => {
        establirHoraActual();
        actualitzarBadgeFaseLunar();
    });
    document.getElementById('fecha-hora')?.addEventListener('change', actualitzarBadgeFaseLunar);
    document.getElementById('fecha-hora')?.addEventListener('input', actualitzarBadgeFaseLunar);
    document.getElementById('punto-id')?.addEventListener('change', (ev) => {
        carregarResumPunt(ev.target.value);
    });
    establirHoraActual();
    actualitzarBadgeFaseLunar();

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const esEdicio = editingTiradaId !== null;
        const textDefault = esEdicio ? 'Guardar canvis de la tirada' : 'Guardar tirada a la bitàcora';

        const formData = new FormData(form);
        let ceboId = formData.get('cebo_id');
        let nouCeboOffline = null;

        setButtonLoading(btn, true, esEdicio ? 'Actualitzant...' : 'Guardant tirada...', textDefault);

        try {
            // Alta ràpida de nou esquer
            if (ceboId === '__nuevo__') {
                const nomEsquer = String(document.getElementById('nuevo-cebo-input')?.value || '').trim();
                const esNatural = Boolean(document.getElementById('nuevo-cebo-natural')?.checked);
                if (!nomEsquer) {
                    throw new Error('Indica el nom del nou esquer abans de guardar.');
                }

                if (!navigator.onLine && !esEdicio) {
                    nouCeboOffline = { nombre: nomEsquer, es_natural: esNatural };
                    ceboId = null;
                } else {
                    try {
                        const nouCebo = await apiFetch('/cebos', {
                            method: 'POST',
                            body: JSON.stringify({ nombre: nomEsquer, es_natural: esNatural }),
                        });
                        ceboId = String(nouCebo.id);
                        await carregarEsquers(ceboId);
                    } catch (err) {
                        if (!esEdicio && esErrorXarxa(err)) {
                            nouCeboOffline = { nombre: nomEsquer, es_natural: esNatural };
                            ceboId = null;
                        } else {
                            throw err;
                        }
                    }
                }
            }

            // Combinar la llista d'espècies afegides + l'espècie seleccionada actualment (si n'hi ha)
            const actual = await resoldreEspecieSeleccionada();
            if (actual) {
                afegirOActualitzarEspecieLlista(actual);
            }

            const especies = especiesTirada.map((item) => ({
                especie_id: item.especie_id,
                actividad: item.actividad,
                talla: item.talla,
                altura_fondo: item.altura_fondo,
            }));

            if (fotoPujant) {
                throw new Error('Espera un segon mentre acaba de pujar la foto...');
            }

            const payload = {
                punto_id: Number(formData.get('punto_id')),
                cebo_id: ceboId ? Number(ceboId) : null,
                modalidad: String(formData.get('modalidad') || '').trim() || null,
                fecha_hora: String(formData.get('fecha_hora') || '').trim() || datePerDatetimeLocal(new Date()),
                rumbo_grados: formData.get('rumbo_grados') !== '' ? Number(formData.get('rumbo_grados')) : null,
                velocidad_nudos: formData.get('velocidad_nudos') !== '' ? Number(formData.get('velocidad_nudos')) : null,
                viento_dir: String(formData.get('viento_dir') || '').trim() || null,
                viento_nudos: formData.get('viento_nudos') !== '' ? Number(formData.get('viento_nudos')) : null,
                mar_estado: formData.get('mar_estado') || null,
                marea_estado: formData.get('marea_estado') || null,
                cielo_estado: String(formData.get('cielo_estado') || '').trim() || null,
                peso_total_kg: formData.get('peso_total_kg') !== '' ? Number(formData.get('peso_total_kg')) : null,
                notas: String(formData.get('notas') || '').trim() || null,
                foto_archivo: String(formData.get('foto_archivo') || '').trim() || null,
                especies,
            };

            const encolarOffline = () => {
                const puntObj = catalegPunts.find((p) => String(p.id) === String(payload.punto_id));
                const ceboObj = catalegCebos.find((c) => String(c.id) === String(payload.cebo_id));
                const cua = llegirCuaOffline();
                cua.push({
                    local_id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    queued_at: new Date().toISOString(),
                    payload,
                    nou_cebo: nouCeboOffline,
                    meta: {
                        punt_label: puntObj ? formatEtiquetaPunt(puntObj) : `Punt #${payload.punto_id}`,
                        cebo_label: nouCeboOffline?.nombre || ceboObj?.nombre || 'Esquer',
                        especies_labels: especiesTirada.map(
                            (e) =>
                                `${e.especie_nombre} · ${LABELS_ACTIVITAT[e.actividad] || e.actividad} · ${formatMultiLabel(e.talla, LABELS_TALLA)}`
                        ),
                    },
                });
                guardarCuaOffline(cua);

                if (puntObj && ceboObj) {
                    guardarUltimesCondicions(payload, {
                        numero_sonda: puntObj.numero_sonda,
                        cebo_nombre: ceboObj.nombre,
                    });
                }

                form.reset();
                establirHoraActual();
                especiesTirada = [];
                renderitzarEspeciesTirada();
                amagarCampsExtensibles();
                reiniciarControlsTactils();
                mostrarToast('Sense connexió: tirada guardada a la cua local (s\'enviarà en recuperar cobertura).', 'info');
            };

            if (esEdicio) {
                const actualitzada = await apiFetch(`/tiradas/${editingTiradaId}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                cancelarEdicioTirada(false);
                await Promise.all([carregarCatalegs(), carregarHistorial()]);
                mostrarSeccion('historial');
                const numPunt = String(actualitzada.numero_sonda).padStart(3, '0');
                mostrarToast(`Tirada del Punt ${numPunt} actualitzada.`, 'ok');
            } else if (!navigator.onLine || nouCeboOffline) {
                encolarOffline();
            } else {
                try {
                    const tirada = await apiFetch('/tiradas', {
                        method: 'POST',
                        body: JSON.stringify(payload),
                    });

                    guardarUltimesCondicions(payload, tirada);

                    form.reset();
                    establirHoraActual();
                    actualitzarBadgeFaseLunar();
                    especiesTirada = [];
                    renderitzarEspeciesTirada();
                    amagarCampsExtensibles();
                    reiniciarControlsTactils();
                    await Promise.all([carregarCatalegs(), carregarHistorial()]);

                    const numPunt = String(tirada.numero_sonda).padStart(3, '0');
                    mostrarToast(`Tirada registrada al Punt ${numPunt}.`, 'ok');
                } catch (err) {
                    if (esErrorXarxa(err)) {
                        encolarOffline();
                    } else {
                        throw err;
                    }
                }
            }
        } catch (error) {
            mostrarToast(`Error guardant la tirada: ${error.message}`, 'error');
        } finally {
            const finalText = editingTiradaId !== null ? 'Guardar canvis de la tirada' : 'Guardar tirada a la bitàcora';
            setButtonLoading(btn, false, 'Guardant...', finalText);
        }
    });
}

function configurarModalBackup() {
    const modal = document.getElementById('modal-backup');
    const btnTancar = document.getElementById('btn-tancar-modal-backup');
    const inputFile = document.getElementById('input-restore-json');
    const errorBox = document.getElementById('error-restore-backup');
    const previewBox = document.getElementById('preview-restore-backup');
    const detallBox = document.getElementById('detall-restore-backup');
    const btnCancelar = document.getElementById('btn-cancelar-restore');
    const btnConfirmar = document.getElementById('btn-confirmar-restore');
    if (!modal) return;

    let backupPayloadValidat = null;

    const netejarEstatRestore = () => {
        backupPayloadValidat = null;
        if (inputFile) inputFile.value = '';
        errorBox?.classList.add('hidden');
        if (errorBox) errorBox.textContent = '';
        previewBox?.classList.add('hidden');
        if (detallBox) detallBox.innerHTML = '';
    };

    const obrirModal = () => {
        netejarEstatRestore();
        modal.classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
    };

    const tancarModal = () => {
        modal.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        netejarEstatRestore();
    };

    document.querySelectorAll('[data-obrir-backup]').forEach((btn) => {
        btn.addEventListener('click', obrirModal);
    });

    btnTancar?.addEventListener('click', tancarModal);
    btnCancelar?.addEventListener('click', netejarEstatRestore);

    modal.addEventListener('click', (ev) => {
        if (ev.target === modal) tancarModal();
    });

    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !modal.classList.contains('hidden')) {
            tancarModal();
        }
    });

    inputFile?.addEventListener('change', async () => {
        backupPayloadValidat = null;
        errorBox?.classList.add('hidden');
        previewBox?.classList.add('hidden');

        const file = inputFile.files?.[0];
        if (!file) return;

        try {
            const rawText = await file.text();
            let parsed;
            try {
                parsed = JSON.parse(rawText);
            } catch {
                throw new Error('El fitxer seleccionat no té un format JSON vàlid.');
            }

            const dryRun = await apiFetch('/backup/restore?dry_run=1', {
                method: 'POST',
                body: JSON.stringify(parsed),
            });

            backupPayloadValidat = parsed;
            const c = dryRun.counts || {};
            const dataBackup = dryRun.exported_at ? formatDataHora(dryRun.exported_at) : 'Sense data';
            if (detallBox) {
                detallBox.innerHTML = `
                    <p class="font-semibold text-abis-900">Còpia vàlida detectada (${escapeHtml(dataBackup)})</p>
                    <p class="text-abis-700 tabular-nums">
                        <strong>${c.puntos ?? 0}</strong> punts ·
                        <strong>${c.tiradas ?? 0}</strong> tirades ·
                        <strong>${c.tirada_especies ?? 0}</strong> captures ·
                        <strong>${c.cebos ?? 0}</strong> esquers ·
                        <strong>${c.especies ?? 0}</strong> espècies
                    </p>
                `;
            }
            previewBox?.classList.remove('hidden');
        } catch (error) {
            if (errorBox) {
                errorBox.textContent = `Còpia no vàlida: ${error.message}`;
                errorBox.classList.remove('hidden');
            }
        }
    });

    btnConfirmar?.addEventListener('click', async () => {
        if (!backupPayloadValidat) return;

        btnConfirmar.disabled = true;
        const span = btnConfirmar.querySelector('span');
        const textOrig = span?.textContent || 'Confirmar restauració';
        if (span) span.textContent = 'Restaurant...';

        try {
            const res = await apiFetch('/backup/restore', {
                method: 'POST',
                body: JSON.stringify(backupPayloadValidat),
            });

            const r = res.restored || {};
            tancarModal();
            await Promise.all([carregarCatalegs(), carregarHistorial()]);
            const secStats = document.getElementById('sec-estadistiques');
            if (secStats && !secStats.classList.contains('hidden')) {
                carregarEstadistiques();
            }
            mostrarToast(
                `Còpia restaurada: ${r.puntos ?? 0} punts i ${r.tiradas ?? 0} tirades.`,
                'ok'
            );
        } catch (error) {
            if (errorBox) {
                errorBox.textContent = `Error restaurant la còpia: ${error.message}`;
                errorBox.classList.remove('hidden');
            }
        } finally {
            btnConfirmar.disabled = false;
            if (span) span.textContent = textOrig;
        }
    });
}

// =======================================================
// FOTOS DE CAPTURES (COMPRESSIÓ CLIENT + LIGHTBOX)
// =======================================================
function comprimirImatgeClient(file, maxEdge = 1280, quality = 0.8) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No s\'ha pogut llegir la imatge seleccionada.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('El fitxer no sembla una imatge vàlida.'));
            img.onload = () => {
                let { width, height } = img;
                if (width > maxEdge || height > maxEdge) {
                    if (width >= height) {
                        height = Math.round((height * maxEdge) / width);
                        width = maxEdge;
                    } else {
                        width = Math.round((width * maxEdge) / height);
                        height = maxEdge;
                    }
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve(dataUrl);
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

function establirPreviewFotoCaptura(filename, url, infoText = 'Foto adjunta') {
    const hidden = document.getElementById('foto-archivo');
    const preview = document.getElementById('preview-foto-captura');
    const img = document.getElementById('img-preview-foto');
    const info = document.getElementById('info-preview-foto');
    const input = document.getElementById('input-foto-captura');

    if (hidden) hidden.value = filename || '';
    if (filename && url) {
        if (img) img.src = url;
        if (info) info.textContent = infoText;
        preview?.classList.remove('hidden');
    } else {
        if (img) img.src = '';
        if (input) input.value = '';
        preview?.classList.add('hidden');
    }
}

function netejarPreviewFotoCaptura() {
    const estat = document.getElementById('estat-foto-captura');
    if (estat) {
        estat.textContent = '';
        estat.classList.add('hidden');
    }
    establirPreviewFotoCaptura('', '');
}

function configurarFotosCaptura() {
    const input = document.getElementById('input-foto-captura');
    const estat = document.getElementById('estat-foto-captura');
    const btnTreure = document.getElementById('btn-treure-foto');

    btnTreure?.addEventListener('click', () => {
        netejarPreviewFotoCaptura();
    });

    input?.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) return;

        if (!navigator.onLine) {
            mostrarToast('Les fotos requereixen connexió per pujar-se al servidor.', 'info');
            input.value = '';
            return;
        }

        fotoPujant = true;
        if (estat) {
            estat.textContent = 'Comprimint i pujant foto...';
            estat.classList.remove('hidden');
        }

        try {
            const dataUrl = await comprimirImatgeClient(file, 1280, 0.8);
            const res = await apiFetch('/fotos', {
                method: 'POST',
                body: JSON.stringify({ data_url: dataUrl }),
            });
            const kb = Math.max(1, Math.round((res.bytes || 0) / 1024));
            establirPreviewFotoCaptura(res.filename, res.url, `Foto llesta (${kb} KB)`);
            if (estat) estat.classList.add('hidden');
            mostrarToast(`Foto optimitzada (${kb} KB) i adjuntada.`, 'ok');
        } catch (error) {
            netejarPreviewFotoCaptura();
            mostrarToast(`Error pujant la foto: ${error.message}`, 'error');
        } finally {
            fotoPujant = false;
        }
    });
}

function obrirModalFoto(url, caption = '') {
    const modal = document.getElementById('modal-foto');
    const img = document.getElementById('img-modal-foto');
    const cap = document.getElementById('caption-modal-foto');
    if (!modal || !img || !url) return;

    img.src = url;
    if (cap) cap.textContent = caption || 'Foto de captura';
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
}

function configurarModalFoto() {
    const modal = document.getElementById('modal-foto');
    const btnTancar = document.getElementById('btn-tancar-modal-foto');
    if (!modal) return;

    const tancar = () => {
        modal.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        const img = document.getElementById('img-modal-foto');
        if (img) img.src = '';
    };

    btnTancar?.addEventListener('click', tancar);
    modal.addEventListener('click', (ev) => {
        if (ev.target === modal) tancar();
    });
    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !modal.classList.contains('hidden')) {
            tancar();
        }
    });
}

// =======================================================
// GUIA DE TALLES MÍNIMES LEGALS (ILLES BALEARS — CAIB)
// =======================================================
const GUIA_TALLES_BALEARS = [
    // Espàrids i peixos de costa / fons molt habituals a Balears
    { nom: 'Sard / Sargo', cientific: 'Diplodus sargus', talla_cm: 23, talla_badge: '≥ 23 cm', categoria: 'peixos', alies: ['sard', 'sargo', 'sarg'], nota: 'Talla molt superior als 15 cm peninsulars.' },
    { nom: 'Orada / Dorada', cientific: 'Sparus aurata', talla_cm: 20, talla_badge: '≥ 20 cm', categoria: 'peixos', alies: ['orada', 'dorada'], nota: 'Longitud total (morro a cua estesa).' },
    { nom: 'Pagell / Breca', cientific: 'Pagellus erythrinus', talla_cm: 15, talla_badge: '≥ 15 cm', categoria: 'peixos', alies: ['pagell', 'pajel', 'pagel', 'breca'], nota: 'En reserves marines pot ser superior.' },
    { nom: 'Pàguera / Pagre', cientific: 'Pagrus pagrus', talla_cm: 18, talla_badge: '≥ 18 cm', categoria: 'peixos', alies: ['paguera', 'pagre', 'pargo'], nota: 'Longitud total.' },
    { nom: 'Déntol / Dentón', cientific: 'Dentex dentex', talla_cm: 35, talla_badge: '≥ 35 cm', categoria: 'peixos', alies: ['dentol', 'denton'], nota: 'Una de les talles més estrictes del Mediterrani.' },
    { nom: 'Variada / Mojarra', cientific: 'Diplodus vulgaris', talla_cm: 18, talla_badge: '≥ 18 cm', categoria: 'peixos', alies: ['variada', 'mojarra', 'vidriada'], nota: 'Longitud total.' },
    { nom: 'Morruda / Picudo', cientific: 'Diplodus puntazzo', talla_cm: 18, talla_badge: '≥ 18 cm', categoria: 'peixos', alies: ['morruda', 'picudo', 'sargo picudo'], nota: 'Longitud total.' },
    { nom: 'Esparrall / Raspallón', cientific: 'Diplodus annularis', talla_cm: 12, talla_badge: '≥ 12 cm', categoria: 'peixos', alies: ['esparrall', 'esparrai', 'raspallon'], nota: 'Longitud total.' },
    { nom: 'Sarg reial / Sargo breado', cientific: 'Diplodus cervinus', talla_cm: 15, talla_badge: '≥ 15 cm', categoria: 'peixos', alies: ['sarg reial', 'sargo breado', 'sargo real'], nota: 'Revisar normativa específica de reserves marines.' },
    { nom: 'Mabre / Herrera', cientific: 'Lithognathus mormyrus', talla_cm: 20, talla_badge: '≥ 20 cm', categoria: 'peixos', alies: ['mabre', 'herrera'], nota: 'Longitud total.' },
    { nom: 'Besuc / Aligote', cientific: 'Pagellus acarne', talla_cm: 17, talla_badge: '≥ 17 cm', categoria: 'peixos', alies: ['besuc', 'aligote'], nota: 'Longitud total.' },
    { nom: 'Goràs / Besugo', cientific: 'Pagellus bogaraveo', talla_cm: 33, talla_badge: '≥ 33 cm', categoria: 'peixos', alies: ['goras', 'besugo'], nota: 'Peix de profunditat.' },
    { nom: 'Salpa / Salema', cientific: 'Sarpa salpa', talla_cm: 15, talla_badge: '≥ 15 cm', categoria: 'peixos', alies: ['salpa', 'salema'], nota: 'Longitud total.' },
    { nom: 'Boga', cientific: 'Boops boops', talla_cm: 11, talla_badge: '≥ 11 cm', categoria: 'peixos', alies: ['boga'], nota: 'Longitud total.' },
    { nom: 'Gerret i xucla', cientific: 'Spicara spp.', talla_cm: 11, talla_badge: '≥ 11 cm', categoria: 'peixos', alies: ['gerret', 'xucla', 'caramel', 'chucla'], nota: 'Longitud total.' },
    { nom: 'Moll / Salmonete', cientific: 'Mullus spp.', talla_cm: 11, talla_badge: '≥ 11 cm', categoria: 'peixos', alies: ['moll', 'salmonete', 'roget'], nota: 'Moll de roca i de fang.' },
    { nom: 'Llobarro / Lubina', cientific: 'Dicentrarchus labrax', talla_cm: 25, talla_badge: '≥ 25 cm', categoria: 'peixos', alies: ['llobarro', 'lubina', 'robalo'], nota: 'En reserves marines pot exigir talles superiors.' },
    { nom: 'Cap-roig / Cabracho', cientific: 'Scorpaena scrofa', talla_cm: 30, talla_badge: '≥ 30 cm', categoria: 'peixos', alies: ['cap-roig', 'cap roig', 'caproig', 'cabracho', 'rotja'], nota: 'Actualitzat a 30 cm a les Illes Balears.' },
    { nom: 'Verderol · Cirviola / Serviola', cientific: 'Seriola dumerili', talla_cm: 35, talla_badge: '≥ 35 cm', categoria: 'peixos', alies: ['verderol', 'cirviola', 'serviola', 'lecha', 'pez limon'], nota: 'Talla mínima permanent de 35 cm a Balears.' },
    { nom: 'Anfós / Mero', cientific: 'Epinephelus marginatus', talla_cm: 35, talla_badge: '≥ 35 cm', categoria: 'peixos', alies: ['anfos', 'mero'], nota: 'Restringit o superior en reserves; altres meros (llis, blanc, bord, xerna): 45 cm.' },
    { nom: 'Xerna / Mero dentón', cientific: 'Epinephelus caninus / Polyprion', talla_cm: 45, talla_badge: '≥ 45 cm', categoria: 'peixos', alies: ['xerna', 'cherna', 'anfos llis', 'anfos blanc', 'anfos bord', 'pampol rascas'], nota: '45 cm per a xerna, anfós llis, blanc, bord i pàmpol rascàs.' },
    { nom: 'Escorball / Corvallo', cientific: 'Sciaena umbra', talla_cm: 30, talla_badge: '≥ 30 cm', categoria: 'peixos', alies: ['escorball', 'corvallo', 'corvina negra'], nota: 'Espècie sensible; respectar reserves.' },
    { nom: 'Gall de Sant Pere', cientific: 'Zeus faber', talla_cm: 30, talla_badge: '≥ 30 cm', categoria: 'peixos', alies: ['gall', 'gall de sant pere', 'san pedro'], nota: 'Longitud total.' },
    { nom: 'Rap / Rape', cientific: 'Lophius spp.', talla_cm: 30, talla_badge: '≥ 30 cm', categoria: 'peixos', alies: ['rap', 'rape'], nota: 'Longitud total.' },
    { nom: 'Verat i bis / Caballa', cientific: 'Scomber spp.', talla_cm: 18, talla_badge: '≥ 18 cm', categoria: 'peixos', alies: ['verat', 'bis', 'caballa', 'estornino'], nota: 'Longitud total.' },
    { nom: 'Sorell / Jurel', cientific: 'Trachurus spp.', talla_cm: 15, talla_badge: '≥ 15 cm', categoria: 'peixos', alies: ['sorell', 'jurel'], nota: 'Longitud total.' },
    { nom: 'Agulla / Aguja', cientific: 'Belone belone', talla_cm: 25, talla_badge: '≥ 25 cm', categoria: 'peixos', alies: ['agulla', 'aguja'], nota: 'Longitud total.' },
    { nom: 'Llissa / Lisa', cientific: 'Mugilidae spp.', talla_cm: 16, talla_badge: '≥ 16 cm', categoria: 'peixos', alies: ['llissa', 'lisa', 'mugil', 'llisa'], nota: 'Longitud total.' },
    { nom: 'Castanyola / Japuta', cientific: 'Brama brama', talla_cm: 16, talla_badge: '≥ 16 cm', categoria: 'peixos', alies: ['castanyola', 'japuta', 'palometa'], nota: 'Longitud total.' },
    { nom: 'Lluç / Merluza', cientific: 'Merluccius merluccius', talla_cm: 20, talla_badge: '≥ 20 cm', categoria: 'peixos', alies: ['lluc', 'merluza'], nota: 'Longitud total.' },
    { nom: 'Palaia / Lenguado', cientific: 'Solea vulgaris', talla_cm: 20, talla_badge: '≥ 20 cm', categoria: 'peixos', alies: ['palaia', 'lenguado', 'llenguado'], nota: 'Longitud total.' },
    { nom: 'Sardina', cientific: 'Sardina pilchardus', talla_cm: 11, talla_badge: '≥ 11 cm', categoria: 'peixos', alies: ['sardina'], nota: 'Longitud total.' },
    { nom: 'Aladroc / Boquerón', cientific: 'Engraulis encrasicolus', talla_cm: 9, talla_badge: '≥ 9 cm', categoria: 'peixos', alies: ['aladroc', 'boqueron', 'anxova'], nota: 'Longitud total.' },
    { nom: 'Mussola / Musola', cientific: 'Mustelus spp.', talla_cm: 95, talla_badge: '≥ 95 cm', categoria: 'peixos', alies: ['mussola', 'musola'], nota: 'Longitud total.' },
    { nom: 'Tonyina vermella / Atún rojo', cientific: 'Thunnus thynnus', talla_cm: 115, talla_badge: '≥ 115 cm', categoria: 'reserves', alies: ['tonyina', 'atun', 'atun rojo'], nota: '115 cm o 30 kg. Requereix autorització específica i respectar campanya/veda.' },
    // Espècies amb regulació especial a Reserves Marines o Vedes a Balears
    { nom: 'Càntera / Chopa', cientific: 'Spondyliosoma cantharus', talla_cm: null, talla_reserva_cm: 20, talla_badge: '20 cm (res.)', categoria: 'reserves', alies: ['cantera', 'chopa'], nota: 'Sense talla general obligatòria fora de reserves; dins Reserves Marines: mínim 20 cm.' },
    { nom: 'Serrà · Vaca / Serrano', cientific: 'Serranus scriba / cabrilla', talla_cm: null, talla_reserva_cm: 14, talla_badge: '14 cm (res.)', categoria: 'reserves', alies: ['serra', 'serrano', 'vaca', 'vaca serrana'], nota: 'Sense talla general fora de reserves; dins Reserves Marines: mínim 14 cm.' },
    { nom: 'Raor / Galán', cientific: 'Xyrichthys novacula', talla_cm: null, talla_badge: 'Veda abr–ago', categoria: 'reserves', alies: ['raor', 'galan', 'lorito'], nota: 'Veda anual obligatòria (1 d\'abril – 31 d\'agost) i quotes estrictes per persona/barca.' },
    { nom: 'Oblada', cientific: 'Oblada melanura', talla_cm: null, talla_badge: 'Sense mín. gen.', categoria: 'reserves', alies: ['oblada'], nota: 'Sense talla mínima general a la CAIB; respectar exemplars juvenils i quota de 5 kg/dia.' },
    // Cefalòpodes i altres
    { nom: 'Pop de roca / Pulpo', cientific: 'Octopus vulgaris', talla_cm: null, talla_badge: '≥ 1 kg', categoria: 'cefalopodes', alies: ['pop', 'pulpo', 'pop de roca'], nota: 'Pes mínim obligatori d\'1 kg per exemplar.' },
    { nom: 'Calamar i Sípia / Sepia', cientific: 'Loligo vulgaris / Sepia officinalis', talla_cm: null, talla_badge: 'Màx. 10/dia', categoria: 'cefalopodes', alies: ['calamar', 'sipia', 'sepia', 'choc', 'xoco'], nota: 'Sense talla mínima en cm, però màxim 10 exemplars conjunts/dia i prohibit usar llums.' },
    { nom: 'Bogamarí / Erizo', cientific: 'Paracentrotus / Sphaerechinus', talla_cm: 5, talla_badge: '≥ 5 / 6 cm', categoria: 'cefalopodes', alies: ['bogamari', 'erizo', 'garota'], nota: '5 cm diàmetre (comú) o 6 cm (violeta), sense comptar les pues. Revisar veda.' },
];

let guiaTallesCategoria = 'totes';
let guiaTallesCerca = '';
let tallaLegalActiva = null;

function normalitzarTextCerca(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function cercarTallaLegalPerNom(nomEspecie) {
    const net = normalitzarTextCerca(nomEspecie);
    if (!net) return null;

    // 1. Coincidència exacta per àlies
    for (const item of GUIA_TALLES_BALEARS) {
        if (item.alies.some((a) => normalitzarTextCerca(a) === net)) {
            return item;
        }
    }
    // 2. Coincidència parcial (p. ex. "Sargo comú", "Càntera grossa")
    for (const item of GUIA_TALLES_BALEARS) {
        if (
            normalitzarTextCerca(item.nom).includes(net) ||
            item.alies.some((a) => net.includes(normalitzarTextCerca(a)) && a.length >= 4)
        ) {
            return item;
        }
    }
    return null;
}

function activarChipTallaInferior() {
    const group = document.querySelector('[data-pill-group="talla"]');
    const hidden = document.getElementById('talla');
    if (!group || !hidden) return;
    const buttons = Array.from(group.querySelectorAll('button[data-value]'));
    const infBtn = buttons.find((b) => b.dataset.value === 'Inferior minima');
    if (!infBtn) return;
    if (!infBtn.classList.contains('active')) {
        infBtn.classList.add('active');
        const actius = buttons.filter((b) => b.classList.contains('active')).map((b) => b.dataset.value);
        hidden.value = actius.join(',');
    }
}

function actualitzarAvisTallaLegal(nomEspecie) {
    const box = document.getElementById('avis-talla-legal');
    const titol = document.getElementById('text-talla-legal-titol');
    const nota = document.getElementById('text-talla-legal-nota');
    const wrapCm = document.getElementById('wrap-comprovador-cm');
    const inputCm = document.getElementById('input-mida-cm');
    const resCm = document.getElementById('resultat-comprovador-cm');
    if (!box) return;

    const match = cercarTallaLegalPerNom(nomEspecie);
    tallaLegalActiva = match;
    if (inputCm) inputCm.value = '';
    if (resCm) {
        resCm.textContent = '';
        resCm.classList.add('hidden');
    }

    if (!match) {
        box.classList.add('hidden');
        return;
    }

    const limitCm = match.talla_cm ?? match.talla_reserva_cm ?? null;
    if (titol) {
        titol.textContent = `Talla legal Balears (${match.nom}): ${match.talla_badge}`;
    }
    if (nota) {
        nota.textContent = match.nota || '';
    }
    if (wrapCm) {
        wrapCm.classList.toggle('hidden', !limitCm);
    }
    box.classList.remove('hidden');
}

function renderitzarLlistaGuiaTalles() {
    const listEl = document.getElementById('llista-guia-talles');
    if (!listEl) return;

    const query = normalitzarTextCerca(guiaTallesCerca);
    const nomsCataleg = catalegEspecies.map((e) => e.nombre);

    const filtrades = GUIA_TALLES_BALEARS.filter((item) => {
        if (guiaTallesCategoria === 'cataleg') {
            const alCataleg = nomsCataleg.some((n) => cercarTallaLegalPerNom(n)?.nom === item.nom);
            if (!alCataleg) return false;
        } else if (guiaTallesCategoria !== 'totes' && item.categoria !== guiaTallesCategoria) {
            return false;
        }

        if (query) {
            const haystack = normalitzarTextCerca(`${item.nom} ${item.cientific} ${item.alies.join(' ')} ${item.nota || ''}`);
            if (!haystack.includes(query)) return false;
        }
        return true;
    });

    if (filtrades.length === 0) {
        listEl.innerHTML = '<p class="col-span-full text-xs text-abis-400 italic py-4 text-center">Cap espècie trobada amb aquest filtre.</p>';
        return;
    }

    listEl.innerHTML = filtrades
        .map((item) => {
            const badgeStyle =
                item.categoria === 'reserves'
                    ? 'bg-boia-50 border-boia-200 text-boia-700'
                    : item.categoria === 'cefalopodes'
                      ? 'bg-posidonia-50 border-posidonia-200 text-posidonia-700'
                      : 'bg-llauto-50 border-llauto-200 text-llauto-600';

            return `
                <div class="p-3 rounded-xl bg-carta-100/90 border border-carta-300/80 space-y-1.5 flex flex-col justify-between">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="text-sm font-semibold text-abis-900 leading-snug">${escapeHtml(item.nom)}</p>
                            <p class="text-[11px] italic text-abis-400 truncate">${escapeHtml(item.cientific)}</p>
                        </div>
                        <span class="px-2 py-0.5 rounded-lg border text-xs font-bold tabular-nums whitespace-nowrap shrink-0 ${badgeStyle}">
                            ${escapeHtml(item.talla_badge)}
                        </span>
                    </div>
                    ${item.nota ? `<p class="text-[11px] text-abis-600 leading-relaxed">${escapeHtml(item.nota)}</p>` : ''}
                </div>
            `;
        })
        .join('');
}

function obrirModalGuiaTalles(cercaInicial = '') {
    const modal = document.getElementById('modal-guia-talles');
    const inputCerca = document.getElementById('cerca-guia-talles');
    if (!modal) return;

    guiaTallesCerca = cercaInicial;
    if (inputCerca) inputCerca.value = cercaInicial;
    if (cercaInicial) {
        guiaTallesCategoria = 'totes';
        document.querySelectorAll('[data-guia-cat]').forEach((b) => {
            b.classList.toggle('active', b.dataset.guiaCat === 'totes');
        });
    }

    renderitzarLlistaGuiaTalles();
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    if (!cercaInicial && esEscriptori()) inputCerca?.focus();
}

function configurarGuiaTalles() {
    const modal = document.getElementById('modal-guia-talles');
    const btnTancar = document.getElementById('btn-tancar-modal-talles');
    const inputCerca = document.getElementById('cerca-guia-talles');
    const selectEspecie = document.getElementById('especie-id');
    const novaEspecieInput = document.getElementById('nueva-especie-input');
    const inputCm = document.getElementById('input-mida-cm');
    const resCm = document.getElementById('resultat-comprovador-cm');

    const tancar = () => {
        modal?.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
    };

    document.querySelectorAll('[data-obrir-guia-talles]').forEach((btn) => {
        btn.addEventListener('click', () => obrirModalGuiaTalles(''));
    });

    btnTancar?.addEventListener('click', tancar);
    modal?.addEventListener('click', (ev) => {
        if (ev.target === modal) tancar();
    });
    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
            tancar();
        }
    });

    inputCerca?.addEventListener('input', (ev) => {
        guiaTallesCerca = ev.target.value || '';
        renderitzarLlistaGuiaTalles();
    });

    document.querySelectorAll('[data-guia-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
            guiaTallesCategoria = btn.dataset.guiaCat;
            document.querySelectorAll('[data-guia-cat]').forEach((b) => {
                b.classList.toggle('active', b.dataset.guiaCat === guiaTallesCategoria);
            });
            renderitzarLlistaGuiaTalles();
        });
    });

    // Sincronització automàtica en triar o escriure una espècie a Captura
    selectEspecie?.addEventListener('change', () => {
        const val = selectEspecie.value;
        if (!val || val === '__nuevo__') {
            actualitzarAvisTallaLegal(novaEspecieInput?.value || '');
            return;
        }
        const found = catalegEspecies.find((e) => String(e.id) === String(val));
        actualitzarAvisTallaLegal(found?.nombre || '');
    });

    novaEspecieInput?.addEventListener('input', (ev) => {
        actualitzarAvisTallaLegal(ev.target.value || '');
    });

    // Comprovador ràpid en cm amb activació automàtica de "< Mínima"
    inputCm?.addEventListener('input', () => {
        if (!resCm || !tallaLegalActiva) return;
        const val = Number(inputCm.value);
        const limit = tallaLegalActiva.talla_cm ?? tallaLegalActiva.talla_reserva_cm;
        if (!inputCm.value || !Number.isFinite(val) || val <= 0 || !limit) {
            resCm.textContent = '';
            resCm.classList.add('hidden');
            return;
        }

        const etiquetaReserva = tallaLegalActiva.talla_cm === null ? ' (referència reserves marines)' : '';
        resCm.classList.remove('hidden', 'text-boia-700', 'text-posidonia-700');
        if (val < limit) {
            resCm.classList.add('text-boia-700');
            resCm.textContent = `⚠ ${val} cm és inferior a la mínima de ${limit} cm${etiquetaReserva} — marcat "< Mínima".`;
            activarChipTallaInferior();
        } else {
            resCm.classList.add('text-posidonia-700');
            resCm.textContent = `✓ ${val} cm compleix la talla mínima (${limit} cm${etiquetaReserva}).`;
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    configurarTema();
    configurarPWAiOffline();
    configurarNavegacio();
    configurarModalBackup();
    configurarModalFoto();
    configurarGuiaTalles();
    configurarStatsRecap();
    configurarControlsMapa();
    configurarRosaVents();
    configurarEstatCel();
    configurarModalitat();
    configurarFotosCaptura();
    configurarGrupsPills();
    configurarAfegirEspecie();
    configurarFiltresHistorial();
    configurarCampoExtensible('cebo-id', 'nuevo-cebo-box', 'nuevo-cebo-input');
    configurarCampoExtensible('especie-id', 'nueva-especie-box', 'nueva-especie-input');
    configurarFormulariPunt();
    configurarBotoGPS();
    configurarBotoMeteo();
    configurarFormulariTirada();
    configurarUltimesCondicions();
    configurarDesktopControls();
    mostrarSeccion(seccioInicial());
    carregarCatalegs().then(() => Promise.all([carregarHistorial(), sincronitzarCuaOffline(true)]));
});
