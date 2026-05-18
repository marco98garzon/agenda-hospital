<?php
// api/pacientes_buscar.php
header('Content-Type: application/json');
require_once 'conexion.php'; // Asegúrate de que este archivo conecte a tu BD

$termino = isset($_GET['termino']) ? trim($_GET['termino']) : '';

if (strlen($termino) < 2) {
    echo json_encode(['success' => true, 'pacientes' => []]);
    exit;
}

try {
    // Usamos el % para que busque coincidencias antes o después de lo que escribes
    $busqueda = "%" . $termino . "%";

    // OJO: Cambia "pacientes" por el nombre real de tu tabla en phpMyAdmin
    // Y verifica que las columnas se llamen identificacion, nombres, apellidos, telefono
    $sql = "SELECT identificacion, nombres, apellidos, telefono 
            FROM pacientes 
            WHERE identificacion LIKE ? 
            OR nombres LIKE ? 
            OR apellidos LIKE ? 
            LIMIT 10"; // También limitamos en BD por doble seguridad

    $stmt = $conexion->prepare($sql);
    
    // Si usas PDO:
    $stmt->execute([$busqueda, $busqueda, $busqueda]);
    $pacientes = $stmt->fetchAll(PDO::FETCH_ASSOC);

    /* // NOTA: Si usas MySQLi en lugar de PDO, borra las 2 líneas de arriba y usa estas:
    // $stmt->bind_param("sss", $busqueda, $busqueda, $busqueda);
    // $stmt->execute();
    // $result = $stmt->get_result();
    // $pacientes = $result->fetch_all(MYSQLI_ASSOC);
    */

    if (count($pacientes) > 0) {
        echo json_encode([
            'success' => true, 
            'pacientes' => $pacientes
        ]);
    } else {
        echo json_encode([
            'success' => true, 
            'pacientes' => []
        ]);
    }

} catch (Exception $e) {
    echo json_encode([
        'success' => false, 
        'mensaje' => 'Error en la base de datos'
    ]);
}
?>