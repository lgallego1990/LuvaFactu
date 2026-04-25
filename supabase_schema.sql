-- ============================================================
-- Sistema de Facturación Electrónica Argentina — Schema SQL
-- Ejecutar en el SQL Editor de Supabase (una sola vez)
-- ============================================================

-- Extensión para UUIDs
create extension if not exists "pgcrypto";

-- ============================================================
-- FUNCIÓN UPDATED_AT
-- ============================================================
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- TABLA: empresas
-- ============================================================
create table if not exists empresas (
  id               uuid primary key default gen_random_uuid(),
  razon_social     text not null,
  cuit             text not null unique,
  punto_venta      integer not null,
  condicion_iva    text not null default 'RI',
  domicilio        text,
  email            text,
  telefono         text,
  production       boolean not null default false,
  tiene_certificados boolean not null default false,
  activa           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger trg_empresas_updated_at
  before update on empresas
  for each row execute function set_updated_at();

-- ============================================================
-- TABLA: clientes
-- ============================================================
create table if not exists clientes (
  id            uuid primary key default gen_random_uuid(),
  razon_social  text not null,
  cuit          text,
  dni           text,
  condicion_iva text not null default 'CF',
  domicilio     text,
  email         text,
  telefono      text,
  notas         text,
  activo        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger trg_clientes_updated_at
  before update on clientes
  for each row execute function set_updated_at();

-- ============================================================
-- TABLA: productos
-- ============================================================
create table if not exists productos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid references empresas(id) on delete set null,
  descripcion     text not null,
  precio_unitario numeric(14,2) not null default 0,
  alicuota_iva    numeric(5,2) not null default 21,
  unidad          text not null default 'unid.',
  activo          boolean not null default true,
  created_at      timestamptz not null default now()
);

create index if not exists idx_productos_empresa on productos(empresa_id);

-- ============================================================
-- TABLA: facturas
-- ============================================================
create table if not exists facturas (
  id               uuid primary key default gen_random_uuid(),
  empresa_id       uuid not null references empresas(id) on delete restrict,
  cliente_id       uuid not null references clientes(id) on delete restrict,
  tipo_cbte        integer not null,
  tipo_cbte_key    text not null,
  punto_venta      integer not null,
  nro_cbte         integer not null,
  concepto         integer not null default 1,
  fecha            date not null default current_date,
  importe_neto     numeric(14,2) not null default 0,
  importe_iva      numeric(14,2) not null default 0,
  importe_total    numeric(14,2) not null default 0,
  cae              text,
  cae_vto          date,
  estado           text not null default 'emitida',
  observaciones    text,
  respuesta_arca   jsonb,
  created_at       timestamptz not null default now(),
  constraint uq_factura unique (empresa_id, punto_venta, tipo_cbte, nro_cbte),
  constraint chk_estado check (estado in ('emitida','anulada','error')),
  constraint chk_concepto check (concepto in (1,2,3))
);

create index if not exists idx_facturas_empresa on facturas(empresa_id);
create index if not exists idx_facturas_fecha on facturas(fecha desc);
create index if not exists idx_facturas_cliente on facturas(cliente_id);

-- ============================================================
-- TABLA: factura_items
-- ============================================================
create table if not exists factura_items (
  id              uuid primary key default gen_random_uuid(),
  factura_id      uuid not null references facturas(id) on delete cascade,
  producto_id     uuid references productos(id) on delete set null,
  descripcion     text not null,
  cantidad        numeric(14,4) not null default 1,
  precio_unitario numeric(14,2) not null,
  alicuota_iva    numeric(5,2) not null default 21,
  subtotal        numeric(14,2) not null
);

create index if not exists idx_items_factura on factura_items(factura_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- Habilitamos RLS pero permitimos acceso total al service_role
-- (el backend usa service_role, la UI no accede a Supabase directo)
-- ============================================================
alter table empresas enable row level security;
alter table clientes enable row level security;
alter table productos enable row level security;
alter table facturas enable row level security;
alter table factura_items enable row level security;

-- service_role bypasses RLS automáticamente en Supabase.
-- Si querés acceso desde el cliente JS (anon/user), agregar policies aquí.
