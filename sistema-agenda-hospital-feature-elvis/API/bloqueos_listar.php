<?php
ob_start();
error_reporting(0);
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once 'conexion.php';
ob_clean();

try {
    $stmt = $conexion->query("SELECT id, area, equipo, fecha, hora_inicio, hora_fin, tipo, motivo FROM bloqueos ORDER BY fecha DESC, hora_inicio DESC");
    $bloqueos = $stmt->fetchAll(PDO::FETCH_ASSOC);
    echo json_encode($bloqueos);
} catch (Exception $e) {
    echo json_encode([]);
}
?>
