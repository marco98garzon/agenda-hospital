<?php
ob_start();
error_reporting(0);

header('Content-Type: application/json; charset=utf-8');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST");

require_once 'conexion.php';
ob_clean();

$datos = json_decode(file_get_contents("php://input"), true);

$faltantes = [];
if (empty($datos['id']))          $faltantes[] = 'ID de cita';
if (empty($datos['paciente_id'])) $faltantes[] = 'Cédula';
if (empty($datos['estudio_id']))  $faltantes[] = 'Estudio';
if (empty($datos['fecha']))       $faltantes[] = 'Fecha';
if (empty($datos['hora_inicio'])) $faltantes[] = 'Hora';

if (count($faltantes) > 0) {
    echo json_encode(['success' => false, 'mensaje' => 'Falta enviar al servidor: ' . implode(', ', $faltantes)]);
    exit;
}

$id          = intval($datos['id']);
$paciente_id = $datos['paciente_id'];
$estudio_id  = intval($datos['estudio_id']);
$fecha       = $datos['fecha'];
$hora_inicio = $datos['hora_inicio'];
$nombres_nuevos = isset($datos['nombres_nuevos']) ? $datos['nombres_nuevos'] : '';
$telefono_nuevo  = isset($datos['telefono_nuevo'])  ? $datos['telefono_nuevo']  : '';
$observaciones   = isset($datos['observaciones'])   ? $datos['observaciones']   : '';

try {
    // 1. Verificar si el horario está ocupado por OTRA cita
    $sql_check = "SELECT id FROM citas WHERE fecha = ? AND hora_inicio = ? AND estado != 'Cancelado' AND id != ?";
    $stmt_check = $conexion->prepare($sql_check);
    $stmt_check->bindParam(1, $fecha,       PDO::PARAM_STR);
    $stmt_check->bindParam(2, $hora_inicio, PDO::PARAM_STR);
    $stmt_check->bindParam(3, $id,          PDO::PARAM_INT);
    $stmt_check->execute();

    if ($stmt_check->rowCount() > 0) {
        echo json_encode(['success' => false, 'mensaje' => 'Ese horario acaba de ser ocupado. Elija otro.']);
        exit;
    }

    // 2. Actualizar datos del paciente si se enviaron
    if (!empty($nombres_nuevos)) {
        $sql_pac = "UPDATE pacientes SET nombres = ?, telefono = ? WHERE identificacion = ?";
        $stmt_pac = $conexion->prepare($sql_pac);
        $stmt_pac->bindParam(1, $nombres_nuevos, PDO::PARAM_STR);
        $stmt_pac->bindParam(2, $telefono_nuevo,  PDO::PARAM_STR);
        $stmt_pac->bindParam(3, $paciente_id,     PDO::PARAM_STR);
        $stmt_pac->execute();
    }

    // 3. Actualizar la cita
    $sql = "UPDATE citas SET paciente_id = ?, estudio_id = ?, fecha = ?, hora_inicio = ?, observaciones = ? WHERE id = ?";
    $stmt = $conexion->prepare($sql);
    $stmt->bindParam(1, $paciente_id,  PDO::PARAM_STR);
    $stmt->bindParam(2, $estudio_id,   PDO::PARAM_INT);
    $stmt->bindParam(3, $fecha,        PDO::PARAM_STR);
    $stmt->bindParam(4, $hora_inicio,  PDO::PARAM_STR);
    $stmt->bindParam(5, $observaciones, PDO::PARAM_STR);
    $stmt->bindParam(6, $id,           PDO::PARAM_INT);

    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'mensaje' => 'Cita modificada exitosamente.']);
    } else {
        echo json_encode(['success' => false, 'mensaje' => 'Fallo al guardar la cita.']);
    }

} catch (Exception $e) {
    echo json_encode(['success' => false, 'mensaje' => 'Error: ' . $e->getMessage()]);
}
?>
