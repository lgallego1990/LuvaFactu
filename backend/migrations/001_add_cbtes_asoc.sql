-- Agregar soporte para comprobantes asociados (Notas de Crédito)
ALTER TABLE facturas ADD COLUMN IF NOT EXISTS cbtes_asoc JSONB;
