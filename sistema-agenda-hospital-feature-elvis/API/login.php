<?php
session_start();

header("Content-Type: application/json; charset=UTF-8");

require_once "conexion.php";

// Recibir los datos enviados desde JavaScript
$datos = json_decode(file_get_contents("php://input"), true);

if (!$datos) {
    echo json_encode([
        "success" => false,
        "mensaje" => "No se recibieron datos"
    ]);
    exit;
}

$usuario = trim($datos["usuario"] ?? "");
$password = trim($datos["password"] ?? "");

if ($usuario === "" || $password === "") {
    echo json_encode([
        "success" => false,
        "mensaje" => "Ingrese usuario y contraseña"
    ]);
    exit;
}

try {
    $sql = "SELECT id, nombre, usuario, correo, password_hash, rol, activo
            FROM usuarios
            WHERE usuario = :usuario
            LIMIT 1";

    $stmt = $conexion->prepare($sql);
    $stmt->bindParam(":usuario", $usuario);
    $stmt->execute();

    $usuarioBD = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$usuarioBD) {
        echo json_encode([
            "success" => false,
            "mensaje" => "Usuario o contraseña incorrectos"
        ]);
        exit;
    }

    if ((int)$usuarioBD["activo"] !== 1) {
        echo json_encode([
            "success" => false,
            "mensaje" => "El usuario está inactivo"
        ]);
        exit;
    }

    if (!password_verify($password, $usuarioBD["password_hash"])) {
        echo json_encode([
            "success" => false,
            "mensaje" => "Usuario o contraseña incorrectos"
        ]);
        exit;
    }

    // Guardar datos en sesión
    $_SESSION["usuario_id"] = $usuarioBD["id"];
    $_SESSION["nombre"] = $usuarioBD["nombre"];
    $_SESSION["usuario"] = $usuarioBD["usuario"];
    $_SESSION["rol"] = $usuarioBD["rol"];

    echo json_encode([
        "success" => true,
        "mensaje" => "Login correcto",
        "usuario" => [
            "id" => $usuarioBD["id"],
            "nombre" => $usuarioBD["nombre"],
            "usuario" => $usuarioBD["usuario"],
            "rol" => $usuarioBD["rol"]
        ]
    ]);

} catch (PDOException $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "mensaje" => "Error al iniciar sesión",
        "error" => $e->getMessage()
    ]);
}
?>