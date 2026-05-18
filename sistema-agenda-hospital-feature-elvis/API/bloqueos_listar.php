<?php
session_start();
header('Content-Type: application/json');

require_once 'conexion.php';

try {
    $conn = new mysqli($host, $usuario, $contrasena, $base_datos, $puerto);
    if ($conn->connect_error) {
        throw new Exception("Error de conexión");
    }

    $sql = "SELECT id, area, equipo, fecha, hora_inicio, hora_fin, tipo, motivo FROM bloqueos ORDER BY fecha DESC, hora_inicio DESC";
    $result = $conn->query($sql);

    $bloqueos = [];
    if ($result->num_rows > 0) {
        while($row = $result->fetch_assoc()) {
            $bloqueos[] = $row;
        }
    }

    echo json_encode($bloqueos);
    $conn->close();

} catch (Exception $e) {
    echo json_encode([]);
}
?>