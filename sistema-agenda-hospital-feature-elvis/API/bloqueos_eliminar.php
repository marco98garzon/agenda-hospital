<?php
ob_start();
error_reporting(0);
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once 'conexion.php';
ob_clean();

try {
    $id = $_POST['id'] ?? null;

    if ($id) {
        $stmt = $conexion->prepare("DELETE FROM bloqueos WHERE id = ?");
        $stmt->bindParam(1, $id, PDO::PARAM_INT);

        if ($stmt->execute()) {
            echo json_encode(['status' => 'success', 'message' => 'Bloqueo eliminado']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'Error al eliminar']);
        }
    } else {
        echo json_encode(['status' => 'error', 'message' => 'ID no proporcionado']);
    }

} catch (Exception $e) {
    echo json_encode(['status' => 'error', 'message' => 'Error interno al procesar la solicitud']);
}
?>
