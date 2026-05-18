<?php
error_reporting(0);
header('Content-Type: application/json');
require_once 'conexion.php'; 

$datos = json_decode(file_get_contents("php://input"), true);

$paciente_id = $datos['paciente_id'] ?? '';
$estudio_id = $datos['estudio_id'] ?? '';
$fecha = $datos['fecha'] ?? '';
$hora_inicio = $datos['hora_inicio'] ?? '';
$observaciones = $datos['observaciones'] ?? '';
$es_nuevo = $datos['es_nuevo'] ?? false;
$nombres_nuevos = $datos['nombres_nuevos'] ?? '';
$telefono_nuevo = $datos['telefono_nuevo'] ?? '';

if (empty($paciente_id) || empty($estudio_id) || empty($fecha) || empty($hora_inicio)) {
    echo json_encode(['success' => false, 'mensaje' => 'Datos incompletos.']);
    exit;
}

try {
    // 1. Registrar paciente si es nuevo o N/N dinámico
    if ($es_nuevo || (!empty($nombres_nuevos) && strpos($paciente_id, '000') === 0)) {
        $sql_check_pac = "SELECT identificacion FROM pacientes WHERE identificacion = ?";
        $stmt_pac = $conexion->prepare($sql_check_pac);
        $stmt_pac->bind_param("s", $paciente_id);
        $stmt_pac->execute();
        $res_pac = $stmt_pac->get_result();
        
        if ($res_pac->num_rows == 0) {
            $sql_ins = "INSERT INTO pacientes (identificacion, nombres, telefono) VALUES (?, ?, ?)";
            $stmt_ins = $conexion->prepare($sql_ins);
            $stmt_ins->bind_param("sss", $paciente_id, $nombres_nuevos, $telefono_nuevo);
            $stmt_ins->execute();
            $stmt_ins->close();
        }
        $stmt_pac->close();
    }

    // 🔴 EL TRUCO: Comprobar que el horario no esté ocupado POR OTRO PACIENTE
    $sql_check = "SELECT id FROM citas WHERE fecha = ? AND hora_inicio = ? AND estado != 'Cancelado' AND paciente_id != ?";
    $stmt_check = $conexion->prepare($sql_check);
    $stmt_check->bind_param("sss", $fecha, $hora_inicio, $paciente_id); // Fíjate en el != paciente_id
    $stmt_check->execute();
    $resultado_check = $stmt_check->get_result();

    if ($resultado_check->num_rows > 0) {
        echo json_encode(['success' => false, 'mensaje' => 'Ese horario ya está ocupado por otro paciente.']);
        exit;
    }
    $stmt_check->close();

    // 3. Crear la cita
    $sql = "INSERT INTO citas (paciente_id, estudio_id, fecha, hora_inicio, observaciones, estado) VALUES (?, ?, ?, ?, ?, 'Agendado')";
    $stmt = $conexion->prepare($sql);
    $stmt->bind_param("sisss", $paciente_id, $estudio_id, $fecha, $hora_inicio, $observaciones);
    
    if ($stmt->execute()) {
        echo json_encode(['success' => true]);
    } else {
        echo json_encode(['success' => false, 'mensaje' => 'Fallo al guardar: ' . $stmt->error]);
    }
    $stmt->close();
    $conexion->close();

} catch (Exception $e) {
    echo json_encode(['success' => false, 'mensaje' => 'Error: ' . $e->getMessage()]);
}
?>