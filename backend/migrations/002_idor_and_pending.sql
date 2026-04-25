-- ═══════════════════════════════════════════════════════════════
-- Migration 002 — Columnas pendientes + fix IDOR multi-tenant
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ═══════════════════════════════════════════════════════════════

-- 1. Columnas pendientes en facturas
ALTER TABLE facturas ADD COLUMN IF NOT EXISTS condicion_venta text;
ALTER TABLE facturas ADD COLUMN IF NOT EXISTS cbtes_asoc JSONB;

-- 2. Columnas pendientes en empresas
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS ingresos_brutos text;
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS fecha_inicio_actividades date;

-- 3. Fix IDOR: cada empresa pertenece a un usuario de Supabase Auth
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- 4. Asignar empresas existentes al usuario admin de LUVA
--    (ID del admin: c1ce270d-beca-4c9d-97d6-d48b1ccb0982)
UPDATE empresas
SET user_id = 'c1ce270d-beca-4c9d-97d6-d48b1ccb0982'
WHERE user_id IS NULL;

-- 5. Índice para filtros por usuario
CREATE INDEX IF NOT EXISTS idx_empresas_user_id ON empresas(user_id);
