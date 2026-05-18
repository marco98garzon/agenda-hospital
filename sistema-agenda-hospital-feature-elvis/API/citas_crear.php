<?php
ob_start();
error_reporting(0);
header('Content-Type: application/json; charset=utf-8');
require_once 'conexion.php';
ob_clean();

$datos = json_decode(file_get_contents("php://input"), true);

$paciente_id    = $datos['paciente_id']    ?? '';
$estudio_id     = $datos['estudio_id']     ?? '';
$fecha          = $datos['fecha']          ?? '';
$hora_inicio    = $datos['hora_inicio']    ?? '';
$observaciones  = $datos['observaciones']  ?? '';
$es_nuevo       = $datos['es_nuevo']       ?? false;
$nombres_nuevos = $datos['nombres_nuevos'] ?? '';
$telefono_nuevo = $datos['telefono_nuevo'] ?? '';

if (empty($paciente_id) || empty($estudio_id) || empty($fecha) || empty($hora_inicio)) {
    echo json_encode(['success' => false, 'mensaje' => 'Datos incompletos.']);
    exit;
}

try {
    // 1. Registrar paciente si es nuevo o N/N dinámico
    if ($es_nuevo || (!empty($nombres_nuevos) && strpos($paciente_id, '000') === 0)) {
        $stmt_check = $conexion->prepare("SELECT identificacion FROM pacientes WHERE identificacion = ?");
        $stmt_check->bindParam(1, $paciente_id, PDO::PARAM_STR);
        $stmt_check->execute();

        if ($stmt_check->rowCount() == 0) {
            $stmt_ins = $conexion->prepare("INSERT INTO pacientes (identificacion, nombres, telefono) VALUES (?, ?, ?)");
            $stmt_ins->bindParam(1, $paciente_id,    PDO::PARAM_STR);
            $stmt_ins->bindParam(2, $nombres_nuevos, PDO::PARAM_STR);
            $stmt_ins->bindParam(3, $telefono_nuevo, PDO::PARAM_STR);
            $stmt_ins->execute();
        }
    }

    // 2. Verificar que el horario no esté ocupado por otro paciente
    $stmt_ck = $conexion->prepare("SELECT id FROM citas WHERE fecha = ? AND hora_inicio = ? AND estado != 'Cancelado' AND paciente_id != ?");
    $stmt_ck->bindParam(1, $fecha,       PDO::PARAM_STR);
    $stmt_ck->bindParam(2, $hora_inicio, PDO::PARAM_STR);
    $stmt_ck->bindParam(3, $paciente_id, PDO::PARAM_STR);
    $stmt_ck->execute();

    if ($stmt_ck->rowCount() > 0) {
        echo json_encode(['success' => false, 'mensaje' => 'Ese horario ya está ocupado por otro paciente.']);
        exit;
    }

    // 3. Crear la cita
    $estudio_id_int = intval($estudio_id);
    $stmt = $conexion->prepare("INSERT INTO citas (paciente_id, estudio_id, fecha, hora_inicio, observaciones, estado) VALUES (?, ?, ?, ?, ?, 'Agendado')");
    $stmt->bindParam(1, $paciente_id,    PDO::PARAM_STR);
    $stmt->bindParam(2, $estudio_id_int, PDO::PARAM_INT);
    $stmt->bindParam(3, $fecha,          PDO::PARAM_STR);
    $stmt->bindParam(4, $hora_inicio,    PDO::PARAM_STR);
    $stmt->bindParam(5, $observaciones,  PDO::PARAM_STR);

    if ($stmt->execute()) {
        echo json_encode(['success' => true]);
    } else {
        echo json_encode(['success' => false, 'mensaje' => 'Fallo al guardar la cita.']);
    }

} catch (Exception $e) {
    echo json_encode(['success' => false, 'mensaje' => 'Error: ' . $e->getMessage()]);
}
?>
