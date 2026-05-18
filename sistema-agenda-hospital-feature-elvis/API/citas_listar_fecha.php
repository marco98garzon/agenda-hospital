<?php
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

session_start();

if (!isset($_SESSION["usuario_id"])) {
    echo json_encode([
        "success" => false,
        "mensaje" => "Sesión no activa"
    ]);
    exit;
}

require_once "conexion.php";

$fecha = trim($_GET["fecha"] ?? "");

if ($fecha === "") {
    $fecha = date("Y-m-d");
}

try {
    // 🔴 CAMBIO REALIZADO AQUÍ: Se añadió c.observaciones a la lista del SELECT
    $sql = "SELECT 
                c.id,
                c.paciente_id,
                c.estudio_id,
                c.fecha,
                c.hora_inicio,
                c.hora_fin,
                c.estado,
                c.estado_semaforo,
                c.recordatorio_enviado,
                c.observaciones, 
                p.identificacion,
                p.nombres,
                p.apellidos,
                p.telefono,
                e.nombre AS estudio,
                e.area,
                e.duracion_base_min
            FROM citas c
            INNER JOIN pacientes p ON c.paciente_id = p.identificacion
            INNER JOIN estudios e ON c.estudio_id = e.id
            WHERE c.fecha = :fecha
            ORDER BY c.hora_inicio ASC";

    $stmt = $conexion->prepare($sql);
    $stmt->bindParam(":fecha", $fecha);
    $stmt->execute();

    $citas = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        "success" => true,
        "fecha" => $fecha,
        "citas" => $citas
    ]);

} catch (PDOException $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "mensaje" => "Error al listar las citas"
    ]);
}
?>