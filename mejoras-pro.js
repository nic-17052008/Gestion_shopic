// Mejoras SHOPIC: alertas de taller y registro de actividad.
// Se carga después de los módulos actuales y antes de cloud.js.
(() => {
  const ensure = () => {
    db.activity ||= [];
    db.orders ||= [];
    db.products ||= [];
    db.entries ||= [];
  };
  ensure();

  const labelOrder = o => `${o.model || 'Dispositivo'} · ${o.client || 'Sin cliente'}`;
  const snapshot = () => {
    ensure();
    const out = {};
    for (const [kind, list] of [['reparación', db.orders], ['producto', db.products], ['movimiento', db.entries]]) {
      out[kind] = new Map(list.filter(x => x && x.id).map(x => [x.id, JSON.stringify(x)]));
    }
    return out;
  };
  let previous = snapshot();

  const record = (kind, action, detail) => ({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    kind, action, detail: String(detail || '').slice(0, 180)
  });

  const baseSave = save;
  save = () => {
    ensure();
    const next = snapshot();
    const events = [];
    for (const kind of Object.keys(next)) {
      const before = previous[kind] || new Map();
      const after = next[kind];
      for (const [id, value] of after) {
        if (!before.has(id)) {
          const item = (kind === 'reparación' ? db.orders : kind === 'producto' ? db.products : db.entries).find(x => x.id === id);
          const detail = kind === 'reparación' ? labelOrder(item) :
            kind === 'producto' ? item?.name || 'Producto' :
            `${item?.type || 'Movimiento'} · ${item?.concept || ''}`;
          events.push(record(kind, 'creado', detail));
        } else if (before.get(id) !== value) {
          const item = (kind === 'reparación' ? db.orders : kind === 'producto' ? db.products : db.entries).find(x => x.id === id);
          const detail = kind === 'reparación' ? labelOrder(item) :
            kind === 'producto' ? item?.name || 'Producto' :
            `${item?.type || 'Movimiento'} · ${item?.concept || ''}`;
          events.push(record(kind, 'modificado', detail));
        }
      }
      for (const id of before.keys()) {
        if (!after.has(id)) events.push(record(kind, 'eliminado', `${kind} ${id.slice(0, 8)}`));
      }
    }
    if (events.length) db.activity = [...events, ...db.activity].slice(0, 300);
    previous = next;
    baseSave();
  };

  const daysOpen = o => {
    const start = new Date(`${o.date}T12:00:00`);
    if (Number.isNaN(start.getTime())) return 0;
    return Math.max(0, Math.floor((Date.now() - start.getTime()) / 86400000));
  };
  const openOrders = () => db.orders.filter(o => o.state !== 'cerrado');
  const lateOrders = () => openOrders().filter(o => daysOpen(o) >= 5)
    .sort((a, b) => daysOpen(b) - daysOpen(a));

  const money = c => typeof eur === 'function' ? eur(c || 0) : `${((c || 0) / 100).toFixed(2)} €`;
  const safe = s => typeof esc === 'function' ? esc(s) : String(s ?? '');

  const oldDashboard = views.dashboard;
  views.dashboard = () => {
    const original = oldDashboard();
    const late = lateOrders();
    const waiting = openOrders().length;
    const alertHtml = `<section class="shopic-insights">
      <div class="shopic-insight-head"><h3>Seguimiento del taller</h3><a href="#actividad">Ver actividad →</a></div>
      <div class="shopic-insight-stats">
        <div class="card"><small>Reparaciones abiertas</small><strong>${waiting}</strong></div>
        <div class="card ${late.length ? 'shopic-alert' : ''}"><small>Con 5 días o más</small><strong>${late.length}</strong></div>
      </div>
      ${late.length ? `<div class="shopic-late-list"><b>Conviene revisar estas órdenes</b>${late.slice(0, 5).map(o =>
        `<div class="shopic-late-row"><span>${safe(labelOrder(o))}<small>${safe(o.fault || 'Sin descripción')} · ${safe(o.date || '')}</small></span><b>${daysOpen(o)} días</b></div>`
      ).join('')}</div>` : '<p class="shopic-ok">No hay reparaciones abiertas con 5 días o más.</p>'}
      <div class="shopic-activity-preview"><b>Últimos cambios</b>${(db.activity || []).slice(0, 5).map(a =>
        `<div><span>${safe(a.kind)} ${safe(a.action)}</span><small>${safe(a.detail)} · ${new Date(a.at).toLocaleString('es-ES')}</small></div>`
      ).join('') || '<small>Aún no hay actividad registrada desde que se instaló esta mejora.</small>'}
      <a href="#actividad">Abrir historial completo →</a></div>
    </section>`;
    return original + alertHtml;
  };

  views.actividad = () => {
    const rows = (db.activity || []).map(a => `<tr><td>${new Date(a.at).toLocaleString('es-ES')}</td><td>${safe(a.kind)}</td><td>${safe(a.action)}</td><td>${safe(a.detail)}</td></tr>`);
    return `<div class="shopic-insights"><div class="shopic-insight-head"><h2>Historial de actividad</h2><a href="#dashboard">← Volver al inicio</a></div>
      <p class="card">SHOPIC registra altas, modificaciones y eliminaciones detectadas al guardar reparaciones, productos y movimientos. Se conservan los últimos 300 eventos.</p>
      <div class="card wrap"><table><thead><tr><th>Fecha</th><th>Área</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>${rows.join('') || '<tr><td colspan="4">Todavía no hay actividad.</td></tr>'}</tbody></table></div></div>`;
  };
  const nav = document.querySelector('nav');
  if (nav && !nav.querySelector('[href="#actividad"]')) {
    const a = document.createElement('a');
    a.href = '#actividad'; a.textContent = 'Actividad';
    nav.appendChild(a);
  }
})();
