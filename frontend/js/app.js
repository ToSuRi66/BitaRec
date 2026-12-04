const API_BASE = '/api';

const PILL_DEFAULTS = {
    actividad: 'Normal',
    talla: 'Mediano',
    'altura-fondo': 'Fondo',
};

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

function mostrarToast(missatge, tipus = 'ok') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const estils = {
        ok: 'bg-posidonia-700 text-carta-50 border-posidonia-600',
        error: 'bg-boia-700 text-carta-50 border-boia-600',
        info: 'bg-abis-900 text-carta-50 border-abis-700',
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
        throw new Error(data.error || `Error del servidor (HTTP ${res.status})`);
    }

    return data;
}

function mostrarSeccion(seccion) {
    document.querySelectorAll('.seccion').forEach((el) => {
        el.classList.add('hidden');
    });

    const target = document.getElementById(`sec-${seccion}`);
    if (target) {
        target.classList.remove('hidden');
    }

    document.querySelectorAll('.nav-pill[data-seccion]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.seccion === seccion);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function configurarNavegacio() {
    document.querySelectorAll('.nav-pill[data-seccion]').forEach((btn) => {
        btn.addEventListener('click', () => {
            mostrarSeccion(btn.dataset.seccion);
        });
    });

    document.getElementById('brand-home-btn')?.addEventListener('click', () => {
        mostrarSeccion('captura');
    });

    document.getElementById('btn-anar-nou-punt')?.addEventListener('click', () => {
        mostrarSeccion('punto');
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
        const hiddenInput = document.getElementById(targetId);
        const buttons = Array.from(group.querySelectorAll('button[data-value]'));
        if (!hiddenInput || buttons.length === 0) return;

        buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                hiddenInput.value = btn.dataset.value;
                buttons.forEach((b) => b.classList.toggle('active', b === btn));
            });
        });
    });
}

function reiniciarControlsTactils() {
    // Reiniciar rosa dels vents
    document.querySelectorAll('#rosa-vents [data-vent]').forEach((chip) => {
        chip.classList.remove('active');
    });

    // Reiniciar grups qualitatius als valors per defecte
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

    const espBox = document.getElementById('nueva-especie-box');
    const espInput = document.getElementById('nueva-especie-input');
    if (espBox) espBox.classList.add('hidden');
    if (espInput) {
        espInput.required = false;
        espInput.value = '';
    }
}

function renderitzarLlistaPunts(punts) {
    const llista = document.getElementById('llista-punts');
    const comptador = document.getElementById('comptador-punts');
    if (comptador) {
        comptador.textContent = punts.length === 1 ? '1 punt' : `${punts.length} punts`;
    }
    if (!llista) return;

    if (punts.length === 0) {
        llista.innerHTML = '<p class="text-sm text-abis-400 italic">Encara no tens cap marca de sonda guardada. Afegeix la primera al formulari de dalt.</p>';
        return;
    }

    llista.innerHTML = punts
        .map((p) => {
            const num = String(p.numero_sonda).padStart(3, '0');
            const prof = p.profundidad_m !== null ? `${p.profundidad_m} m` : 'Prof. n/d';
            const lat = Number(p.latitud).toFixed(5);
            const lon = Number(p.longitud).toFixed(5);

            return `
                <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-carta-100 border border-carta-300/80">
                    <div class="flex items-center gap-3 min-w-0">
                        <span class="px-2.5 py-1 rounded-lg bg-llauto-50 border border-llauto-200 text-llauto-600 text-xs font-semibold tabular-nums shrink-0">
                            Punt ${escapeHtml(num)}
                        </span>
                        <div class="min-w-0">
                            <p class="text-sm font-medium text-abis-900 tabular-nums">${escapeHtml(prof)}</p>
                            <p class="text-xs text-abis-400 tabular-nums truncate">${escapeHtml(lat)}, ${escapeHtml(lon)}</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button"
                                class="btn-secundario"
                                data-usar-punt="${escapeHtml(p.id)}">
                            Usar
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

    llista.querySelectorAll('[data-usar-punt]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const select = document.getElementById('punto-id');
            if (select) select.value = btn.dataset.usarPunt;
            mostrarSeccion('captura');
            mostrarToast('Punt seleccionat per a la nova tirada.', 'info');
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
                await carregarPunts();
                mostrarToast(`Marca Punt ${num} eliminada.`, 'ok');
            } catch (error) {
                mostrarToast(error.message, 'error');
                btn.disabled = false;
            }
        });
    });
}

async function carregarPunts(selectedId = null) {
    const select = document.getElementById('punto-id');
    const btnAnarNouPunt = document.getElementById('btn-anar-nou-punt');
    if (!select) return;

    const previ = selectedId ?? select.value;
    const punts = await apiFetch('/puntos');

    renderitzarLlistaPunts(punts);

    select.innerHTML = '';

    if (punts.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = '-- Encara no hi ha punts (crea\'n un a «Punts») --';
        select.appendChild(opt);
        if (btnAnarNouPunt) btnAnarNouPunt.classList.remove('hidden');
        return;
    }

    if (btnAnarNouPunt) btnAnarNouPunt.classList.add('hidden');

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- Selecciona punt de la sonda --';
    select.appendChild(placeholder);

    punts.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = String(p.id);
        const num = String(p.numero_sonda).padStart(3, '0');
        const prof = p.profundidad_m !== null ? ` (${p.profundidad_m} m)` : '';
        opt.textContent = `Punt ${num}${prof}`;
        select.appendChild(opt);
    });

    if (previ && punts.some((p) => String(p.id) === String(previ))) {
        select.value = String(previ);
    }
}

async function carregarEsquers(selectedId = null) {
    const select = document.getElementById('cebo-id');
    if (!select) return;

    const previ = selectedId ?? select.value;
    const cebos = await apiFetch('/cebos');

    select.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- Selecciona esquer o mescla --';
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
}

async function carregarEspecies(selectedId = null) {
    const select = document.getElementById('especie-id');
    if (!select) return;

    const previ = selectedId ?? select.value;
    const especies = await apiFetch('/especies');

    select.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- Sense captura / Selecciona espècie --';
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

function configurarFormulariPunt() {
    const form = document.getElementById('form-punto');
    const btn = document.getElementById('btn-guardar-punto');
    if (!form || !btn) return;

    const textOriginal = btn.querySelector('span')?.textContent || btn.textContent;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const formData = new FormData(form);
        const payload = {
            numero_sonda: Number(formData.get('numero_sonda')),
            latitud: Number(formData.get('latitud')),
            longitud: Number(formData.get('longitud')),
            profundidad_m: formData.get('profundidad_m') ? Number(formData.get('profundidad_m')) : null,
        };

        setButtonLoading(btn, true, 'Guardant marca...', textOriginal);

        try {
            const creat = await apiFetch('/puntos', {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            form.reset();
            await carregarPunts(creat.id);
            mostrarSeccion('captura');
            const num = String(creat.numero_sonda).padStart(3, '0');
            mostrarToast(`Marca Punt ${num} guardada i seleccionada.`, 'ok');
        } catch (error) {
            mostrarToast(`Error guardant la marca: ${error.message}`, 'error');
        } finally {
            setButtonLoading(btn, false, 'Guardant marca...', textOriginal);
        }
    });
}

function configurarFormulariTirada() {
    const form = document.getElementById('form-tirada');
    const btn = document.getElementById('btn-guardar-tirada');
    if (!form || !btn) return;

    const textOriginal = btn.querySelector('span')?.textContent || btn.textContent;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const formData = new FormData(form);
        let ceboId = formData.get('cebo_id');
        let especieId = formData.get('especie_id');

        setButtonLoading(btn, true, 'Guardant tirada...', textOriginal);

        try {
            // Alta ràpida de nou esquer
            if (ceboId === '__nuevo__') {
                const nomEsquer = String(document.getElementById('nuevo-cebo-input')?.value || '').trim();
                const esNatural = Boolean(document.getElementById('nuevo-cebo-natural')?.checked);
                if (!nomEsquer) {
                    throw new Error('Indica el nom del nou esquer abans de guardar.');
                }

                const nouCebo = await apiFetch('/cebos', {
                    method: 'POST',
                    body: JSON.stringify({ nombre: nomEsquer, es_natural: esNatural }),
                });
                ceboId = String(nouCebo.id);
                await carregarEsquers(ceboId);
            }

            // Alta ràpida de nova espècie
            if (especieId === '__nuevo__') {
                const nomEspecie = String(document.getElementById('nueva-especie-input')?.value || '').trim();
                if (!nomEspecie) {
                    throw new Error('Indica el nom de la nova espècie abans de guardar.');
                }

                const novaEspecie = await apiFetch('/especies', {
                    method: 'POST',
                    body: JSON.stringify({ nombre: nomEspecie }),
                });
                especieId = String(novaEspecie.id);
                await carregarEspecies(especieId);
            }

            const especies = [];
            if (especieId) {
                especies.push({
                    especie_id: Number(especieId),
                    actividad: formData.get('actividad') || 'Normal',
                    talla: formData.get('talla') || 'Mediano',
                    altura_fondo: formData.get('altura_fondo') || 'Fondo',
                });
            }

            const payload = {
                punto_id: Number(formData.get('punto_id')),
                cebo_id: Number(ceboId),
                rumbo_grados: formData.get('rumbo_grados') !== '' ? Number(formData.get('rumbo_grados')) : null,
                velocidad_nudos: formData.get('velocidad_nudos') !== '' ? Number(formData.get('velocidad_nudos')) : null,
                viento_dir: String(formData.get('viento_dir') || '').trim() || null,
                viento_nudos: formData.get('viento_nudos') !== '' ? Number(formData.get('viento_nudos')) : null,
                mar_estado: formData.get('mar_estado') || null,
                marea_estado: formData.get('marea_estado') || null,
                notas: String(formData.get('notas') || '').trim() || null,
                especies,
            };

            const tirada = await apiFetch('/tiradas', {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            form.reset();
            amagarCampsExtensibles();
            reiniciarControlsTactils();
            await carregarCatalegs();

            const numPunt = String(tirada.numero_sonda).padStart(3, '0');
            mostrarToast(`Tirada registrada al Punt ${numPunt}.`, 'ok');
        } catch (error) {
            mostrarToast(`Error guardant la tirada: ${error.message}`, 'error');
        } finally {
            setButtonLoading(btn, false, 'Guardant tirada...', textOriginal);
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    configurarNavegacio();
    configurarRosaVents();
    configurarGrupsPills();
    configurarCampoExtensible('cebo-id', 'nuevo-cebo-box', 'nuevo-cebo-input');
    configurarCampoExtensible('especie-id', 'nueva-especie-box', 'nueva-especie-input');
    configurarFormulariPunt();
    configurarFormulariTirada();
    carregarCatalegs();
});
