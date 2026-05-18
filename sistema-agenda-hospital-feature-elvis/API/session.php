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

echo json_encode([
    "success" => true,
    "usuario" => [
        "id" => $_SESSION["usuario_id"],
        "nombre" => $_SESSION["nombre"],
        "usuario" => $_SESSION["usuario"],
        "rol" => $_SESSION["rol"]
    ]
]);
?>