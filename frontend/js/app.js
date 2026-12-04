function mostrarSeccion(seccion) {
    document.querySelectorAll('.seccion').forEach((el) => {
        el.classList.add('oculta');
    });

    const target = document.getElementById(`sec-${seccion}`);
    if (target) {
        target.classList.remove('oculta');
    }

    document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.seccion === seccion);
    });
}

function configurarCampoExtensible(selectId, boxId, inputId) {
    const select = document.getElementById(selectId);
    const box = document.getElementById(boxId);
    const input = document.getElementById(inputId);

    if (!select || !box || !input) return;

    select.addEventListener('change', () => {
        const esNuevo = select.value === '__nuevo__';
        box.classList.toggle('oculta', !esNuevo);
        input.required = esNuevo;
        if (!esNuevo) {
            input.value = '';
        }
    });
}

function configurarFormularioTemporal(formId) {
    const form = document.getElementById(formId);
    if (!form) return;

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        alert('El backend API todavía está en desarrollo. Los datos aún no se guardan en la base de datos.');
    });
}

document.addEventListener('DOMContentLoaded', () => {
    configurarCampoExtensible('cebo-id', 'nuevo-cebo-box', 'nuevo-cebo-input');
    configurarCampoExtensible('especie-id', 'nueva-especie-box', 'nueva-especie-input');
    configurarFormularioTemporal('form-tirada');
    configurarFormularioTemporal('form-punto');
});
