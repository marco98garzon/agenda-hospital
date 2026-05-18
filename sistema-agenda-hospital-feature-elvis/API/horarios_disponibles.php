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
        "mensaje" => "No tiene permisos para consultar horarios"
    ]);
    exit;
}

require_once "conexion.php";

$fecha = trim($_GET["fecha"] ?? "");
$estudio_id = intval($_GET["estudio_id"] ?? 0);
$cita_id_excluir = intval($_GET["cita_id_excluir"] ?? 0);

if ($fecha === "" || $estudio_id <= 0) {
    echo json_encode([
        "success" => false,
        "mensaje" => "Debe seleccionar fecha y estudio"
    ]);
    exit;
}

function convertirHoraAMinutos($hora) {
    $partes = explode(":", substr($hora, 0, 5));
    return intval($partes[0]) * 60 + intval($partes[1]);
}

function convertirMinutosAHora($minutos) {
    $horas = floor($minutos / 60);
    $mins = $minutos % 60;

    return str_pad($horas, 2, "0", STR_PAD_LEFT) . ":" . str_pad($mins, 2, "0", STR_PAD_LEFT);
}

try {
    $sqlEstudio = "SELECT id, nombre, area, duracion_base_min
                   FROM estudios
                   WHERE id = :id AND activo = 1
                   LIMIT 1";

    $stmtEstudio = $conexion->prepare($sqlEstudio);
    $stmtEstudio->bindParam(":id", $estudio_id, PDO::PARAM_INT);
    $stmtEstudio->execute();

    $estudio = $stmtEstudio->fetch(PDO::FETCH_ASSOC);

    if (!$estudio) {
        echo json_encode([
            "success" => false,
            "mensaje" => "El estudio seleccionado no existe o está inactivo"
        ]);
        exit;
    }

    $area = $estudio["area"];
    $duracion = intval($estudio["duracion_base_min"]);

    if ($duracion <= 0) {
        echo json_encode([
            "success" => false,
            "mensaje" => "El estudio no tiene una duración válida"
        ]);
        exit;
    }

    $inicioJornada = convertirHoraAMinutos("07:30");
    $finJornada = convertirHoraAMinutos("19:30");

    $sqlCitas = "SELECT 
                    c.id,
                    c.hora_inicio,
                    c.hora_fin,
                    c.estado,
                    p.nombres,
                    p.apellidos,
                    p.telefono,
                    e.nombre AS estudio
                 FROM citas c
                 INNER JOIN pacientes p ON c.paciente_id = p.identificacion
                 INNER JOIN estudios e ON c.estudio_id = e.id
                 WHERE c.fecha = :fecha
                 AND e.area = :area
                 AND c.estado <> 'Cancelado'";

    if ($cita_id_excluir > 0) {
        $sqlCitas .= " AND c.id <> :cita_id_excluir";
    }

    $sqlCitas .= " ORDER BY c.hora_inicio ASC";

    $stmtCitas = $conexion->prepare($sqlCitas);
    $stmtCitas->bindParam(":fecha", $fecha);
    $stmtCitas->bindParam(":area", $area);

    if ($cita_id_excluir > 0) {
        $stmtCitas->bindParam(":cita_id_excluir", $cita_id_excluir, PDO::PARAM_INT);
    }

    $stmtCitas->execute();

    $citas = $stmtCitas->fetchAll(PDO::FETCH_ASSOC);

    $horarios = [];

    for ($min = $inicioJornada; $min + $duracion <= $finJornada; $min += $duracion) {
        $horaInicio = convertirMinutosAHora($min);
        $horaFin = convertirMinutosAHora($min + $duracion);

        $ocupado = false;
        $detalleCita = null;

        foreach ($citas as $cita) {
            $citaInicio = convertirHoraAMinutos($cita["hora_inicio"]);
            $citaFin = convertirHoraAMinutos($cita["hora_fin"]);

            $seCruza = ($min < $citaFin) && (($min + $duracion) > $citaInicio);

            if ($seCruza) {
                $ocupado = true;
                $detalleCita = [
                    "id" => $cita["id"],
                    "paciente" => $cita["nombres"] . " " . $cita["apellidos"],
                    "telefono" => $cita["telefono"],
                    "estudio" => $cita["estudio"],
                    "estado" => $cita["estado"]
                ];
                break;
            }
        }

        $horarios[] = [
            "hora_inicio" => $horaInicio,
            "hora_fin" => $horaFin,
            "disponible" => !$ocupado,
            "detalle" => $detalleCita
        ];
    }

    echo json_encode([
        "success" => true,
        "fecha" => $fecha,
        "estudio" => $estudio,
        "horarios" => $horarios
    ]);

} catch (PDOException $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "mensaje" => "Error al consultar horarios disponibles"
    ]);
}
?>