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
        "mensaje" => "No tiene permisos para reprogramar citas"
    ]);
    exit;
}

require_once "conexion.php";

$datos = json_decode(file_get_contents("php://input"), true);

$id = intval($datos["id"] ?? 0);
$fecha = trim($datos["fecha"] ?? "");
$hora_inicio = trim($datos["hora_inicio"] ?? "");

if ($id <= 0 || $fecha === "" || $hora_inicio === "") {
    echo json_encode([
        "success" => false,
        "mensaje" => "Datos incompletos para reprogramar"
    ]);
    exit;
}

function sumarMinutosAHora($hora, $minutos) {
    $partes = explode(":", substr($hora, 0, 5));
    $total = intval($partes[0]) * 60 + intval($partes[1]) + intval($minutos);

    $hh = floor($total / 60);
    $mm = $total % 60;

    return str_pad($hh, 2, "0", STR_PAD_LEFT) . ":" . str_pad($mm, 2, "0", STR_PAD_LEFT);
}

try {
    $sqlCita = "SELECT 
                    c.id,
                    c.estudio_id,
                    e.area,
                    e.duracion_base_min
                FROM citas c
                INNER JOIN estudios e ON c.estudio_id = e.id
                WHERE c.id = :id
                LIMIT 1";

    $stmtCita = $conexion->prepare($sqlCita);
    $stmtCita->bindParam(":id", $id, PDO::PARAM_INT);
    $stmtCita->execute();

    $cita = $stmtCita->fetch(PDO::FETCH_ASSOC);

    if (!$cita) {
        echo json_encode([
            "success" => false,
            "mensaje" => "La cita no existe"
        ]);
        exit;
    }

    $area = $cita["area"];
    $duracion_min = intval($cita["duracion_base_min"]);
    $hora_fin = sumarMinutosAHora($hora_inicio, $duracion_min);

    $sqlCruce = "SELECT COUNT(*) AS total
                 FROM citas c
                 INNER JOIN estudios e ON c.estudio_id = e.id
                 WHERE c.fecha = :fecha
                 AND e.area = :area
                 AND c.estado <> 'Cancelado'
                 AND c.id <> :id
                 AND c.hora_inicio < :hora_fin
                 AND c.hora_fin > :hora_inicio";

    $stmtCruce = $conexion->prepare($sqlCruce);
    $stmtCruce->bindParam(":fecha", $fecha);
    $stmtCruce->bindParam(":area", $area);
    $stmtCruce->bindParam(":id", $id, PDO::PARAM_INT);
    $stmtCruce->bindParam(":hora_inicio", $hora_inicio);
    $stmtCruce->bindParam(":hora_fin", $hora_fin);
    $stmtCruce->execute();

    $totalCruces = intval(($stmtCruce->fetch(PDO::FETCH_ASSOC)["total"] ?? 0));

    if ($totalCruces > 0) {
        echo json_encode([
            "success" => false,
            "mensaje" => "La nueva hora seleccionada no está disponible"
        ]);
        exit;
    }

    $sqlActualizar = "UPDATE citas
                      SET fecha = :fecha,
                          hora_inicio = :hora_inicio,
                          hora_fin = :hora_fin,
                          estado = 'Agendado',
                          estado_semaforo = 'verde',
                          actualizado_en = NOW()
                      WHERE id = :id";

    $stmtActualizar = $conexion->prepare($sqlActualizar);
    $stmtActualizar->bindParam(":fecha", $fecha);
    $stmtActualizar->bindParam(":hora_inicio", $hora_inicio);
    $stmtActualizar->bindParam(":hora_fin", $hora_fin);
    $stmtActualizar->bindParam(":id", $id, PDO::PARAM_INT);
    $stmtActualizar->execute();

    echo json_encode([
        "success" => true,
        "mensaje" => "Cita reprogramada correctamente"
    ]);

} catch (PDOException $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "mensaje" => "Error al reprogramar la cita"
    ]);
}
?>