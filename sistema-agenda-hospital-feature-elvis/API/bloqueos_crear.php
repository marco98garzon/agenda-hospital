<?php
ob_start();
error_reporting(0);
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once 'conexion.php';
ob_clean();

try {
    $tipo        = $_POST['tipo']       ?? '';
    $equipo      = $_POST['equipo']     ?? '';
    $fecha       = $_POST['fecha']      ?? '';
    $hora_inicio = $_POST['hora_inicio'] ?? '';
    $hora_fin    = $_POST['hora_fin']   ?? '';
    $motivo      = $_POST['motivo']     ?? '';
    $creado_por  = $_SESSION['usuario_id'] ?? 1;

    $areas_a_registrar = [];
    if ($tipo === 'Arco en C en quirófano' && isset($_POST['areas'])) {
        $areas_a_registrar = $_POST['areas'];
    } else {
        $areas_a_registrar[] = $_POST['area'] ?? 'General';
    }

    $conexion->beginTransaction();

    $stmt = $conexion->prepare("INSERT INTO bloqueos (area, equipo, fecha, hora_inicio, hora_fin, tipo, motivo, creado_por, creado_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())");

    foreach ($areas_a_registrar as $area_afectada) {
        $stmt->bindParam(1, $area_afectada, PDO::PARAM_STR);
        $stmt->bindParam(2, $equipo,        PDO::PARAM_STR);
        $stmt->bindParam(3, $fecha,         PDO::PARAM_STR);
        $stmt->bindParam(4, $hora_inicio,   PDO::PARAM_STR);
        $stmt->bindParam(5, $hora_fin,      PDO::PARAM_STR);
        $stmt->bindParam(6, $tipo,          PDO::PARAM_STR);
        $stmt->bindParam(7, $motivo,        PDO::PARAM_STR);
        $stmt->bindParam(8, $creado_por,    PDO::PARAM_INT);
        $stmt->execute();
    }

    $conexion->commit();
    echo json_encode(['status' => 'success', 'message' => 'Bloqueo(s) creado(s)']);

} catch (Exception $e) {
    if ($conexion->inTransaction()) $conexion->rollBack();
    echo json_encode(['status' => 'error', 'message' => 'Error interno al procesar la solicitud']);
}
?>
