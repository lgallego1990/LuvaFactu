CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text UNIQUE NOT NULL,
  password_hash   text NOT NULL,
  role            text NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_sign_in_at timestamptz
);

CREATE TABLE empresas (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  uuid REFERENCES users(id) ON DELETE SET NULL,
  razon_social             text NOT NULL,
  cuit                     text NOT NULL,
  punto_venta              integer NOT NULL,
  condicion_iva            text NOT NULL DEFAULT 'RI',
  domicilio                text,
  email                    text,
  telefono                 text,
  production               boolean NOT NULL DEFAULT false,
  tiene_certificados       boolean NOT NULL DEFAULT false,
  activa                   boolean NOT NULL DEFAULT true,
  ingresos_brutos          text,
  fecha_inicio_actividades date,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE clientes (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  razon_social  text NOT NULL,
  cuit          text,
  dni           text,
  condicion_iva text NOT NULL DEFAULT 'CF',
  domicilio     text,
  email         text,
  telefono      text,
  notas         text,
  activo        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE productos (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      uuid REFERENCES empresas(id) ON DELETE SET NULL,
  descripcion     text NOT NULL,
  precio_unitario numeric NOT NULL DEFAULT 0,
  alicuota_iva    numeric NOT NULL DEFAULT 21,
  unidad          text NOT NULL DEFAULT 'unid.',
  activo          boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE facturas (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          uuid NOT NULL REFERENCES empresas(id),
  cliente_id          uuid NOT NULL REFERENCES clientes(id),
  tipo_cbte           integer NOT NULL,
  tipo_cbte_key       text NOT NULL,
  punto_venta         integer NOT NULL,
  nro_cbte            integer NOT NULL,
  concepto            integer NOT NULL DEFAULT 1,
  fecha               date NOT NULL DEFAULT CURRENT_DATE,
  fch_serv_desde      date,
  fch_serv_hasta      date,
  fch_vto_pago        date,
  importe_neto        numeric NOT NULL DEFAULT 0,
  importe_iva         numeric NOT NULL DEFAULT 0,
  importe_total       numeric NOT NULL DEFAULT 0,
  cae                 text,
  cae_vto             date,
  estado              text NOT NULL DEFAULT 'emitida'
                        CHECK (estado IN ('emitida','pagada','anulada','otro','error')),
  observaciones       text,
  observacion_estado  text,
  condicion_venta     text,
  cbtes_asoc          jsonb,
  respuesta_arca      jsonb,
  facturado_por_email text,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE factura_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factura_id      uuid NOT NULL REFERENCES facturas(id) ON DELETE CASCADE,
  producto_id     uuid REFERENCES productos(id) ON DELETE SET NULL,
  descripcion     text NOT NULL,
  cantidad        numeric NOT NULL DEFAULT 1,
  precio_unitario numeric NOT NULL,
  alicuota_iva    numeric NOT NULL DEFAULT 21,
  subtotal        numeric NOT NULL
);

CREATE INDEX ON facturas (empresa_id);
CREATE INDEX ON facturas (cliente_id);
CREATE INDEX ON facturas (fecha);
CREATE INDEX ON factura_items (factura_id);
