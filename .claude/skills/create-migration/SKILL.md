---
name: create-migration
description: Genera y valida una nueva migración SQL para Supabase en LuvaFactu. Verifica consistencia con el schema existente antes de ejecutar.
disable-model-invocation: true
---

# Skill: Create Migration

Cuando el usuario invoca este skill, seguí este flujo para crear una migración SQL segura.

## Contexto del proyecto
- Schema base: `supabase_schema.sql` (en raíz del proyecto)
- Motor: PostgreSQL vía Supabase
- Convención de nombres: snake_case para tablas y columnas
- Todas las tablas tienen `created_at timestamptz not null default now()`
- Las tablas que se modifican tienen trigger `set_updated_at()` y columna `updated_at`
- UUIDs como PK con `gen_random_uuid()`

## Checklist antes de escribir la migración

### Paso 1 — Entender el cambio
Preguntá al usuario:
- ¿Es una tabla nueva, columna nueva, índice, constraint, o datos?
- ¿Afecta tablas existentes (empresas, clientes, productos, facturas, factura_items, usuarios)?
- ¿Tiene que ser reversible (con DOWN migration)?

### Paso 2 — Leer el schema actual
Leer `supabase_schema.sql` para verificar:
- [ ] La tabla/columna a modificar existe con ese nombre exacto
- [ ] No hay conflicto de nombres con columnas existentes
- [ ] Las foreign keys referencian tablas que existen

### Paso 3 — Generar la migración
Estructura estándar:
```sql
-- Migración: [descripción breve]
-- Fecha: [fecha actual]
-- Autor: LUVA

-- UP
[sentencias SQL]

-- DOWN (opcional, para revertir)
-- [sentencias SQL inversas]
```

Patrones frecuentes:
```sql
-- Columna nueva nullable (safe, no rompe nada)
alter table nombre_tabla add column if not exists nueva_col text;

-- Columna nueva NOT NULL (requiere default o backfill previo)
alter table nombre_tabla add column if not exists nueva_col text not null default '';

-- Índice nuevo
create index if not exists idx_tabla_columna on tabla(columna);

-- Tabla nueva (incluir trigger updated_at si tiene ese campo)
create table if not exists nueva_tabla (
  id uuid primary key default gen_random_uuid(),
  -- ... columnas ...
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_nueva_tabla_updated_at
  before update on nueva_tabla
  for each row execute function set_updated_at();
```

### Paso 4 — Checklist de seguridad
- [ ] Usar `if not exists` / `if exists` para que la migración sea idempotente
- [ ] Columnas NOT NULL nuevas en tablas con datos: siempre con `default` o hacer backfill primero
- [ ] Nunca `drop column` / `drop table` sin confirmación explícita del usuario
- [ ] Si hay RLS en Supabase: verificar si la nueva tabla necesita políticas

### Paso 5 — Instrucciones de ejecución
Recordarle al usuario:
1. Probar en el proyecto de Supabase de **desarrollo** primero
2. Ejecutar en el SQL Editor de Supabase (no via psql directo en producción)
3. Actualizar `supabase_schema.sql` con los cambios para mantenerlo como fuente de verdad
4. Si el cambio afecta el backend: actualizar los controllers/services correspondientes
