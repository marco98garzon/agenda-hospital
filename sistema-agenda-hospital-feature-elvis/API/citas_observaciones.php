<?php
// Configurar cabeceras para aceptar y devolver JSON con tildes y caracteres especiales
header('Content-Type: application/json; charset=utf-8');

// Incluir tu archivo de conexión a la base de datos
require_once 'conexion.php';

try {
    // 1. Recibir los datos enviados por el JavaScript (fetch)
    $input = json_decode(file_get_contents("php://input"), true);

    // 2. Validar que al menos venga el ID de la cita
    if (!isset($input['id'])) {
        echo json_encode(["success" => false, "mensaje" => "Error: No se recibió el ID de la cita."]);
        exit;
    }

    // 3. Limpiar los datos para seguridad
    $idCita = intval($input['id']);
    // Si no mandan nada, se guarda vacío
    $observaciones = isset($input['observaciones']) ? trim($input['observaciones']) : '';

    // 4. Preparar la consulta SQL de actualización
    // OJO: Asegúrate de que en tu tabla 'citas' exista una columna llamada 'observaciones'
    $query = "UPDATE citas SET observaciones = ? WHERE id = ?";
    $stmt = $conn->prepare($query);
    
    // 's' para string (observaciones), 'i' para integer (id)
    $stmt->bind_param("si", $observaciones, $idCita);

    // 5. Ejecutar y responder
    if ($stmt->execute()) {
        echo json_encode(["success" => true, "mensaje" => "Observaciones guardadas correctamente."]);
    } else {
        echo json_encode(["success" => false, "mensaje" => "Error al actualizar la base de datos: " . $stmt->error]);
    }

    // Cerrar conexiones
    $stmt->close();
    $conn->close();

} catch (Exception $e) {
    // En caso de que el servidor o la base de datos fallen
    echo json_encode(["success" => false, "mensaje" => "Error crítico del servidor: " . $e->getMessage()]);
}
?>