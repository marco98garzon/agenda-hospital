document.addEventListener("DOMContentLoaded", function () {
    const formLogin = document.getElementById("formLogin");
    const mensajeLogin = document.getElementById("mensajeLogin");

    formLogin.addEventListener("submit", async function (e) {
        e.preventDefault();

        const usuario = document.getElementById("usuario").value.trim();
        const password = document.getElementById("password").value.trim();

        mensajeLogin.textContent = "Validando datos...";
        mensajeLogin.className = "mensaje";

        try {
            const respuesta = await fetch("api/login.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    usuario: usuario,
                    password: password
                })
            });

            const resultado = await respuesta.json();

            if (resultado.success) {
                mensajeLogin.textContent = "Ingreso correcto. Redirigiendo...";
                mensajeLogin.className = "mensaje correcto";

                setTimeout(function () {
                    window.location.href = "pages/dashboard.html";
                }, 1000);

            } else {
                mensajeLogin.textContent = resultado.mensaje;
                mensajeLogin.className = "mensaje error";
            }

        } catch (error) {
            mensajeLogin.textContent = "Error de conexión con el servidor";
            mensajeLogin.className = "mensaje error";
            console.error("Error:", error);
        }
    });
});