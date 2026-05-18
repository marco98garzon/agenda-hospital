document.addEventListener('DOMContentLoaded', () => {
    listarBloqueos();

    const selectTipo = document.getElementById('tipo');
    const divAreasMultiples = document.getElementById('divAreasMultiples');
    const divAreaSola = document.getElementById('divAreaSola');
    const inputArea = document.getElementById('area');

    selectTipo.addEventListener('change', (e) => {
        if (e.target.value === 'Arco en C en quirófano') {
            divAreasMultiples.style.display = 'block';
            divAreaSola.style.display = 'none';
            inputArea.removeAttribute('required');
        } else {
            divAreasMultiples.style.display = 'none';
            divAreaSola.style.display = 'block';
            inputArea.setAttribute('required', 'true');
        }
    });

    document.getElementById('formBloqueos').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        
        try {
            const response = await fetch('../api/bloqueos_crear.php', {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            
            if (data.status === 'success') {
                alert('Bloqueo registrado correctamente');
                e.target.reset();
                divAreasMultiples.style.display = 'none';
                divAreaSola.style.display = 'block';
                listarBloqueos();
            } else {
                alert('Error: ' + data.message);
            }
        } catch (error) {
            console.error('Error de red al crear bloqueo');
        }
    });
});

async function listarBloqueos() {
    try {
        const response = await fetch('../api/bloqueos_listar.php');
        const data = await response.json();
        
        const tbody = document.querySelector('#tablaBloqueos tbody');
        tbody.innerHTML = '';
        
        data.forEach(bloqueo => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${bloqueo.fecha}</td>
                <td>${bloqueo.hora_inicio} - ${bloqueo.hora_fin}</td>
                <td>${bloqueo.area}</td>
                <td>${bloqueo.equipo}</td>
                <td>${bloqueo.tipo}</td>
                <td>${bloqueo.motivo}</td>
                <td><button onclick="eliminarBloqueo(${bloqueo.id})">Eliminar</button></td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Error al obtener la lista de bloqueos');
    }
}

async function eliminarBloqueo(id) {
    if (confirm('¿Está seguro de eliminar este bloqueo? (Acción definitiva)')) {
        try {
            const formData = new FormData();
            formData.append('id', id);

            const response = await fetch('../api/bloqueos_eliminar.php', {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            
            if (data.status === 'success') {
                listarBloqueos();
            } else {
                alert('Error: ' + data.message);
            }
        } catch (error) {
            console.error('Error al eliminar bloqueo');
        }
    }
}