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

$rol = $_SESSION["rol"] ?? "";

if (!in_array($rol, ["Admin", "Recepcion"])) {
    echo json_encode([
        "success" => false,
        "mensaje" => "No tiene permisos para cancelar citas"
    ]);
    exit;
}

require_once "conexion.php";

$datos = json_decode(file_get_contents("php://input"), true);
$id = intval($datos["id"] ?? 0);

if ($id <= 0) {
    echo json_encode([
        "success" => false,
        "mensaje" => "Cita no válida"
    ]);
    exit;
}

try {
    $sql = "UPDATE citas
            SET estado = 'Cancelado',
                estado_semaforo = 'rojo',
                actualizado_en = NOW()
            WHERE id = :id";

    $stmt = $conexion->prepare($sql);
    $stmt->bindParam(":id", $id, PDO::PARAM_INT);
    $stmt->execute();

    echo json_encode([
        "success" => true,
        "mensaje" => "Cita cancelada correctamente. El horario vuelve a estar disponible."
    ]);

} catch (PDOException $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "mensaje" => "Error al cancelar la cita"
    ]);
}
?>