let currentCU = null, currentHU = null, currentPrueba = null;
let db = {};
let expanded = { cu: {}, hu: {} }; // Estado de carpetas abiertas

// --- UTILS ---
const normalize = (input, prefix) => {
    let clean = input.replace(new RegExp(`^(${prefix})[-\s]*`, 'i'), '').trim();
    let words = clean.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    return `${prefix.toUpperCase()}-${words}`;
};

async function refreshData() {
    const res = await fetch('/get_db');
    db = await res.json();
    renderTree();
    updateLists();
}

function updateLists() {
    const cuList = document.getElementById('cuOptions');
    if (!cuList) return;
    cuList.innerHTML = Object.keys(db).map(cu => `<option value="${cu}">`).join('');
}

// --- RENDER TREE (Lógica de Acordeón) ---
function renderTree() {
    const container = document.getElementById('tree-container');
    if (!container) return;
    container.innerHTML = '';

    for (const cu in db) {
        // Render CU
        const cuDiv = document.createElement('div');
        cuDiv.className = `tree-node cu-node ${currentCU === cu ? 'active' : ''}`;
        cuDiv.innerText = `${expanded.cu[cu] ? '📂' : '📁'} ${cu}`;
        cuDiv.onclick = () => selectCU(cu);
        container.appendChild(cuDiv);

        // Render HUs si el CU está expandido
        if (expanded.cu[cu]) {
            for (const hu in db[cu]) {
                const huKey = `${cu}-${hu}`; // <--- Clave única para el renderizado
                
                const divHU = document.createElement('div');
                divHU.className = `hu-container tree-node ${currentHU === hu ? 'active' : ''}`;
                
                const huDiv = document.createElement('div');
                huDiv.className = 'hu-node';
                
                // Usamos la clave única para el icono
                huDiv.innerText = `${expanded.hu[huKey] ? '📖' : '📘'} ${hu}`;
                const delBtn = document.createElement('button');
                delBtn.className = 'delete-btn';
                delBtn.innerText = '🗑️';
                delBtn.onclick = (e) => { e.stopPropagation(); deleteHU(cu, hu); };

                divHU.onclick = () => selectHU(hu);
                divHU.append(huDiv, delBtn);
                container.appendChild(divHU);

                // Render Pruebas si la HU está expandida
                if (expanded.hu[huKey]) {
                    for (const p in db[cu][hu]) {
                        const pDiv = document.createElement('div');
                        pDiv.className = `tree-node p-node ${currentPrueba === p ? 'active' : ''}`;
                        pDiv.innerText = `⤷ ${p}`;
                        pDiv.onclick = (e) => { e.stopPropagation(); selectPrueba(p); };
                        container.appendChild(pDiv);
                    }
                }
            }
        }
    }
}

// --- SELECCIÓN Y EXPANSIÓN ---
function selectCU(cu) { 
    // Si el CU ya estaba abierto y lo vamos a cerrar...
    if (expanded.cu[cu]) {
        // Limpiamos el estado de sus HUs para que vuelvan a estar cerradas
        // Esto busca todas las HUs que pertenecen a este CU en la DB y las setea en false
        if (db[cu]) {
            Object.keys(db[cu]).forEach(hu => {
                expanded.hu[hu] = false;
            });
        }
    }

    currentCU = cu;
    expanded.cu[cu] = !expanded.cu[cu]; // Toggle expandir
    currentHU = currentPrueba = null;
    updateUI(cu, 'hu-input-container', true);
    renderTree();
}



function selectHU(hu) {
    currentHU = hu;
    
    // Generamos una clave única para este par CU-HU
    const huKey = `${currentCU}-${hu}`;
    
    // Solo invertimos el estado de esta HU específica en este CU
    expanded.hu[huKey] = !expanded.hu[huKey];
    
    currentPrueba = null;
    updateUI(`${currentCU} > ${hu}`, 'prueba-form', false);
    renderTree();
}

function selectPrueba(p) {
    currentPrueba = p;
    updateUI(`${currentCU} > ${currentHU} > ${p}`, null, false);
    document.getElementById('prueba-form').classList.remove('hidden');
    
    const data = db[currentCU]?.[currentHU]?.[p] || emptyData();
    ['desc', 'estado', 'datos', 'res_esp', 'res_obt', 'url', 'criticidad'].forEach(id => {
        document.getElementById(id).value = data[id] || "";
    });
    renderTree();
}

function updateUI(path, showId, hideForm) {
    const pathTitle = document.getElementById('current-path');
    if (pathTitle) pathTitle.innerText = path;
    
    if (showId) {
        const el = document.getElementById(showId);
        if (el) el.classList.remove('hidden');
    }
    
    if (hideForm) {
        const form = document.getElementById('prueba-form');
        if (form) form.classList.add('hidden');
    }
}

// --- PERSISTENCIA ---
async function remoteSave(cu, hu, p_id, contenido) {
    await fetch('/save_prueba', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cu, hu, p_id, contenido })
    });
}

async function deleteHU(cu, hu) {
    if (!confirm(`¿Eliminar ${hu}?`)) return;
    await fetch('/deleteHU', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cu, hu })
    });
    refreshData();
}

async function guardarPrueba() {
    const data = {
        desc: document.getElementById('desc').value,
        url: document.getElementById('url').value,
        estado: document.getElementById('estado').value,
        datos: document.getElementById('datos').value,
        res_esp: document.getElementById('res_esp').value,
        res_obt: document.getElementById('res_obt').value,
        criticidad: document.getElementById('criticidad').value
    };

    if (data.estado === "" && !confirm("¿Guardar como pendiente?")) return;

    await remoteSave(currentCU, currentHU, currentPrueba, data);
    
    const pruebas = Object.keys(db[currentCU][currentHU]);
    if (currentPrueba === `Prueba ${pruebas.length}`) {
        const next = `Prueba ${pruebas.length + 1}`;
        await remoteSave(currentCU, currentHU, next, emptyData());
        await refreshData();
        selectPrueba(next);
    } else {
        await refreshData();
        alert("Guardado.");
    }
}

// --- EVENTOS ---
document.addEventListener('DOMContentLoaded', () => {
    const setupSearch = (id, prefix, nextContainer) => {
        document.getElementById(id).addEventListener('keydown', async (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            let val = normalize(e.target.value, prefix);
            if (prefix === 'CU') {
                if (!db[val]) db[val] = {};
                selectCU(val);
            } else if (currentCU) {
                if (!db[currentCU][val]) await remoteSave(currentCU, val, "Prueba 1", emptyData());
                currentHU = val;
                await refreshData();
                selectPrueba("Prueba 1");
            }
            e.target.value = '';
        });
    };

    setupSearch('cuSearch', 'CU');
    setupSearch('huSearch', 'HU');
});

// Manejo de imágenes pegadas
document.addEventListener('paste', async (e) => {
    if (e.target.tagName !== 'TEXTAREA') return;
    const item = Array.from(e.clipboardData.items).find(i => i.type.includes('image'));
    if (!item) return;

    e.preventDefault();
    const reader = new FileReader();
    reader.onload = async (evt) => {
        const res = await fetch('/upload_image', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ image: evt.target.result })
        });
        const d = await res.json();
        const start = e.target.selectionStart;
        e.target.value = e.target.value.slice(0, start) + `⟦IMG-${d.filename}⟧` + e.target.value.slice(e.target.selectionEnd);
    };
    reader.readAsDataURL(item.getAsFile());
});
async function generarWord() {
    const res = await fetch('/get_db');
    const dbTemp = await res.json();
    let errores = [];

    for (const cu in dbTemp) {
        for (const hu in dbTemp[cu]) {
            for (const p in dbTemp[cu][hu]) {
                const data = dbTemp[cu][hu][p];
                
                // Verificamos si la prueba tiene ALGO de contenido
                const tieneContenido = data.desc.trim() || data.datos.trim() || data.res_esp.trim() || data.res_obt.trim();
                
                // Si tiene contenido pero NO tiene estado, bloqueamos
                if (tieneContenido && data.estado === "") {
                    errores.push(`${cu} -> ${hu} -> ${p}`);
                }
            }
        }
    }

    if (errores.length > 0) {
        alert("Faltan estados en pruebas que tienen contenido:\n\n" + errores.join("\n") + "\n\nPor favor, complétalos antes de exportar.");
    } else {
        window.location.href = '/generate_word/' + currentCU;//´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´
    }
}
const emptyData = () => ({ desc: "", datos: "", res_esp: "", res_obt: "", estado: "", criticidad: "", url: "" });

refreshData();