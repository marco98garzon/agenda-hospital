<?php
session_start();
header('Content-Type: application/json');

// Nota de Cosas de prácticas: Si aún no han integrado el login en su sistema, 
// puedes dejar esta validación comentada para poder hacer tus pruebas locales.
/*
if (!isset($_SESSION['rol']) || ($_SESSION['rol'] !== 'Admin' && $_SESSION['rol'] !== 'Imagenologia')) {
    echo json_encode(['status' => 'error', 'message' => 'No autorizado']);
    exit;
}
*/

require_once 'conexion.php';

try {
    $conn = new mysqli($host, $usuario, $contrasena, $base_datos, $puerto);
    if ($conn->connect_error) {
        throw new Exception("Error de conexión");
    }

    $tipo = $_POST['tipo'] ?? '';
    $equipo = $_POST['equipo'] ?? '';
    $fecha = $_POST['fecha'] ?? '';
    $hora_inicio = $_POST['hora_inicio'] ?? '';
    $hora_fin = $_POST['hora_fin'] ?? '';
    $motivo = $_POST['motivo'] ?? '';
    $creado_por = $_SESSION['usuario_id'] ?? 1; // Asumimos ID 1 temporalmente si no hay sesión

    $areas_a_registrar = [];

    // Lógica especial para "Arco en C"
    if ($tipo === 'Arco en C en quirófano' && isset($_POST['areas'])) {
        $areas_a_registrar = $_POST['areas'];
    } else {
        $areas_a_registrar[] = $_POST['area'] ?? 'General';
    }

    $conn->begin_transaction();

    // Prepared statement por seguridad
    $stmt = $conn->prepare("INSERT INTO bloqueos (area, equipo, fecha, hora_inicio, hora_fin, tipo, motivo, creado_por, creado_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())");

    foreach ($areas_a_registrar as $area_afectada) {
        $stmt->bind_param("sssssssi", $area_afectada, $equipo, $fecha, $hora_inicio, $hora_fin, $tipo, $motivo, $creado_por);
        $stmt->execute();
    }

    $conn->commit();
    echo json_encode(['status' => 'success', 'message' => 'Bloqueo(s) creado(s)']);

    $stmt->close();
    $conn->close();

} catch (Exception $e) {
    if (isset($conn) && $conn->ping()) {
        $conn->rollback();
    }
    // No mostramos errores técnicos por seguridad
    echo json_encode(['status' => 'error', 'message' => 'Error interno al procesar la solicitud']);
}
?>