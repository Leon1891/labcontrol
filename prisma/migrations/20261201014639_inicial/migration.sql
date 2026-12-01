-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMINISTRADOR', 'INGENIERO');

-- CreateEnum
CREATE TYPE "EstadoEstacion" AS ENUM ('OPERATIVA', 'FALLA', 'MANTENIMIENTO', 'BAJA');

-- CreateEnum
CREATE TYPE "TipoComponente" AS ENUM ('CPU', 'MONITOR', 'TECLADO', 'MOUSE', 'CABLE_ALIMENTACION', 'CABLE_ADICIONAL', 'ACCESORIO', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoComponente" AS ENUM ('OPERATIVO', 'DANADO', 'RETIRADO');

-- CreateEnum
CREATE TYPE "EstadoIncidencia" AS ENUM ('ABIERTA', 'EN_PROCESO', 'RESUELTA');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "correo" VARCHAR(254) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "rol" "Rol" NOT NULL DEFAULT 'INGENIERO',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revocado_en" TIMESTAMPTZ(6),

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesiones_auth" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "creada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(6) NOT NULL,
    "revocada_en" TIMESTAMPTZ(6),
    "ip" VARCHAR(64),
    "user_agent" VARCHAR(300),

    CONSTRAINT "sesiones_auth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "codigos_otp" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "codigo_hmac" CHAR(64) NOT NULL,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(6) NOT NULL,
    "usado_en" TIMESTAMPTZ(6),
    "ip" VARCHAR(64),

    CONSTRAINT "codigos_otp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laboratorios" (
    "id" UUID NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "ubicacion" VARCHAR(200),
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "laboratorios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estaciones" (
    "id" UUID NOT NULL,
    "laboratorio_id" UUID,
    "codigo" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "codigo_patrimonial" VARCHAR(60),
    "numero_serie" VARCHAR(120),
    "numero_caja" INTEGER,
    "fabricante" VARCHAR(120),
    "modelo" VARCHAR(120),
    "estado" "EstadoEstacion" NOT NULL DEFAULT 'OPERATIVA',
    "pos_x" DOUBLE PRECISION,
    "pos_y" DOUBLE PRECISION,
    "ubicacion_mapa" VARCHAR(40),
    "es_externa" BOOLEAN NOT NULL DEFAULT false,
    "es_sintetica" BOOLEAN NOT NULL DEFAULT false,
    "notas" VARCHAR(1000),
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "estaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "componentes" (
    "id" UUID NOT NULL,
    "tipo" "TipoComponente" NOT NULL,
    "codigo_patrimonial" VARCHAR(60),
    "numero_serie" VARCHAR(120),
    "marca" VARCHAR(80),
    "modelo" VARCHAR(120),
    "descripcion" VARCHAR(300),
    "estado" "EstadoComponente" NOT NULL DEFAULT 'OPERATIVO',
    "detalles" JSONB,
    "es_sintetico" BOOLEAN NOT NULL DEFAULT false,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "componentes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asignaciones_componentes" (
    "id" UUID NOT NULL,
    "componente_id" UUID NOT NULL,
    "estacion_id" UUID NOT NULL,
    "asignado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retirado_en" TIMESTAMPTZ(6),
    "motivo" VARCHAR(300),
    "usuario_id" UUID,

    CONSTRAINT "asignaciones_componentes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capturas_hardware" (
    "id" UUID NOT NULL,
    "estacion_id" UUID NOT NULL,
    "capturada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origen" VARCHAR(20) NOT NULL,
    "fabricante" VARCHAR(120),
    "modelo" VARCHAR(120),
    "nombre_equipo" VARCHAR(120),
    "procesador" VARCHAR(200),
    "nucleos" INTEGER,
    "hilos" INTEGER,
    "ram_total_bytes" BIGINT,
    "almacenamiento_bytes" BIGINT,
    "tarjeta_grafica" VARCHAR(200),
    "sistema_operativo" VARCHAR(200),
    "arquitectura" VARCHAR(40),
    "huella" CHAR(64) NOT NULL,
    "datos" JSONB NOT NULL,
    "version_script" VARCHAR(20),

    CONSTRAINT "capturas_hardware_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tokens_captura" (
    "id" UUID NOT NULL,
    "estacion_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "creado_por_id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(6) NOT NULL,
    "usado_en" TIMESTAMPTZ(6),

    CONSTRAINT "tokens_captura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesiones_laboratorio" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "entrada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "salida_en" TIMESTAMPTZ(6),

    CONSTRAINT "sesiones_laboratorio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesiones_uso" (
    "id" UUID NOT NULL,
    "sesion_laboratorio_id" UUID NOT NULL,
    "estacion_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "inicio_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin_en" TIMESTAMPTZ(6),

    CONSTRAINT "sesiones_uso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidencias" (
    "id" UUID NOT NULL,
    "estacion_id" UUID NOT NULL,
    "reportada_por_id" UUID NOT NULL,
    "descripcion" VARCHAR(1000) NOT NULL,
    "estado" "EstadoIncidencia" NOT NULL DEFAULT 'ABIERTA',
    "creada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resuelta_en" TIMESTAMPTZ(6),

    CONSTRAINT "incidencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mantenimientos" (
    "id" UUID NOT NULL,
    "estacion_id" UUID NOT NULL,
    "incidencia_id" UUID,
    "realizado_por_id" UUID NOT NULL,
    "descripcion" VARCHAR(1000) NOT NULL,
    "inicio_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin_en" TIMESTAMPTZ(6),

    CONSTRAINT "mantenimientos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" BIGSERIAL NOT NULL,
    "usuario_id" UUID,
    "accion" VARCHAR(60) NOT NULL,
    "entidad" VARCHAR(60) NOT NULL,
    "entidad_id" VARCHAR(60),
    "detalles" JSONB,
    "ip" VARCHAR(64),
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "usuarios"("correo");

-- CreateIndex
CREATE INDEX "sesiones_auth_usuario_id_idx" ON "sesiones_auth"("usuario_id");

-- CreateIndex
CREATE INDEX "codigos_otp_usuario_id_creado_en_idx" ON "codigos_otp"("usuario_id", "creado_en");

-- CreateIndex
CREATE UNIQUE INDEX "laboratorios_codigo_key" ON "laboratorios"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "estaciones_codigo_key" ON "estaciones"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "estaciones_codigo_patrimonial_key" ON "estaciones"("codigo_patrimonial");

-- CreateIndex
CREATE INDEX "estaciones_laboratorio_id_idx" ON "estaciones"("laboratorio_id");

-- CreateIndex
CREATE INDEX "estaciones_estado_idx" ON "estaciones"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "componentes_codigo_patrimonial_key" ON "componentes"("codigo_patrimonial");

-- CreateIndex
CREATE INDEX "componentes_tipo_idx" ON "componentes"("tipo");

-- CreateIndex
CREATE INDEX "asignaciones_componentes_estacion_id_idx" ON "asignaciones_componentes"("estacion_id");

-- CreateIndex
CREATE INDEX "asignaciones_componentes_componente_id_idx" ON "asignaciones_componentes"("componente_id");

-- CreateIndex
CREATE INDEX "capturas_hardware_estacion_id_capturada_en_idx" ON "capturas_hardware"("estacion_id", "capturada_en");

-- CreateIndex
CREATE UNIQUE INDEX "tokens_captura_token_hash_key" ON "tokens_captura"("token_hash");

-- CreateIndex
CREATE INDEX "tokens_captura_estacion_id_idx" ON "tokens_captura"("estacion_id");

-- CreateIndex
CREATE INDEX "sesiones_laboratorio_usuario_id_entrada_en_idx" ON "sesiones_laboratorio"("usuario_id", "entrada_en");

-- CreateIndex
CREATE INDEX "sesiones_uso_estacion_id_inicio_en_idx" ON "sesiones_uso"("estacion_id", "inicio_en");

-- CreateIndex
CREATE INDEX "sesiones_uso_usuario_id_idx" ON "sesiones_uso"("usuario_id");

-- CreateIndex
CREATE INDEX "incidencias_estacion_id_estado_idx" ON "incidencias"("estacion_id", "estado");

-- CreateIndex
CREATE INDEX "mantenimientos_estacion_id_idx" ON "mantenimientos"("estacion_id");

-- CreateIndex
CREATE INDEX "auditoria_entidad_entidad_id_idx" ON "auditoria"("entidad", "entidad_id");

-- CreateIndex
CREATE INDEX "auditoria_creado_en_idx" ON "auditoria"("creado_en");

-- AddForeignKey
ALTER TABLE "sesiones_auth" ADD CONSTRAINT "sesiones_auth_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "codigos_otp" ADD CONSTRAINT "codigos_otp_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estaciones" ADD CONSTRAINT "estaciones_laboratorio_id_fkey" FOREIGN KEY ("laboratorio_id") REFERENCES "laboratorios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_componentes" ADD CONSTRAINT "asignaciones_componentes_componente_id_fkey" FOREIGN KEY ("componente_id") REFERENCES "componentes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_componentes" ADD CONSTRAINT "asignaciones_componentes_estacion_id_fkey" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_componentes" ADD CONSTRAINT "asignaciones_componentes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capturas_hardware" ADD CONSTRAINT "capturas_hardware_estacion_id_fkey" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tokens_captura" ADD CONSTRAINT "tokens_captura_estacion_id_fkey" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tokens_captura" ADD CONSTRAINT "tokens_captura_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_laboratorio" ADD CONSTRAINT "sesiones_laboratorio_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_sesion_laboratorio_id_fkey" FOREIGN KEY ("sesion_laboratorio_id") REFERENCES "sesiones_laboratorio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_estacion_id_fkey" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_uso" ADD CONSTRAINT "sesiones_uso_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_estacion_id_fkey" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_reportada_por_id_fkey" FOREIGN KEY ("reportada_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mantenimientos" ADD CONSTRAINT "mantenimientos_estacion_id_fkey" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mantenimientos" ADD CONSTRAINT "mantenimientos_incidencia_id_fkey" FOREIGN KEY ("incidencia_id") REFERENCES "incidencias"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mantenimientos" ADD CONSTRAINT "mantenimientos_realizado_por_id_fkey" FOREIGN KEY ("realizado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
