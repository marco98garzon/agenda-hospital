<?php
// ATRAER CUALQUIER ERROR FATAL Y MANDARLO COMO JSON PARA LEERLO EN PANTALLA
error_reporting(0);
register_shutdown_function(function() {
    $error = error_get_last();
    if ($error !== NULL) {
        echo json_encode(['success' => false, 'mensaje' => 'Error de código PHP: ' . $error['message'] . ' en la línea ' . $error['line']]);
        exit;
    }
});

header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST");

// Verifica si la ruta de conexión es correcta (a veces está en ../basededatos/conexion.php)
require_once 'conexion.php'; 

$datos = json_decode(file_get_contents("php://input"), true);

// Validación de datos vacíos
$faltantes = [];
if (empty($datos['id'])) $faltantes[] = 'ID de cita';
if (empty($datos['paciente_id'])) $faltantes[] = 'Cédula';
if (empty($datos['estudio_id'])) $faltantes[] = 'Estudio';
if (empty($datos['fecha'])) $faltantes[] = 'Fecha';
if (empty($datos['hora_inicio'])) $faltantes[] = 'Hora';

if (count($faltantes) > 0) {
    echo json_encode(['success' => false, 'mensaje' => 'Falta enviar al servidor: ' . implode(', ', $faltantes)]);
    exit;
}

$id = $datos['id'];
$paciente_id = $datos['paciente_id'];
$estudio_id = $datos['estudio_id'];
$fecha = $datos['fecha'];
$hora_inicio = $datos['hora_inicio'];

// 🔴 NUEVAS VARIABLES CAPTURADAS DESDE EL JAVASCRIPT
$nombres_nuevos = isset($datos['nombres_nuevos']) ? $datos['nombres_nuevos'] : '';
$telefono_nuevo = isset($datos['telefono_nuevo']) ? $datos['telefono_nuevo'] : '';
$observaciones  = isset($datos['observaciones']) ? $datos['observaciones'] : '';

try {
    // 1. Verificar si el horario no está ocupado por OTRA cita distinta a la que estamos editando
    $sql_check = "SELECT id FROM citas WHERE fecha = ? AND hora_inicio = ? AND estado != 'Cancelado' AND id != ?";
    $stmt_check = $conexion->prepare($sql_check);
    if (!$stmt_check) {
        echo json_encode(['success' => false, 'mensaje' => 'Error SQL (Check): ' . $conexion->error]);
        exit;
    }
    $stmt_check->bind_param("ssi", $fecha, $hora_inicio, $id);
    $stmt_check->execute();
    $resultado_check = $stmt_check->get_result();

    if ($resultado_check->num_rows > 0) {
        echo json_encode(['success' => false, 'mensaje' => 'Ese horario acaba de ser ocupado. Elija otro.']);
        exit;
    }
    $stmt_check->close();

    // 🔴 2. ACTUALIZAR AL PACIENTE (Si es N/N o si se corrigió un error de tipeo)
    if (!empty($nombres_nuevos)) {
        $sql_pac = "UPDATE pacientes SET nombres = ?, telefono = ? WHERE identificacion = ?";
        $stmt_pac = $conexion->prepare($sql_pac);
        if ($stmt_pac) {
            $stmt_pac->bind_param("sss", $nombres_nuevos, $telefono_nuevo, $paciente_id);
            $stmt_pac->execute();
            $stmt_pac->close();
        }
    }

    // 🔴 3. ACTUALIZAR LA CITA (Ahora incluyendo las observaciones)
    $sql = "UPDATE citas SET paciente_id = ?, estudio_id = ?, fecha = ?, hora_inicio = ?, observaciones = ? WHERE id = ?";
    $stmt = $conexion->prepare($sql);
    if (!$stmt) {
        echo json_encode(['success' => false, 'mensaje' => 'Error SQL (Update): ' . $conexion->error]);
        exit;
    }

    // s(string) i(integer) s(string) s(string) s(string) i(integer) = sisssi
    $stmt->bind_param("sisssi", $paciente_id, $estudio_id, $fecha, $hora_inicio, $observaciones, $id);
    
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'mensaje' => 'Cita modificada exitosamente.']);
    } else {
        echo json_encode(['success' => false, 'mensaje' => 'Fallo al guardar: ' . $stmt->error]);
    }
    $stmt->close();
    $conexion->close();

} catch (Exception $e) {
    echo json_encode(['success' => false, 'mensaje' => 'Error Excepción: ' . $e->getMessage()]);
}
?>