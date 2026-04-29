const { createClient } = require('@supabase/supabase-js');

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  { auth: { persistSession: false } }
);

async function listar(req, res, next) {
  try {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers();
    if (error) throw error;
    const usuarios = (data.users || []).map(u => ({
      id:       u.id,
      email:    u.email,
      role:     u.app_metadata?.role || 'user',
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at,
    }));
    res.json(usuarios);
  } catch (e) { next(e); }
}

async function cambiarRol(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' });
    const { role } = req.body;
    if (!['admin', 'user'].includes(role)) {
      return res.status(400).json({ error: 'Rol inválido. Usar admin o user.' });
    }
    if (req.params.id === req.user?.id) {
      return res.status(400).json({ error: 'No podés modificar tu propio rol' });
    }
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
      req.params.id,
      { app_metadata: { role } }
    );
    if (error) throw error;
    res.json({ id: data.user.id, email: data.user.email, role });
  } catch (e) { next(e); }
}

async function invitar(req, res, next) {
  try {
    const { email, role = 'user' } = req.body;
    if (!email) return res.status(400).json({ error: 'Email requerido' });

    const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      data: {},
    });
    if (error) throw error;

    // Asignar rol inmediatamente tras invitar
    if (data?.user?.id) {
      const { error: roleError } = await supabaseAdmin.auth.admin.updateUserById(data.user.id, {
        app_metadata: { role },
      });
      if (roleError) {
        console.error('Error asignando rol al usuario invitado:', roleError.message);
        return res.status(201).json({ ok: true, email, role, warning: 'Usuario creado pero el rol no se pudo asignar. Asignalo manualmente desde Usuarios.' });
      }
    }

    res.status(201).json({ ok: true, email, role });
  } catch (e) { next(e); }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function actualizarEmail(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' });
    const { email } = req.body;
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email inválido' });
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
      req.params.id,
      { email }
    );
    if (error) throw error;
    res.json({ id: data.user.id, email: data.user.email });
  } catch (e) { next(e); }
}

async function eliminar(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' });
    if (req.params.id === req.user?.id) {
      return res.status(400).json({ error: 'No podés eliminarte a vos mismo' });
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
}

module.exports = { listar, cambiarRol, invitar, actualizarEmail, eliminar };
