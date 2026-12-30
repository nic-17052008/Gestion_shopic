// Acceso y sincronización. Sin configuración, la web sigue en modo local.
if (SUPABASE_URL && SUPABASE_KEY) (() => {
  const gate = document.body.appendChild(document.createElement('div'));
  gate.id = 'gate';
  if (!window.supabase) { gate.textContent = 'Sin conexión. Vuelve a cargar la página cuando tengas internet.'; return; }
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const label = document.querySelector('header').appendChild(document.createElement('span'));
  label.id = 'sync';
  const status = t => label.textContent = t;
  const META = 'shopic-sync', localSave = save;
  let meta = JSON.parse(localStorage.getItem(META) || '{}'), uid, changes = 0, queue = Promise.resolve();
  const keep = () => localStorage.setItem(META, JSON.stringify(meta));
  const sync = fn => queue = queue.then(fn).catch(() => status('Sin conexión: pendiente de subir'));

  function adopt(row) {
    Object.assign(db, row.data); localSave();
    meta = { uid, v: row.version, dirty: false }; keep(); render(); status('Sincronizado');
  }
  async function pull() {
    const { data, error } = await sb.from('estado').select('data,version').maybeSingle();
    if (error) throw error;
    if (meta.uid && meta.uid !== uid) { db.products = []; db.entries = []; db.orders = []; db.prices = []; db.clients = []; db.suppliers = []; db.modelPhotos = {}; meta = {}; }
    if (!data) {
      const r = await sb.from('estado').insert({ data: db });
      if (r.error) throw r.error;
      return adopt({ data: db, version: 1 });
    }
    if (meta.dirty) {
      if (data.version === meta.v) return push();
      download('shopic-cambios-sin-subir.json', JSON.stringify(db));
      alert('Había cambios en otro dispositivo. Se carga la versión de la nube y se descarga una copia de lo que no se subió: revísala.');
    }
    // Sin cambios en la nube no se recarga nada: así una ficha abierta sigue siendo válida.
    else if (meta.uid === uid && data.version === meta.v) return status('Sincronizado');
    // Primera entrada en este dispositivo: se guarda una copia de lo que hubiera en modo local.
    if (!meta.v && ['products', 'entries', 'orders', 'clients'].some(k => db[k]?.length))
      download('shopic-datos-locales.json', JSON.stringify(db));
    if ($('#dlg').open) { $('#dlg').close(); alert('Los datos han cambiado. Vuelve a abrir la ficha.'); }
    adopt(data);
  }
  async function push() {
    if (!meta.v) return pull();
    const sent = changes;
    const { data, error } = await sb.from('estado').update({ data: db, version: meta.v + 1 })
      .eq('user_id', uid).eq('version', meta.v).select('version');
    if (error) throw error;
    if (!data.length) return pull();
    meta = { uid, v: data[0].version, dirty: changes !== sent }; keep();
    status(meta.dirty ? 'Guardando…' : 'Sincronizado');
  }
  save = () => {
    localSave(); changes++; meta.dirty = true; keep(); status('Guardando…');
    sync(() => meta.dirty && push());
  };

  async function enter(session) {
    uid = session.user.id;
    if (meta.uid && meta.uid !== uid) { db.products = []; db.entries = []; db.orders = []; db.prices = []; db.clients = []; db.suppliers = []; db.modelPhotos = {}; meta = {}; localSave(); render(); }
    await sync(pull); gate.remove();
  }
  const credentials = f => { const u = f.get('user').trim().toLowerCase(); return { email: u.includes('@') ? u : u + '@shopic.example', password: f.get('password') }; };
  function login() {
    gate.innerHTML = '<form><h2>SHOPIC</h2><input name="user" placeholder="Usuario" autocomplete="username" autocapitalize="none" required><input name="password" type="password" placeholder="Contraseña" autocomplete="current-password" required><button type="submit">Entrar</button><p id="err"></p></form>';
    gate.firstChild.onsubmit = async ev => {
      ev.preventDefault(); ev.stopPropagation();
      const { data, error } = await sb.auth.signInWithPassword(credentials(new FormData(ev.target)));
      if (error) gate.querySelector('#err').textContent = 'No se ha podido entrar. Revisa los datos y la conexión.';
      else enter(data.session);
    };
  }
  sb.auth.getSession().then(({ data }) => data.session ? enter(data.session) : login());

  const settings = views.ajustes;
  views.ajustes = () => settings().replace('Los datos se guardan solo en este navegador. Haz copias con frecuencia.',
    'Datos sincronizados en la nube. Descarga además una copia cada semana.') +
    '<div class="card"><button data-cloud="copies">Ver copias automáticas</button> <button data-cloud="out">Cerrar sesión</button><div id="copies"></div></div>';
  document.addEventListener('click', async ev => {
    const d = ev.target.closest('button')?.dataset; if (!d) return;
    if (d.cloud === 'copies') {
      const { data } = await sb.from('copias').select('id,creada').order('id', { ascending: false }).limit(20);
      $('#copies').innerHTML = data?.length ? data.map(c => `<p>${new Date(c.creada).toLocaleString('es-ES')} <button data-copy="${c.id}">Restaurar</button></p>`).join('') : '<p>No hay copias disponibles</p>';
    }
    if (d.copy && confirm('¿Sustituir los datos actuales por esta copia?')) {
      const { data } = await sb.from('copias').select('data').eq('id', d.copy).single();
      if (data) { Object.assign(db, data.data); save(); render(); }
    }
    if (d.cloud === 'out') {
      await queue;
      if (meta.dirty) return alert('Hay cambios sin subir. Conéctate antes de salir.');
      await sb.auth.signOut(); localStorage.removeItem(KEY); localStorage.removeItem(META); location.reload();
    }
  });
  addEventListener('online', () => sync(pull));
  document.addEventListener('visibilitychange', () => !document.hidden && uid && sync(pull));
})();
