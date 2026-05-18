<?php
session_start();
header('Content-Type: application/json');

require_once 'conexion.php';

try {
    $conn = new mysqli($host, $usuario, $contrasena, $base_datos, $puerto);
    if ($conn->connect_error) {
        throw new Exception("Error de conexión");
    }

    $id = $_POST['id'] ?? null;

    if ($id) {
        // Prepared statement para evitar inyección SQL
        $stmt = $conn->prepare("DELETE FROM bloqueos WHERE id = ?");
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['status' => 'success', 'message' => 'Bloqueo eliminado']);
        } else {
            throw new Exception("Error al eliminar");
        }
        $stmt->close();
    } else {
        echo json_encode(['status' => 'error', 'message' => 'ID no proporcionado']);
    }

    $conn->close();

} catch (Exception $e) {
    echo json_encode(['status' => 'error', 'message' => 'Error interno al procesar la solicitud']);
}
?>