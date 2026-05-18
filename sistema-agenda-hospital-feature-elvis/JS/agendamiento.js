/* ============================================================
   SISTEMA RIS - AGENDAMIENTO RÁPIDO (HUCA)
   Versión Final: Carrito de Múltiples Estudios (Sin Límite)
   ============================================================ */

let estudiosDisponibles = [];
let pacienteSeleccionado = null;
let estudioSeleccionado = null;
let horasSeleccionadas = []; 

// 🔴 Memoria para el carrito de estudios múltiples
let carritoEstudiosExtra = [];
let estudioTemporalExtra = null;

let todasLasCitasDelDia = []; 
let citasFiltradas = []; 
let paginaActual = 1;         
const citasPorPagina = 8;
let horaFiltroActual = "auto"; 

document.addEventListener("DOMContentLoaded", async function () {
    const sesionValida = await validarSesionAgendamiento();
    if (sesionValida) {
        configurarFlatpickr();
        configurarEventosIniciales();
        configurarEventosModalDetalles();
        await cargarEstudiosActivos();
        configurarCarritoEstudios();
        bloquearCajasPaciente();
        document.getElementById("mensajePacienteCita").textContent = "Escriba y presione Enter...";
        
        cargarCitasDelDia(true);

        setInterval(() => {
            if (document.querySelectorAll('.modal-overlay.activo').length === 0) {
                cargarCitasDelDia(false); 
            }
        }, 60000);
    }
});

async function validarSesionAgendamiento() {
    try {
        const respuesta = await fetch("../api/session.php", { method: "GET", cache: "no-store" });
        const resultado = await respuesta.json();
        if (!resultado.success) window.location.href = "../index.html"; 
        return resultado.success;
    } catch (error) { 
        window.location.href = "../index.html"; 
        return false; 
    }
}

function configurarFlatpickr() {
    const inputFecha = document.getElementById("fechaCita");
    const hoyObj = new Date();
    const yyyy = hoyObj.getFullYear();
    const mm = String(hoyObj.getMonth() + 1).padStart(2, "0");
    const dd = String(hoyObj.getDate()).padStart(2, "0");
    inputFecha.value = `${yyyy}-${mm}-${dd}`; 

    flatpickr("#fechaCita", {
        locale: "es", 
        dateFormat: "Y-m-d", 
        defaultDate: new Date(), 
        altInput: true,
        altFormat: "F j, Y", 
        disableMobile: "true", 
        onChange: async function() {
            limpiarHoraSeleccionada();
            await cargarHorariosDisponibles();
            await cargarCitasDelDia(true);
        }
    });
}

function esFechaHoy(fechaStr) {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    return fechaStr === `${yyyy}-${mm}-${dd}`;
}

function esFechaPasada(fechaSeleccionada) {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0); 
    const seleccion = new Date(fechaSeleccionada + "T00:00:00");
    return seleccion < hoy;
}

function esHoraPasada(fechaStr, horaStr) {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    const hoyStr = `${yyyy}-${mm}-${dd}`;

    if (fechaStr !== hoyStr) return false;
    const ahora = new Date();
    const slot = new Date(`${fechaStr}T${horaStr}`);
    return slot <= ahora;
}

function configurarEventosIniciales() {
    document.getElementById("btnLogout").addEventListener("click", async () => {
        await fetch("../api/logout.php", { method: "POST" });
        window.location.href = "../index.html";
    });
    
    const inputPaciente = document.getElementById("identificacionPaciente");
    const btnSinCedula = document.getElementById("btnSinCedula");

    document.getElementById("btnBuscarPaciente").addEventListener("click", () => buscarPacienteDirecto(false));
    
    if(btnSinCedula) {
        btnSinCedula.addEventListener("click", () => {
            const randomNum = Math.floor(1000000 + Math.random() * 9000000);
            inputPaciente.value = "000" + randomNum;
            buscarPacienteDirecto(true); 
        });
    }

    inputPaciente.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault(); 
            if (inputPaciente.value.trim() === "0") {
                const randomNum = Math.floor(1000000 + Math.random() * 9000000);
                inputPaciente.value = "000" + randomNum;
            }
            buscarPacienteDirecto(true); 
        }
    });

    configurarComboEstudios();

    document.getElementById("formAgendamientoRapido").addEventListener("submit", (e) => {
        e.preventDefault(); 
        guardarOCambiarCita();
    });

    document.getElementById("btnAbrirModalHorarios").addEventListener("click", () => {
        if (!esFechaPasada(document.getElementById("fechaCita").value)) {
            abrirModalSiEstaListo(); 
        }
    });

    document.getElementById("btnCerrarModal").addEventListener("click", () => {
        document.getElementById("modalHorarios").classList.remove("activo");
    });
    
    if (document.getElementById("btnRecargarAgenda")) {
        document.getElementById("btnRecargarAgenda").addEventListener("click", () => cargarCitasDelDia(true));
    }
    
    if (document.getElementById("btnCancelarReprogramacion")) {
        document.getElementById("btnCancelarReprogramacion").addEventListener("click", cancelarModoReprogramacion);
    }

    // 🔴 AQUÍ ESTÁ EL FIX: Le damos vida al botón de guardar del modal
    const btnRegistrar = document.getElementById("btnRegistrarCita");
    if(btnRegistrar) {
        btnRegistrar.addEventListener("click", guardarOCambiarCita);
    }

    const txtObservaciones = document.getElementById("observacionesNuevaCita");
    if (txtObservaciones) {
        txtObservaciones.addEventListener("keydown", function(e) {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault(); 
                const btnGuardar = document.getElementById("btnRegistrarCita");
                if (!btnGuardar.disabled) {
                    btnGuardar.click(); 
                } else {
                    alert("⚠️ Por favor, seleccione un horario antes de agendar.");
                }
            }
        });
    }
}

async function buscarPacienteDirecto(fueConEnter = false) {
    const inputCedula = document.getElementById("identificacionPaciente");
    let busqueda = inputCedula.value.trim();
    const msj = document.getElementById("mensajePacienteCita");
    const lista = document.getElementById("comboListaPacientes");
    
    if (fueConEnter && busqueda === "0") {
        const randomNum = Math.floor(1000000 + Math.random() * 9000000);
        busqueda = "000" + randomNum;
        inputCedula.value = busqueda;
    }

    if (busqueda.length === 0) {
        bloquearCajasPaciente();
        return;
    }

    if (busqueda.length < 3) return;

    if (busqueda.startsWith("000") && busqueda.length === 10) {
        lista.style.display = "none";
        prepararPacienteNuevo(busqueda);
        msj.textContent = "Modo Urgencia N/N. Ingrese el nombre real.";
        msj.style.color = "#ff9800";
        return; 
    }

    try {
        msj.textContent = "Buscando...";
        msj.style.color = "#666";

        const res = await fetch(`../api/pacientes_buscar.php?termino=${encodeURIComponent(busqueda)}`);
        const data = await res.json();

        if (data.success && data.pacientes.length > 0) {
            if (fueConEnter || data.pacientes.length === 1) {
                seleccionarPaciente(data.pacientes[0]);
                msj.textContent = "Paciente encontrado."; 
                msj.style.color = "green";
            } else {
                lista.innerHTML = "";
                data.pacientes.slice(0, 10).forEach(pac => {
                    const div = document.createElement("div");
                    div.className = "combo-opcion";
                    div.style.padding = "10px";
                    div.style.cursor = "pointer";
                    div.innerHTML = `<strong>${pac.nombres} ${pac.apellidos}</strong><br><small>C.I: ${pac.identificacion}</small>`;
                    div.onclick = () => {
                        seleccionarPaciente(pac);
                        msj.textContent = "Paciente encontrado."; 
                        msj.style.color = "green";
                    };
                    lista.appendChild(div);
                });
                lista.style.display = "block";
            }
        } else {
            lista.style.display = "none";
            prepararPacienteNuevo(busqueda);
            msj.textContent = "Paciente Nuevo. Llene sus datos.";
            msj.style.color = "#ff9800";
        }
    } catch (e) { 
        console.error(e); 
        msj.textContent = "Error de conexión.";
        msj.style.color = "red";
    }
}

function seleccionarPaciente(pac) {
    pacienteSeleccionado = pac;
    document.getElementById("identificacionPaciente").value = pac.identificacion; 
    
    const nom = pac.nombres === "undefined" ? "" : pac.nombres;
    const ape = pac.apellidos === "undefined" ? "" : pac.apellidos;

    const txtNombre = document.getElementById("nombrePaciente");
    const txtTelefono = document.getElementById("telefonoPaciente");
    
    txtNombre.value = `${nom || ""} ${ape || ""}`.trim();
    txtTelefono.value = pac.telefono === "undefined" ? "" : (pac.telefono || "");
    
    txtNombre.disabled = true;
    txtTelefono.disabled = true;
    txtNombre.style.backgroundColor = "#f4f7f6";
    txtTelefono.style.backgroundColor = "#f4f7f6";

    document.getElementById("comboListaPacientes").style.display = "none";
    document.getElementById("buscadorEstudio").focus(); 
}

function prepararPacienteNuevo(cedula) {
    pacienteSeleccionado = { identificacion: cedula, esNuevo: true }; 
    
    const txtNombre = document.getElementById("nombrePaciente");
    const txtTelefono = document.getElementById("telefonoPaciente");
    
    txtNombre.removeAttribute("disabled");
    txtTelefono.removeAttribute("disabled");
    txtNombre.disabled = false;
    txtTelefono.disabled = false;
    
    txtNombre.style.backgroundColor = "#ffffff";
    txtTelefono.style.backgroundColor = "#ffffff";
    
    txtNombre.value = "";
    txtTelefono.value = "";
    
    setTimeout(() => { txtNombre.focus(); }, 50); 
}

function bloquearCajasPaciente() {
    const txtNombre = document.getElementById("nombrePaciente");
    const txtTelefono = document.getElementById("telefonoPaciente");
    txtNombre.value = "";
    txtTelefono.value = "";
    
    txtNombre.disabled = true;
    txtTelefono.disabled = true;
    txtNombre.style.backgroundColor = "#f4f7f6";
    txtTelefono.style.backgroundColor = "#f4f7f6";
    pacienteSeleccionado = null;
}

async function cargarEstudiosActivos() {
    try {
        const respuesta = await fetch("../api/estudios_listar.php?solo_activos=1");
        const resultado = await respuesta.json();
        estudiosDisponibles = resultado.success ? resultado.estudios : [];
    } catch (error) { console.error(error); }
}

function configurarComboEstudios() {
    const b = document.getElementById("buscadorEstudio");
    const l = document.getElementById("comboListaEstudios");
    
    b.addEventListener("input", () => {
        const f = normalizarTexto(b.value);
        l.innerHTML = "";
        const sugs = estudiosDisponibles.filter(e => normalizarTexto(e.nombre).includes(f) || normalizarTexto(e.area).includes(f)).slice(0, 10);
        
        sugs.forEach(e => {
            const d = document.createElement("div");
            d.className = "combo-opcion";
            d.innerHTML = `<strong>${e.nombre}</strong><br><small>${e.area}</small>`;
            d.style.padding = "8px";
            d.style.cursor = "pointer";
            d.style.borderBottom = "1px solid #eee";
            
            d.onclick = async () => { 
                estudioSeleccionado = e; 
                document.getElementById("estudio").value = e.id; 
                b.value = e.nombre; 
                l.style.display = "none"; 
                
                await cargarHorariosDisponibles(); 
                abrirModalSiEstaListo();
            };
            l.appendChild(d);
        });
        l.style.display = sugs.length ? "block" : "none";
    });

    b.addEventListener("keydown", async (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            const f = normalizarTexto(b.value);
            const sugs = estudiosDisponibles.filter(es => normalizarTexto(es.nombre).includes(f) || normalizarTexto(es.area).includes(f));
            
            if (sugs.length > 0) {
                const est = sugs[0]; 
                estudioSeleccionado = est;
                document.getElementById("estudio").value = est.id;
                b.value = est.nombre;
                l.style.display = "none";
                
                await cargarHorariosDisponibles();
                abrirModalSiEstaListo();
            }
        }
    });

    b.addEventListener("focus", function () {
        if(this.value === "") this.dispatchEvent(new Event('input'));
    });
}

/* ============================================================
   🔴 NUEVO: FUNCIONES DEL CARRITO DE ESTUDIOS
   ============================================================ */
function configurarCarritoEstudios() {
    const bExtra = document.getElementById("buscadorEstudioExtra");
    const lExtra = document.getElementById("comboListaEstudiosExtra");
    const btnAñadir = document.getElementById("btnAgregarEstudioExtra");

    if(!bExtra || !lExtra || !btnAñadir) return;

    bExtra.addEventListener("input", () => {
        const f = normalizarTexto(bExtra.value);
        lExtra.innerHTML = "";
        const sugs = estudiosDisponibles.filter(e => normalizarTexto(e.nombre).includes(f) || normalizarTexto(e.area).includes(f)).slice(0, 10);
        
        sugs.forEach(e => {
            const d = document.createElement("div");
            d.className = "combo-opcion";
            d.innerHTML = `<strong>${e.nombre}</strong><br><small>${e.area}</small>`;
            d.style.padding = "8px";
            d.style.cursor = "pointer";
            d.style.borderBottom = "1px solid #eee";
            
            d.onclick = () => { 
                estudioTemporalExtra = e; 
                bExtra.value = e.nombre; 
                lExtra.style.display = "none"; 
            };
            lExtra.appendChild(d);
        });
        lExtra.style.display = sugs.length ? "block" : "none";
    });

    btnAñadir.addEventListener("click", () => {
        if(estudioTemporalExtra) {
            const idPrincipal = document.getElementById("estudio").value;
            if(estudioTemporalExtra.id == idPrincipal) {
                alert("⚠️ Este estudio ya está seleccionado como el estudio principal.");
                return;
            }
            if(carritoEstudiosExtra.some(e => e.id === estudioTemporalExtra.id)) {
                alert("⚠️ Este estudio ya fue agregado a la lista.");
                return;
            }

            carritoEstudiosExtra.push(estudioTemporalExtra);
            renderizarCarritoExtra();
            bExtra.value = "";
            estudioTemporalExtra = null;
        } else {
            alert("⚠️ Por favor, seleccione un estudio de la lista desplegable antes de añadirlo.");
        }
    });
}

function renderizarCarritoExtra() {
    const ul = document.getElementById("listaEstudiosAgregados");
    if(!ul) return;
    ul.innerHTML = "";
    
    carritoEstudiosExtra.forEach((est, index) => {
        const li = document.createElement("li");
        li.style.padding = "10px";
        li.style.background = "#e8f5e9";
        li.style.border = "1px solid #c8e6c9";
        li.style.marginBottom = "6px";
        li.style.borderRadius = "4px";
        li.style.display = "flex";
        li.style.justifyContent = "space-between";
        li.style.alignItems = "center";
        li.innerHTML = `
            <span><strong>Modalidad:</strong> ${est.nombre} <span style="color:#2e7d32; font-weight:bold; font-size:0.8rem;">(Agregado)</span></span>
            <button type="button" style="color:#d32f2f; background:none; border:none; cursor:pointer; font-weight:bold; font-size:1.1rem; padding:0 5px;" onclick="eliminarDelCarrito(${index})">×</button>
        `;
        ul.appendChild(li);
    });
}

// Función global para que el botón X la encuentre
window.eliminarDelCarrito = function(index) {
    carritoEstudiosExtra.splice(index, 1);
    renderizarCarritoExtra();
};

function abrirModalSiEstaListo() {
    const btnAbrir = document.getElementById("btnAbrirModalHorarios");
    if (!btnAbrir.disabled) {
        
        const nom = document.getElementById("nombrePaciente").value || "N/A";
        const ced = document.getElementById("identificacionPaciente").value || "N/A";
        document.getElementById("resumenPaciente").value = ced + " - " + nom;
        document.getElementById("resumenTelefono").value = document.getElementById("telefonoPaciente").value || "N/A";
        document.getElementById("resumenEstudio").value = document.getElementById("buscadorEstudio").value;
        document.getElementById("resumenFecha").value = document.getElementById("fechaCita").value;

        const idEdicion = document.getElementById("citaReprogramarId").value;
        document.getElementById("tituloModalHorarios").textContent = idEdicion ? "Confirmar Modificación" : "Confirmar Nueva Cita";

        const cajaExtra = document.getElementById("cajaEstudiosExtra");
        if(cajaExtra) cajaExtra.style.display = "block";

        document.getElementById("modalHorarios").classList.add("activo");
        
        setTimeout(() => {
            document.getElementById("observacionesNuevaCita").focus();
        }, 100);
    }
}

async function cargarHorariosDisponibles() {
    const fecha = document.getElementById("fechaCita").value;
    const estudioId = document.getElementById("estudio").value;
    const contenedor = document.getElementById("contenedorHorarios");
    const btnAbrir = document.getElementById("btnAbrirModalHorarios");
    const idEdicion = document.getElementById("citaReprogramarId").value;

    if (!fecha || !estudioId || estudioId === "undefined") {
        btnAbrir.disabled = true;
        btnAbrir.textContent = "COMPLETA DATOS PARA VER HORARIOS";
        return;
    }

    if (esFechaPasada(fecha)) {
        btnAbrir.disabled = true;
        btnAbrir.textContent = "SOLO LECTURA (FECHA PASADA)";
        btnAbrir.style.backgroundColor = "#666";
        return;
    }

    try {
        const res = await fetch(`../api/horarios_disponibles.php?fecha=${fecha}&estudio_id=${estudioId}`);
        const data = await res.json();
        
        contenedor.innerHTML = ""; 
        
        if (data.horarios && data.horarios.length > 0) {
            btnAbrir.disabled = false;
            btnAbrir.textContent = idEdicion ? "CONFIRMAR O CAMBIAR HORA" : "VER HORARIOS DISPONIBLES";
            btnAbrir.style.backgroundColor = idEdicion ? "#ff9800" : "#BA1C21";

            data.horarios.forEach(h => {
                const btn = document.createElement("button");
                btn.type = "button";
                
                const yaPaso = esHoraPasada(fecha, h.hora_inicio);
                const esLaHoraActual = (idEdicion && horasSeleccionadas.includes(h.hora_inicio));
                const disponible = (h.disponible || esLaHoraActual) && !yaPaso;

                btn.className = disponible ? "btn-horario" : "btn-horario ocupado";
                btn.textContent = h.hora_inicio.substring(0,5);
                btn.disabled = !disponible;

                if (esLaHoraActual) {
                    btn.classList.add("seleccionado");
                    document.getElementById("btnRegistrarCita").disabled = false; 
                }

                if (disponible) {
                    btn.onclick = () => {
                        if (idEdicion) { 
                            horasSeleccionadas = [h.hora_inicio];
                            document.querySelectorAll(".btn-horario").forEach(b => b.classList.remove("seleccionado"));
                            btn.classList.add("seleccionado");
                        } else { 
                            if (btn.classList.contains("seleccionado")) {
                                horasSeleccionadas = horasSeleccionadas.filter(x => x !== h.hora_inicio);
                                btn.classList.remove("seleccionado");
                            } else {
                                horasSeleccionadas.push(h.hora_inicio);
                                btn.classList.add("seleccionado");
                            }
                        }
                        document.getElementById("btnRegistrarCita").disabled = horasSeleccionadas.length === 0;
                    };
                }
                contenedor.appendChild(btn);
            });
        } else {
            btnAbrir.disabled = true;
            btnAbrir.textContent = "NO HAY TURNOS DISPONIBLES";
            contenedor.innerHTML = "<p style='grid-column: 1/-1; text-align:center;'>No se encontraron franjas horarias para este estudio.</p>";
        }
    } catch (e) { 
        console.error(e);
        contenedor.innerHTML = "<p style='color:red;'>Error al conectar con el servidor.</p>";
    }
}

async function cargarCitasDelDia(forzarAutoFiltro = false) {
    const inputFecha = document.getElementById("fechaCita");
    if (!inputFecha) return; 
    
    const fecha = inputFecha.value;
    if (!fecha) return;

    if (forzarAutoFiltro) {
        horaFiltroActual = "auto";
        paginaActual = 1;
    }

    try {
        const res = await fetch(`../api/citas_listar_fecha.php?fecha=${fecha}`);
        const data = await res.json();
        todasLasCitasDelDia = data.citas || [];
        
        if (horaFiltroActual === "auto") {
            if (esFechaHoy(fecha)) {
                const horaActual = String(new Date().getHours()).padStart(2, '0');
                const hayCitas = todasLasCitasDelDia.some(c => c.hora_inicio.startsWith(horaActual + ":"));
                horaFiltroActual = hayCitas ? horaActual : "todas";
            } else {
                horaFiltroActual = "todas";
            }
        }
        
        generarBotonesFiltroHora(esFechaPasada(fecha));
        aplicarFiltroYRenderizar(esFechaPasada(fecha));
        
    } catch (e) { 
        console.error(e); 
        document.getElementById("tablaCitas").innerHTML = '<tr><td colspan="9" style="text-align:center; color:red;">Error cargando citas. Revise consola.</td></tr>';
    }
}

function generarBotonesFiltroHora(fechaEsPasada) {
    const contenedor = document.getElementById("contenedorFiltroHoras");
    if (!contenedor) return; 
    contenedor.innerHTML = "";

    if (todasLasCitasDelDia.length === 0) return;

    const horasUnicas = [...new Set(todasLasCitasDelDia.map(c => c.hora_inicio.substring(0,2)))].sort();

    contenedor.appendChild(crearBotonFiltro("Todas", "todas", fechaEsPasada));

    horasUnicas.forEach(hora => {
        contenedor.appendChild(crearBotonFiltro(`${hora}:00`, hora, fechaEsPasada));
    });
}

function crearBotonFiltro(texto, valorFiltro, fechaEsPasada) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = texto;
    btn.className = valorFiltro === horaFiltroActual ? "btn-filtro-hora activo" : "btn-filtro-hora";

    btn.onclick = () => {
        horaFiltroActual = valorFiltro; 
        
        document.querySelectorAll(".btn-filtro-hora").forEach(b => b.classList.remove("activo"));
        btn.classList.add("activo");

        paginaActual = 1; 
        aplicarFiltroYRenderizar(fechaEsPasada);
    };
    return btn;
}

function aplicarFiltroYRenderizar(fechaEsPasada) {
    if (horaFiltroActual === "todas" || horaFiltroActual === "auto") {
        citasFiltradas = [...todasLasCitasDelDia];
    } else {
        citasFiltradas = todasLasCitasDelDia.filter(cita => cita.hora_inicio.startsWith(horaFiltroActual + ":"));
    }
    renderizarTablaPaginada(fechaEsPasada);
}

function renderizarTablaPaginada(fechaEsPasada) {
    const tabla = document.getElementById("tablaCitas");
    tabla.innerHTML = "";
    
    const inicio = (paginaActual - 1) * citasPorPagina;
    const fin = inicio + citasPorPagina;
    const citasPagina = citasFiltradas.slice(inicio, fin);

    if (citasPagina.length === 0) {
        tabla.innerHTML = '<tr><td colspan="9" style="text-align:center;">No hay citas agendadas.</td></tr>';
        document.getElementById("paginacionCitas").innerHTML = ""; 
        return;
    }

    citasPagina.forEach(cita => {
        const fila = document.createElement("tr");
        const colorSemaforo = obtenerClaseSemaforo(cita);

        if (cita.estado === "Cancelado") {
            fila.classList.add("fila-cancelada");
        } else if (colorSemaforo === "amarillo") {
            fila.classList.add("fila-alerta-amarilla"); 
        }
        
        let nom = cita.nombres === "undefined" ? "" : (cita.nombres || "");
        let ape = cita.apellidos === "undefined" ? "" : (cita.apellidos || "");
        let nombreC = `${nom} ${ape}`.trim() || "Sin Nombre";
        let tel = cita.telefono === "undefined" ? "N/A" : (cita.telefono || "N/A");

        fila.innerHTML = `
            <td>${cita.fecha}<br><b>${cita.hora_inicio.substring(0,5)}</b></td>
            <td>${escaparHTML(nombreC)}</td>
            <td>${escaparHTML(cita.area)}</td>
            <td class="estudio-clickable" title="Clic para gestionar cita" style="cursor: pointer; color: #1565C0; font-weight: bold; text-decoration: underline;">${escaparHTML(cita.estudio)}</td>
            <td>${escaparHTML(tel)}</td>
            <td><span class="${cita.estado === 'Cancelado' ? 'estado-cancelado' : 'estado-agendado'}">${cita.estado}</span></td>
            <td><span class="semaforo ${colorSemaforo}"></span></td>
            <td>${crearBotonWhatsApp(cita)}</td>
            <td class="acciones-celda"></td> 
        `;

        const tdEstudio = fila.querySelector(".estudio-clickable");
        tdEstudio.onclick = () => abrirDetalleCita(cita);
        
        const td = fila.querySelector(".acciones-celda");
        if (cita.estado !== "Cancelado" && !fechaEsPasada) {
            const bMod = document.createElement("button");
            bMod.type = "button";
            bMod.className = "btn-tabla btn-tabla-warning";
            bMod.textContent = "Modificar";
            bMod.onclick = () => prepararModificacion(cita);
            td.appendChild(bMod);

            const bCan = document.createElement("button");
            bCan.type = "button";
            bCan.className = "btn-tabla btn-tabla-danger";
            bCan.textContent = "Cancelar";
            bCan.onclick = () => cancelarCita(cita.id);
            td.appendChild(bCan);
        } else { 
            td.textContent = "-"; 
        }
        
        tabla.appendChild(fila); 
    });
    renderizarControlesPaginacion(fechaEsPasada);
}

function renderizarControlesPaginacion(fechaEsPasada) {
    const contenedor = document.getElementById("paginacionCitas");
    contenedor.innerHTML = ""; 
    
    const total = Math.ceil(citasFiltradas.length / citasPorPagina);
    if (total <= 1) return; 

    const bAnt = document.createElement("button");
    bAnt.type = "button";
    bAnt.innerHTML = "&laquo; Anterior";
    bAnt.className = "btn-paginacion";
    bAnt.disabled = paginaActual === 1; 
    bAnt.onclick = () => { 
        paginaActual--; 
        renderizarTablaPaginada(fechaEsPasada); 
    };
    contenedor.appendChild(bAnt);

    const spanInfo = document.createElement("span");
    spanInfo.className = "indicador-paginacion";
    spanInfo.textContent = ` Página ${paginaActual} de ${total} `;
    contenedor.appendChild(spanInfo);

    const bSig = document.createElement("button");
    bSig.type = "button";
    bSig.innerHTML = "Siguiente &raquo;";
    bSig.className = "btn-paginacion";
    bSig.disabled = paginaActual === total; 
    bSig.onclick = () => { 
        paginaActual++; 
        renderizarTablaPaginada(fechaEsPasada); 
    };
    contenedor.appendChild(bSig);
}

function prepararModificacion(cita) {
    document.getElementById("citaReprogramarId").value = cita.id;
    
    const nombresSafely = cita.nombres === "undefined" ? "" : (cita.nombres || "");
    const apellidosSafely = cita.apellidos === "undefined" ? "" : (cita.apellidos || "");
    const nombreCompleto = `${nombresSafely} ${apellidosSafely}`.trim();
    const telSafely = cita.telefono === "undefined" ? "" : (cita.telefono || "");

    pacienteSeleccionado = { 
        identificacion: cita.paciente_id || cita.identificacion, 
        nombres: nombresSafely, 
        apellidos: apellidosSafely, 
        telefono: telSafely,
        esNuevo: false 
    };
    
    document.getElementById("identificacionPaciente").value = pacienteSeleccionado.identificacion;
    
    const txtNombre = document.getElementById("nombrePaciente");
    const txtTelefono = document.getElementById("telefonoPaciente");
    
    txtNombre.value = nombreCompleto;
    txtTelefono.value = pacienteSeleccionado.telefono;
    
    txtNombre.removeAttribute("disabled");
    txtTelefono.removeAttribute("disabled");
    txtNombre.disabled = false;
    txtTelefono.disabled = false;
    txtNombre.style.backgroundColor = "#ffffff";
    txtTelefono.style.backgroundColor = "#ffffff";

    const fp = document.getElementById("fechaCita")._flatpickr;
    if (fp) {
        fp.setDate(cita.fecha, false); 
    } else {
        document.getElementById("fechaCita").value = cita.fecha;
    }

    let idDelEstudio = cita.estudio_id;
    if (!idDelEstudio || idDelEstudio === "undefined") {
        const estEncontrado = estudiosDisponibles.find(e => normalizarTexto(e.nombre) === normalizarTexto(cita.estudio));
        if (estEncontrado) {
            idDelEstudio = estEncontrado.id;
        } else {
            idDelEstudio = ""; 
        }
    }

    document.getElementById("buscadorEstudio").value = cita.estudio || "";
    document.getElementById("estudio").value = idDelEstudio;
    estudioSeleccionado = { id: idDelEstudio, nombre: cita.estudio };

    document.getElementById("observacionesNuevaCita").value = cita.observaciones === "undefined" ? "" : (cita.observaciones || "");
    document.getElementById("btnCancelarReprogramacion").style.display = "block";

    carritoEstudiosExtra = [];
    renderizarCarritoExtra();

    const msj = document.getElementById("mensajePacienteCita");
    msj.innerHTML = `⚠️ <b>MODIFICANDO CITA:</b> Corrija errores o cambie la hora.`;
    msj.style.color = "#BA1C21";
    msj.style.backgroundColor = "#ffebee";
    msj.style.padding = "10px";
    msj.style.borderRadius = "6px";
    msj.style.border = "1px solid #ffcdd2";
    
    limpiarHoraSeleccionada();
    horasSeleccionadas = [cita.hora_inicio];
    
    cargarHorariosDisponibles();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function guardarOCambiarCita() {
    if (!pacienteSeleccionado) {
        alert("⚠️ Error: No ha seleccionado ningún paciente."); return;
    }
    
    const idEstudioFinal = document.getElementById("estudio").value || (estudioSeleccionado ? estudioSeleccionado.id : null);
    if (!idEstudioFinal || idEstudioFinal === "undefined") {
        alert("⚠️ Error: El sistema perdió el código del estudio. Por favor, borre el nombre del estudio y vuelva a seleccionarlo de la lista.");
        document.getElementById("modalHorarios").classList.remove("activo");
        document.getElementById("buscadorEstudio").focus();
        return;
    }

    if (horasSeleccionadas.length === 0) {
        alert("⚠️ Error: Debe seleccionar al menos un horario."); return;
    }

    const nombresEditados = document.getElementById("nombrePaciente").value || "";
    const telefonoEditado = document.getElementById("telefonoPaciente").value || "";
    const obs = document.getElementById("observacionesNuevaCita").value || "";

    if (nombresEditados.trim() === "") {
        alert("⚠️ Error: El paciente debe tener un nombre identificador.");
        document.getElementById("nombrePaciente").focus();
        return;
    }

    const btn = document.getElementById("btnRegistrarCita");
    const id = document.getElementById("citaReprogramarId").value;
    
    btn.textContent = "GUARDANDO...";
    btn.disabled = true;

    try {
        const datosCita = {
            paciente_id: pacienteSeleccionado.identificacion,
            es_nuevo: pacienteSeleccionado.esNuevo || false,
            nombres_nuevos: nombresEditados,
            telefono_nuevo: telefonoEditado,
            fecha: document.getElementById("fechaCita").value, 
            observaciones: obs
        };

        if (id) {
            // Modificar cita principal
            datosCita.id = id;
            datosCita.estudio_id = parseInt(idEstudioFinal);
            datosCita.hora_inicio = horasSeleccionadas[0];
            const res = await fetch("../api/citas_modificar.php", {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datosCita)
            });
            const res_json = await res.json();
            if (!res_json.success) {
                alert("❌ Error: " + res_json.mensaje);
            } else {
                // Crear citas adicionales del carrito (misma hora, mismos datos del paciente)
                let erroresExtra = 0;
                for (const est of carritoEstudiosExtra) {
                    const datosExtra = { ...datosCita };
                    delete datosExtra.id;
                    datosExtra.estudio_id = parseInt(est.id);
                    datosExtra.es_nuevo = false;
                    const resExtra = await fetch("../api/citas_crear.php", {
                        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datosExtra)
                    });
                    const jsonExtra = await resExtra.json();
                    if (!jsonExtra.success) erroresExtra++;
                }
                if (erroresExtra === 0) {
                    alert("✅ ¡Cita Modificada Exitosamente!");
                } else {
                    alert(`✅ Cita modificada, pero ${erroresExtra} estudio(s) extra no pudieron agendarse.`);
                }
                cancelarModoReprogramacion(); cargarCitasDelDia(true);
            }
        } else {
            // 🔴 BUCLE MÚLTIPLE (Estudio Principal + Carrito)
            const todosLosEstudios = [{ id: idEstudioFinal }, ...carritoEstudiosExtra];
            let errores = 0;
            let agendados = 0;
            
            for (const h of horasSeleccionadas) {
                for (const est of todosLosEstudios) {
                    datosCita.hora_inicio = h; 
                    datosCita.estudio_id = parseInt(est.id); // Forzamos el ID de cada uno

                    const res = await fetch("../api/citas_crear.php", { 
                        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datosCita) 
                    });
                    const resultado = await res.json();
                    if (!resultado.success) errores++;
                    else agendados++;
                }
            }
            
            if (errores === 0) {
                alert(`✅ ¡Se agendaron ${agendados} estudio(s) exitosamente!`);
                limpiarFormularioRapido(); cargarCitasDelDia(true);
            } else {
                alert(`❌ Hubo problemas al agendar ${errores} estudio(s).`);
                cargarHorariosDisponibles();
            }
        }
    } catch (e) {
        alert("🚨 Error crítico al guardar."); console.error(e);
    } finally {
        btn.textContent = "GUARDAR Y AGENDAR"; btn.disabled = false;
    }
}

function cancelarModoReprogramacion() {
    document.getElementById("citaReprogramarId").value = "";
    document.getElementById("btnCancelarReprogramacion").style.display = "none";
    document.getElementById("btnAbrirModalHorarios").style.backgroundColor = "#4A4A4A";
    
    const msj = document.getElementById("mensajePacienteCita");
    msj.textContent = "Escriba y presione Enter...";
    msj.style.color = "";
    msj.style.backgroundColor = "transparent";
    msj.style.padding = "0";
    msj.style.border = "none";

    limpiarFormularioRapido();
}

function limpiarHoraSeleccionada() { 
    horasSeleccionadas = []; 
    document.querySelectorAll(".btn-horario").forEach(b => b.classList.remove("seleccionado")); 
    document.getElementById("btnRegistrarCita").disabled = true; 
}

function limpiarFormularioRapido() {
    document.getElementById("formAgendamientoRapido").reset();
    bloquearCajasPaciente(); 
    estudioSeleccionado = null;
    document.getElementById("estudio").value = ""; 
    
    // 🔴 LIMPIAMOS EL CARRITO
    carritoEstudiosExtra = [];
    renderizarCarritoExtra();

    limpiarHoraSeleccionada();
    document.getElementById("modalHorarios").classList.remove("activo");
    document.getElementById("btnAbrirModalHorarios").style.backgroundColor = "#4A4A4A";
    document.getElementById("observacionesNuevaCita").value = "";
    
    const fp = document.getElementById("fechaCita")._flatpickr;
    if(fp) fp.setDate(new Date()); 
}

async function cancelarCita(id) { 
    if (confirm("¿Está seguro de cancelar este turno?")) { 
        await fetch("../api/citas_cancelar.php", { 
            method: "POST", 
            headers: { "Content-Type": "application/json" }, 
            body: JSON.stringify({ id: id }) 
        }); 
        cargarCitasDelDia(true); 
    } 
}

function obtenerClaseSemaforo(cita) { 
    if (cita.estado === "Cancelado") return "rojo"; 
    const dif = (new Date(`${cita.fecha}T${cita.hora_inicio}`) - new Date()) / 60000; 
    return dif < 0 ? "rojo" : (dif <= 30 ? "amarillo" : "verde"); 
}

function crearBotonWhatsApp(cita) { 
    if (!cita.telefono) return "-";
    let tel = String(cita.telefono).replace(/\D/g, "");
    if (tel.startsWith("0") && tel.length === 10) tel = "593" + tel.substring(1); 
    
    const msj = window.encodeURIComponent(`Hola ${cita.nombres}, le recordamos su cita para el ${cita.fecha} a las ${cita.hora_inicio.substring(0,5)}.`);
    return `<a class="btn-whatsapp" href="https://wa.me/${tel}?text=${msj}" target="_blank">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="white" style="vertical-align:middle;margin-right:4px;"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>Enviar
    </a>`;
}

function normalizarTexto(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
function escaparHTML(t) { return String(t ?? "").replaceAll("<", "&lt;").replaceAll(">", "&gt;"); }

/* ============================================================
   9. NUEVAS FUNCIONES: DETALLES Y OBSERVACIONES (MODAL)
   ============================================================ */
function abrirDetalleCita(cita) {
    document.getElementById("detCitaId").value = cita.id;
    
    let n = cita.nombres === "undefined" ? "" : (cita.nombres || "");
    let a = cita.apellidos === "undefined" ? "" : (cita.apellidos || "");
    let h = cita.hora_inicio === "undefined" ? "00:00" : (cita.hora_inicio || "");
    
    // 🔴 LA MAGIA AQUÍ: Buscamos TODOS los estudios que tenga este paciente a esta misma hora
    const citasMismaHora = todasLasCitasDelDia.filter(c => 
        c.paciente_id === cita.paciente_id && 
        c.hora_inicio === cita.hora_inicio &&
        c.estado !== "Cancelado"
    );
    
    // Unimos los nombres con un " + " (Ej: Ecografía + Rayos X)
    const todosLosEstudios = citasMismaHora.map(c => c.estudio).join("  +  ");

    document.getElementById("detPaciente").textContent = `${n} ${a}`.trim() || "Sin Nombre";
    document.getElementById("detFechaHora").textContent = `${cita.fecha} a las ${h.substring(0,5)}`;
    
    // 🔴 Mostramos la cadena unida
    document.getElementById("detEstudio").textContent = todosLosEstudios !== "undefined" ? todosLosEstudios : "N/A";
    
    document.getElementById("detTelefono").textContent = cita.telefono !== "undefined" ? (cita.telefono || "N/A") : "N/A";
    document.getElementById("detEstado").textContent = cita.estado !== "undefined" ? cita.estado : "N/A";
    document.getElementById("detObservaciones").value = cita.observaciones !== "undefined" ? (cita.observaciones || "") : "";

    document.getElementById("detObjetoCitaCompleto").value = JSON.stringify(cita);
    document.getElementById("modalDetalleCita").classList.add("activo");
}

function configurarEventosModalDetalles() {
    const btnCerrar = document.getElementById("btnCerrarDetalle");
    if(btnCerrar) {
        btnCerrar.addEventListener("click", () => {
            document.getElementById("modalDetalleCita").classList.remove("activo");
        });
    }

    const btnEditar = document.getElementById("btnEditarDesdeModal");
    if(btnEditar) {
        btnEditar.addEventListener("click", () => {
            const citaJSON = document.getElementById("detObjetoCitaCompleto").value;
            if(citaJSON) {
                const cita = JSON.parse(citaJSON);
                
                if(cita.estado === "Cancelado") {
                    alert("No se puede editar una cita cancelada.");
                    return;
                }
                if(esFechaPasada(document.getElementById("fechaCita").value)) {
                    alert("No puede editar citas de días pasados.");
                    return;
                }

                document.getElementById("modalDetalleCita").classList.remove("activo");
                prepararModificacion(cita);
            }
        });
    }

    const btnCancelarCita = document.getElementById("btnCancelarDesdeModal");
    if(btnCancelarCita) {
        btnCancelarCita.addEventListener("click", () => {
            const citaJSON = document.getElementById("detObjetoCitaCompleto").value;
            if(citaJSON) {
                const cita = JSON.parse(citaJSON);
                
                if(cita.estado === "Cancelado") {
                    alert("Esta cita ya se encuentra cancelada.");
                    return;
                }
                if(esFechaPasada(document.getElementById("fechaCita").value)) {
                    alert("No puede cancelar citas de días pasados.");
                    return;
                }

                document.getElementById("modalDetalleCita").classList.remove("activo");
                cancelarCita(cita.id);
            }
        });
    }

    const btnGuardarObs = document.getElementById("btnGuardarObservacion");
    if(btnGuardarObs) {
        btnGuardarObs.addEventListener("click", async () => {
            const idCita = document.getElementById("detCitaId").value;
            const nuevasObs = document.getElementById("detObservaciones").value;
            
            btnGuardarObs.textContent = "GUARDANDO...";
            btnGuardarObs.disabled = true;

            try {
                const res = await fetch("../api/citas_observaciones.php", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: idCita, observaciones: nuevasObs })
                });
                const text = await res.text();
                let data;
                try {
                    data = JSON.parse(text);
                } catch (parseErr) {
                    console.error("Respuesta no válida del servidor:", text);
                    alert("❌ Error al guardar las observaciones.");
                    return;
                }

                if(data.success) {
                    alert("✅ Observaciones guardadas correctamente.");
                    document.getElementById("modalDetalleCita").classList.remove("activo");
                    cargarCitasDelDia(false);
                } else {
                    alert("❌ Error: " + data.mensaje);
                }

            } catch (e) {
                console.error(e);
                alert("❌ Error al guardar las observaciones.");
            } finally {
                btnGuardarObs.textContent = "GUARDAR NOTA";
                btnGuardarObs.disabled = false;
            }
        });
    }
}