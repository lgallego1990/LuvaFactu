-- Migración 003: Tablas para módulo de Presupuestos integrado en Facturacion

CREATE TABLE presupuestos (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    numero            TEXT NOT NULL UNIQUE,
    public_token      TEXT UNIQUE DEFAULT gen_random_uuid()::text,
    cliente_id        UUID REFERENCES clientes(id),
    descuento_pct     NUMERIC(5,2) DEFAULT 0,
    descuento_motivo  TEXT DEFAULT '',
    notas             TEXT DEFAULT '',
    subtotal          NUMERIC(14,2) DEFAULT 0,
    descuento_importe NUMERIC(14,2) DEFAULT 0,
    total             NUMERIC(14,2) DEFAULT 0,
    estado            TEXT DEFAULT 'pendiente'
                      CHECK (estado IN ('pendiente','aceptado','rechazado','no_realizado')),
    respuesta_publica JSONB,
    creado_por        UUID REFERENCES users(id),
    created_at        TIMESTAMPTZ DEFAULT now(),
    updated_at        TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE presupuesto_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    presupuesto_id  UUID NOT NULL REFERENCES presupuestos(id) ON DELETE CASCADE,
    descripcion     TEXT NOT NULL,
    cantidad        NUMERIC(14,4) DEFAULT 1,
    precio_unitario NUMERIC(14,2) NOT NULL,
    subtotal        NUMERIC(14,2) NOT NULL
);

CREATE TABLE presupuesto_counters (
    key TEXT PRIMARY KEY,
    seq INTEGER DEFAULT 0
);
INSERT INTO presupuesto_counters (key, seq) VALUES ('quote_number', 0) ON CONFLICT DO NOTHING;

CREATE INDEX ON presupuestos (creado_por);
CREATE INDEX ON presupuestos (cliente_id);
CREATE INDEX ON presupuestos (created_at DESC);
CREATE INDEX ON presupuesto_items (presupuesto_id);

CREATE TRIGGER presupuestos_updated_at
    BEFORE UPDATE ON presupuestos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
