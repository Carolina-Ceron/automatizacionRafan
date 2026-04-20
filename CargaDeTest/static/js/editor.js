let currentCU = null;
let currentHU = null;
let currentPrueba = null;
let db = {};

// --- UTILS ---
function normalizeCU(input) {
    let clean = input.replace(/^(CU|cu)[-\s]*/i, '').trim();
    return "CU-" + clean.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

function normalizeHU(input) {
    let clean = input.replace(/^(HU|hu)[-\s]*/i, '').trim();
    return "HU-" + clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

async function deleteHU(cu, hu) {
    await fetch('/deleteHU', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ "cu":cu, "hu": hu})
},)}

async function refreshData() {
    const res = await fetch('/get_db');
    db = await res.json();
    renderTree();
    updateLists();
}

function updateLists() {
    const cuList = document.getElementById('cuOptions');
    if(cuList) {
        cuList.innerHTML = '';
        Object.keys(db).forEach(cu => cuList.innerHTML += `<option value="${cu}">`);
    }
}

function renderTree() {
    const container = document.getElementById('tree-container');
    if(!container) return;
    container.innerHTML = '';
    for (const cu in db) {
        const cuDiv = document.createElement('div');
        cuDiv.className = `tree-node cu-node ${currentCU === cu ? 'active' : ''}`;
        cuDiv.innerText = `📁 ${cu}`;
        cuDiv.onclick = () => selectCU(cu);
        container.appendChild(cuDiv);

        if (currentCU === cu) {
            for (const hu in db[cu]) {
                const divHU = document.createElement('div');
                const huDiv = document.createElement('div');
                const deleteButton = document.createElement('button');
                huDiv.className = `tree-node hu-node ${currentHU === hu ? 'active' : ''}`;
                huDiv.innerText = `📘 ${hu}`;
                deleteButton.innerText = '🗑️';
                deleteButton.className = 'delete-btn';
                deleteButton.onclick = deleteHU(cu, hu);
                huDiv.onclick = (e) => { e.stopPropagation(); selectHU(hu); };
                divHU.appendChild(huDiv);
                divHU.appendChild(deleteButton);
                container.appendChild(divHU);

                if (currentHU === hu) {
                    for (const p in db[cu][hu]) {
                        const pDiv = document.createElement('div');
                        pDiv.className = `tree-node p-node ${currentPrueba === p ? 'active' : ''}`;
                        pDiv.innerText = `🧪 ${p}`;
                        pDiv.onclick = (e) => { e.stopPropagation(); selectPrueba(p); };
                        container.appendChild(pDiv);
                    }
                }
            }
        }
    }
}

// --- EVENTOS ---
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('cuSearch').addEventListener('keydown', async (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            let val = e.target.value.trim();
            if (val) {
                val = normalizeCU(val);
                if (!db[val]) db[val] = {};
                currentCU = val;
                e.target.value = '';
                document.getElementById('hu-input-container').classList.remove('hidden');
                renderTree();
            }
        }
    });

    document.getElementById('huSearch').addEventListener('keydown', async (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            let val = e.target.value.trim();
            if (val && currentCU) {
                val = normalizeHU(val);
                if (!db[currentCU][val]) {
                    await remoteSave(currentCU, val, "Prueba 1", emptyData());
                }
                currentHU = val;
                e.target.value = '';
                await refreshData();
                selectPrueba("Prueba 1");
            }
        }
    });
});

function selectCU(cu) {
    currentCU = cu;
    currentHU = null;
    currentPrueba = null;
    document.getElementById('hu-input-container').classList.remove('hidden');
    document.getElementById('prueba-form').classList.add('hidden');
    renderTree();
}

function selectHU(hu) {
    currentHU = hu;
    currentPrueba = null;
    document.getElementById('prueba-form').classList.add('hidden');
    renderTree();
}

function selectPrueba(p) {
    currentPrueba = p;
    document.getElementById('prueba-form').classList.remove('hidden');
    document.getElementById('current-path').innerText = `${currentCU} > ${currentHU} > ${p}`;
    
    const data = (db[currentCU] && db[currentCU][currentHU]) ? (db[currentCU][currentHU][p] || emptyData()) : emptyData();
    
    document.getElementById('desc').value = data.desc || "";
    document.getElementById('estado').value = data.estado || ""; 
    document.getElementById('datos').value = data.datos || "";
    document.getElementById('res_esp').value = data.res_esp || "";
    document.getElementById('res_obt').value = data.res_obt || "";
    document.getElementById('url').value = data.url || "";
    document.getElementById('criticidad').value = data.criticidad || "";
    renderTree();
}

async function guardarPrueba() {
    const estadoVal = document.getElementById('estado').value;
    
    if (estadoVal === "") {
        const confirmacion = confirm("No has seleccionado un estado. ¿Deseas guardarla como pendiente?\n(Recuerda que deberás completarlo antes de generar el documento)");
        if (!confirmacion) return;
    }

    const contenido = {
        desc: document.getElementById('desc').value,
        url: document.getElementById('url').value,
        estado: estadoVal,
        datos: document.getElementById('datos').value,
        res_esp: document.getElementById('res_esp').value,
        res_obt: document.getElementById('res_obt').value,
        criticidad: document.getElementById('criticidad').value

    };

    // 1. Guardamos la prueba actual
    await remoteSave(currentCU, currentHU, currentPrueba, contenido);
    
    // 2. Lógica para evitar duplicados vacíos al editar
    const pruebasExistentes = Object.keys(db[currentCU][currentHU]);
    const cantidadPruebas = pruebasExistentes.length;
    
    // Solo generamos la siguiente si estamos guardando la ÚLTIMA prueba de la lista
    // Ejemplo: Si hay 5 pruebas y estoy editando la "Prueba 3", NO crea la 6.
    // Pero si estoy en la "Prueba 5", sí crea la "Prueba 6".
    if (currentPrueba === `Prueba ${cantidadPruebas}`) {
        const nextName = `Prueba ${cantidadPruebas + 1}`;
        await remoteSave(currentCU, currentHU, nextName, emptyData());
        await refreshData();
        selectPrueba(nextName); // Salta a la nueva
    } else {
        // Si estoy editando una intermedia, solo refresco y me quedo ahí
        await refreshData();
        alert("Cambios guardados correctamente.");
    }
}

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

async function remoteSave(cu, hu, p_id, contenido) {
    await fetch('/save_prueba', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cu, hu, p_id, contenido })
    });
}

function emptyData() { 
    return { desc: "", datos: "", res_esp: "", res_obt: "", estado: "" ,criticidad: "", url: ""}; 
}
document.addEventListener('paste', async (e) => {
    if (e.target.tagName === 'TEXTAREA') {
        const item = Array.from(e.clipboardData.items).find(i => i.type.includes('image'));
        if (item) {
            e.preventDefault();
            const blob = item.getAsFile();
            const reader = new FileReader();
            reader.onload = async (evt) => {
                const res = await fetch('/upload_image', {
                    method: 'POST', headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ image: evt.target.result })
                });
                const d = await res.json();
                const start = e.target.selectionStart;
                e.target.value = e.target.value.slice(0, start) + `⟦IMG-${d.filename}⟧` + e.target.value.slice(e.target.selectionEnd);
            };
            reader.readAsDataURL(blob);
        }
    }
});
refreshData();