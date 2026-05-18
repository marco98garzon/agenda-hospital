document.addEventListener("DOMContentLoaded", function () {
    validarSesion();

    const btnLogout = document.getElementById("btnLogout");

    btnLogout.addEventListener("click", cerrarSesion);
});

async function validarSesion() {
    try {
        const respuesta = await fetch("../api/session.php", {
            method: "GET",
            cache: "no-store"
        });

        const resultado = await respuesta.json();

        if (!resultado.success) {
            window.location.href = "../index.html";
            return;
        }

        const usuario = resultado.usuario;

        document.getElementById("nombreUsuario").textContent = usuario.nombre;
        document.getElementById("rolUsuario").textContent = usuario.rol;

        cargarMenuPorRol(usuario.rol);

    } catch (error) {
        console.error("Error al validar sesión:", error);
        window.location.href = "../index.html";
    }
}

function cargarMenuPorRol(rol) {
    const menuRol = document.getElementById("menuRol");
    menuRol.innerHTML = "";

    let opciones = [];

    if (rol === "Admin") {
        opciones = [
            {
                titulo: "Agendamiento",
                descripcion: "Crear y consultar citas de imagenología.",
                url: "agendamiento.html"
            },
            {
                titulo: "Pacientes",
                descripcion: "Registrar y buscar pacientes.",
                url: "pacientes.html"
            },
            {
                titulo: "Caja",
                descripcion: "Visualizar citas para cobro.",
                url: "caja.html"
            },
            {
                titulo: "Imagenología",
                descripcion: "Gestionar estudios y estados de atención.",
                url: "imagenologia.html"
            },
            {
                titulo: "Bloqueos",
                descripcion: "Registrar bloqueos administrativos.",
                url: "bloqueos.html"
            },
            {
                titulo: "Estudios",
                descripcion: "Administrar el catálogo de estudios.",
                url: "estudios.html"
            },
        ];
    } else if (rol === "Recepcion") {
        opciones = [
            {
                titulo: "Agendamiento",
                descripcion: "Crear citas para pacientes.",
                url: "agendamiento.html"
            },
            {
                titulo: "Pacientes",
                descripcion: "Registrar y buscar pacientes.",
                url: "pacientes.html"
            }
        ];
    } else if (rol === "Caja") {
        opciones = [
            {
                titulo: "Caja",
                descripcion: "Consultar citas para cobro.",
                url: "caja.html"
            }
        ];
    } else if (rol === "Imagenologia") {
        opciones = [
            {
                titulo: "Imagenología",
                descripcion: "Visualizar estudios y actualizar estados.",
                url: "imagenologia.html"
            },
            {
                titulo: "Bloqueos",
                descripcion: "Gestionar bloqueos de áreas o equipos.",
                url: "bloqueos.html"
            }
        ];
    } else {
        opciones = [
            {
                titulo: "Sin opciones disponibles",
                descripcion: "El rol del usuario no tiene menú asignado.",
                url: "#"
            }
        ];
    }

    opciones.forEach(function (opcion) {
        const enlace = document.createElement("a");
        enlace.href = opcion.url;
        enlace.className = "menu-item";

        enlace.innerHTML = `
            <h3>${opcion.titulo}</h3>
            <p>${opcion.descripcion}</p>
        `;

        menuRol.appendChild(enlace);
    });
}

async function cerrarSesion() {
    try {
        const respuesta = await fetch("../api/logout.php", {
            method: "POST"
        });

        const resultado = await respuesta.json();

        if (resultado.success) {
            window.location.href = "../index.html";
        } else {
            alert("No se pudo cerrar la sesión.");
        }

    } catch (error) {
        console.error("Error al cerrar sesión:", error);
        alert("Error de conexión al cerrar sesión.");
    }
}