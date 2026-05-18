CREATE DATABASE IF NOT EXISTS db_imagenologia
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE db_imagenologia;

CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    usuario VARCHAR(50) NOT NULL UNIQUE,
    correo VARCHAR(120) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('Admin', 'Recepcion', 'Caja', 'Imagenologia') NOT NULL,
    activo TINYINT(1) DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pacientes (
    identificacion VARCHAR(20) PRIMARY KEY,
    tipo_identificacion ENUM('Cedula', 'Pasaporte') DEFAULT 'Cedula',
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    telefono VARCHAR(20),
    fecha_nacimiento DATE,
    observaciones TEXT,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS estudios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    area ENUM('Rayos X', 'TAC', 'Resonancia', 'Ecografia', 'Mamografia', 'Arco en C', 'Otro') NOT NULL,
    duracion_base_min INT NOT NULL,
    bloques_base INT DEFAULT 1,
    activo TINYINT(1) DEFAULT 1
);

CREATE TABLE IF NOT EXISTS citas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paciente_id VARCHAR(20) NOT NULL,
    estudio_id INT NOT NULL,
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    bloques INT DEFAULT 1,
    duracion_min INT NOT NULL,
    override_manual TINYINT(1) DEFAULT 0,
    motivo_override TEXT,
    prioridad ENUM('Normal', 'Emergencia', 'Piso', 'Sobregendado') DEFAULT 'Normal',
    estado ENUM('Agendado', 'En sala de espera', 'Finalizado', 'Cancelado') DEFAULT 'Agendado',
    estado_semaforo ENUM('verde', 'amarillo', 'rojo') DEFAULT 'verde',
    recordatorio_enviado TINYINT(1) DEFAULT 0,
    observaciones TEXT,
    creado_por INT,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (paciente_id) REFERENCES pacientes(identificacion),
    FOREIGN KEY (estudio_id) REFERENCES estudios(id),
    FOREIGN KEY (creado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS bloqueos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    area ENUM('Rayos X', 'TAC', 'Resonancia', 'Ecografia', 'Mamografia', 'Arco en C', 'General') NOT NULL,
    equipo VARCHAR(100),
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    tipo ENUM('Mantenimiento', 'Conferencia medica', 'Reserva medica', 'Arco en C quirofano', 'Otro') NOT NULL,
    motivo TEXT,
    creado_por INT,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (creado_por) REFERENCES usuarios(id)
);

INSERT IGNORE INTO usuarios 
(id, nombre, usuario, correo, password_hash, rol)
VALUES
(1, 'Administrador RIS', 'admin', 'admin@hospital.local', '$2y$12$flEbVhLsXDKVg.fiejjddOXDHwZuQDxdPGs6BPcCesUcj8HqRZhG.', 'Admin');

INSERT IGNORE INTO estudios 
(id, nombre, area, duracion_base_min, bloques_base)
VALUES
(1, 'Radiografía simple', 'Rayos X', 15, 1),
(2, 'Radiografía doble placa', 'Rayos X', 30, 2),
(3, 'Tomografía simple', 'TAC', 20, 1),
(4, 'Resonancia magnética simple', 'Resonancia', 30, 2),
(5, 'Resonancia con contraste', 'Resonancia', 60, 4),
(6, 'Ecografía general', 'Ecografia', 20, 1),
(7, 'Mamografía', 'Mamografia', 20, 1),
(8, 'Procedimiento con Arco en C', 'Arco en C', 60, 4);