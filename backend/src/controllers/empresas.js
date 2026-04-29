const supabase = require('../utils/supabase');
const arcaSvc  = require('../services/arca');
const fs       = require('fs');
const path     = require('path');

const CERTS_PATH = process.env.CERTS_PATH || '/app/certs';

const SAFE_FIELDS = 'id,razon_social,cuit,punto_venta,condicion_iva,domicilio,email,telefono,production,tiene_certificados,activa,ingresos_brutos,fecha_inicio_actividades,created_at,updated_at';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validarUUID(id, res) {
  if (!UUID_RE.test(id)) {
    res.status(400).json({ error: 'ID de empresa inválido' });
    return false;
  }
  return true;
}

async function listar(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    let q = supabase.from('empresas').select(SAFE_FIELDS).order('razon_social');
    if (!isAdmin) q = q.eq('user_id', req.user.id);
    const { data, error } = await q;
    if (error) throw error;
    res.json(data);
  } catch (e) { next(e); }
}

async function obtener(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;
    const isAdmin = req.user?.role === 'admin';
    let q = supabase.from('empresas').select(SAFE_FIELDS).eq('id', req.params.id);
    if (!isAdmin) q = q.eq('user_id', req.user.id);
    const { data, error } = await q.single();
    if (error || !data) return res.status(404).json({ error: 'Empresa no encontrada' });
    res.json(data);
  } catch (e) { next(e); }
}

async function crear(req, res, next) {
  try {
    const { razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono, production, ingresos_brutos, fecha_inicio_actividades } = req.body;
    const { data, error } = await supabase.from('empresas')
      .insert({
        razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono,
        production: !!production,
        ingresos_brutos: ingresos_brutos || null,
        fecha_inicio_actividades: fecha_inicio_actividades || null,
        user_id: req.user.id,
      })
      .select(SAFE_FIELDS).single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (e) { next(e); }
}

async function actualizar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;
    const isAdmin = req.user?.role === 'admin';
    const { razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono, production, activa, ingresos_brutos, fecha_inicio_actividades } = req.body;
    let q = supabase.from('empresas')
      .update({ razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono, production, activa, ingresos_brutos: ingresos_brutos || null, fecha_inicio_actividades: fecha_inicio_actividades || null })
      .eq('id', req.params.id);
    if (!isAdmin) q = q.eq('user_id', req.user.id);
    const { data, error } = await q.select(SAFE_FIELDS).single();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Empresa no encontrada' });
    res.json(data);
  } catch (e) { next(e); }
}

async function eliminar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;
    const isAdmin = req.user?.role === 'admin';
    const id = req.params.id;

    // Verificar ownership antes de eliminar archivos
    let qCheck = supabase.from('empresas').select('id').eq('id', id);
    if (!isAdmin) qCheck = qCheck.eq('user_id', req.user.id);
    const { data: exists } = await qCheck.single();
    if (!exists) return res.status(404).json({ error: 'Empresa no encontrada' });

    for (const ext of ['.crt', '.key']) {
      const fp = path.join(CERTS_PATH, `${id}${ext}`);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    const { error } = await supabase.from('empresas').delete().eq('id', id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
}

async function subirCertificados(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;

    if (!req.files?.cert || !req.files?.key) {
      return res.status(400).json({ error: 'Se requieren los archivos cert (.crt) y key (.key)' });
    }

    const isAdmin = req.user?.role === 'admin';
    let qCheck = supabase.from('empresas').select('id').eq('id', req.params.id);
    if (!isAdmin) qCheck = qCheck.eq('user_id', req.user.id);
    const { data: exists } = await qCheck.single();
    if (!exists) return res.status(403).json({ error: 'No tenés acceso a esta empresa' });

    const certContent = req.files.cert[0].buffer.toString('utf8').trim();
    const keyContent  = req.files.key[0].buffer.toString('utf8').trim();

    if (!certContent.startsWith('-----BEGIN CERTIFICATE-----')) {
      return res.status(400).json({ error: 'El archivo de certificado no es un PEM válido (.crt)' });
    }
    if (!keyContent.startsWith('-----BEGIN') || !keyContent.includes('PRIVATE KEY')) {
      return res.status(400).json({ error: 'El archivo de clave privada no es un PEM válido (.key)' });
    }

    const id = req.params.id;
    fs.mkdirSync(CERTS_PATH, { recursive: true });
    fs.writeFileSync(path.join(CERTS_PATH, `${id}.crt`), req.files.cert[0].buffer);
    fs.writeFileSync(path.join(CERTS_PATH, `${id}.key`), req.files.key[0].buffer);

    await supabase.from('empresas').update({ tiene_certificados: true }).eq('id', id);
    res.json({ ok: true, mensaje: 'Certificados guardados correctamente' });
  } catch (e) { next(e); }
}

async function testArca(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;
    const isAdmin = req.user?.role === 'admin';
    let q = supabase.from('empresas').select('*').eq('id', req.params.id);
    if (!isAdmin) q = q.eq('user_id', req.user.id);
    const { data: empresa, error } = await q.single();
    if (error || !empresa) return res.status(404).json({ error: 'Empresa no encontrada' });
    if (!empresa.tiene_certificados) return res.status(400).json({ error: 'La empresa no tiene certificados cargados' });
    const result = await arcaSvc.dummy(empresa);
    res.json({ ok: true, respuesta: result });
  } catch (e) { next(e); }
}

module.exports = { listar, obtener, crear, actualizar, eliminar, subirCertificados, testArca };
