// Señales, edición, resguardo, garantías, IMEI, retrasos y buscador del taller.
function entry(type, date, concept, debit, credit, n, order) {
  db.entries.push({ id: crypto.randomUUID(), type, date, concept, lines: [[debit, n], [credit, -n]], ...(order && { order }) });
}
const days = from => Math.floor((new Date(iso(new Date())) - new Date(from)) / 864e5);
const checkImei = v => { if (v && !/^\d{15}$/.test(v)) throw Error('El IMEI debe tener 15 números (o déjalo vacío)'); };
const btnCard = (act, o, text) => `<button data-x="${act}" data-id="${o.id}">${text}</button>`;

function extra(o) {
  let h = o.imei ? `<small>IMEI ${esc(o.imei)}<br></small>` : '';
  if (o.deposit && o.state !== 'cerrado') h += `<small>Señal ${eur(o.deposit)}${o.total ? ' · Falta ' + eur(o.total - o.deposit) : ''}<br></small>`;
  if (o.state === 'taller' && days(o.date) > (db.delay || 7)) h += `<small class="late">⏰ ${days(o.date)} días en el taller<br></small>`;
  if (o.state === 'cerrado' && o.delivered && db.warranty) {
    const end = new Date(o.delivered); end.setDate(end.getDate() + db.warranty);
    h += days(iso(end)) <= 0 ? `<small>🛡️ En garantía hasta ${iso(end)}<br></small>` : '<small>Garantía vencida<br></small>';
  }
  return h + (o.state === 'cerrado' ? '' : btnCard('edit', o, '✏️ Editar / señal')) + btnCard('print', o, '🖨️ Resguardo');
}

const formBeforeExtras = form;
form = type => {
  formBeforeExtras(type);
  if (type !== 'reparacion') return;
  $('#dlg button[type=submit]').insertAdjacentHTML('beforebegin', field('IMEI (opcional, 15 números)', 'imei', 'inputmode="numeric"') + field('Estado al entrar (golpes, arañazos…)', 'notes', '') +
    field('Señal recibida (€)', 'dep', 'type="number" min="0" step="0.01"') + select('La señal entra en', 'depacc', ACCOUNTS));
  enhance();
};
const postBeforeExtras = post;
post = (type, d) => {
  if (type !== 'orden') return postBeforeExtras(type, d);
  checkImei(d.imei);
  postBeforeExtras(type, d);
  const o = orders().at(-1); o.deposit = cents(d.dep || 0);
  if (o.deposit) entry('señal', d.date, 'Señal: ' + o.client, d.depacc, 'anticipos', o.deposit, o.id);
  save();
};

let editing;
function editDialog(o) {
  editing = o;
  const inp = (label, id, v, t = 'text') => `<label>${label}<input id="${id}" type="${t}" value="${esc(v ?? '')}"></label>`;
  const faults = o.fault.split(' + ');
  $('#dlg').classList.add('big');
  $('#dlg').innerHTML = `<h3>Editar reparación</h3>${inp('Cliente', 'ec', o.client)}${inp('Modelo', 'em', o.model)}${inp('Color', 'eco', o.color)}${inp('Capacidad', 'eca', o.capacity)}${inp('IMEI', 'ei', o.imei)}${inp('Estado al entrar', 'en', o.notes)}
    <fieldset><legend>Averías</legend><div class="chips">${FAULTS.map(f => `<label><input type="checkbox" class="ef" value="${f}" ${faults.includes(f) ? 'checked' : ''}><span>${ICON[f]} ${f}</span></label>`).join('')}</div></fieldset>
    ${inp('Añadir señal (€)', 'ed', '', 'number')}${select('Cuenta de la señal', 'xacc', ACCOUNTS)}
    <button type="button" data-x="save">Guardar cambios</button>${o.deposit ? `<button type="button" data-x="refund">Devolver señal (${eur(o.deposit)})</button>` : ''}<button data-act="close">Cerrar</button>`;
  enhance(); if (!$('#dlg').open) $('#dlg').showModal();
}
function receipt(o) {
  let p = $('#print'); if (!p) { p = document.body.appendChild(document.createElement('div')); p.id = 'print'; }
  const row = (k, v) => `<p><b>${k}:</b> ${esc(v || '—')}</p>`;
  p.innerHTML = `<h2>SHOPIC · Resguardo ${o.id.slice(0, 6).toUpperCase()}</h2>${row('Fecha de entrada', o.date)}${row('Cliente', o.client)}${row('Teléfono', findClient(o.client)?.phone)}
    ${row('Equipo', name(o))}${row('IMEI', o.imei)}${row('Avería', o.fault)}${row('Estado al entrar', o.notes)}
    ${row('Presupuesto', o.total ? eur(o.total) : 'Pendiente')}${row('Entregado a cuenta', eur(o.deposit || 0))}${db.warranty ? row('Garantía de la reparación', db.warranty + ' días') : ''}
    ${window.checkRows?.(o) || ''}<p>Este documento no es una factura.</p><br><p>Firma del cliente: ______________________</p>`;
  print();
}
document.addEventListener('click', ev => {
  const d = ev.target.closest('[data-x]')?.dataset; if (!d) return;
  const o = d.id ? orders().find(x => x.id === d.id) : editing, date = iso(new Date());
  try {
    if (d.x === 'edit') return editDialog(o);
    if (d.x === 'print') return receipt(o);
    const acc = $('#dlg [name=xacc]:checked').value;
    if (d.x === 'refund') { entry('señal devuelta', date, 'Devolución señal: ' + o.client, 'anticipos', acc, o.deposit, o.id); o.deposit = 0; }
    if (d.x === 'save') {
      const v = id => $('#' + id).value.trim(), fault = [...document.querySelectorAll('.ef:checked')].map(i => i.value).join(' + '), add = cents(v('ed') || 0);
      if (!fault || !v('ec') || !v('em')) throw Error('Faltan cliente, modelo o avería');
      checkImei(v('ei'));
      if (add < 0) throw Error('La señal no puede ser negativa');
      const again = o.state !== 'taller' && fault !== o.fault;
      Object.assign(o, { client: v('ec'), model: v('em'), color: v('eco'), capacity: v('eca'), imei: v('ei'), notes: v('en'), fault });
      if (again) { o.state = 'taller'; o.total = 0; alert('Han cambiado las averías: vuelve a hacer el presupuesto.'); }
      if (add) { o.deposit = (o.deposit || 0) + add; entry('señal', date, 'Señal: ' + o.client, acc, 'anticipos', add, o.id); }
    }
    save(); $('#dlg').close(); render();
  } catch (e) { alert(e.message); }
});

const boardBefore = views.taller;
views.taller = () => '<input id="findt" placeholder="Buscar por cliente, modelo o IMEI">' + boardBefore();
document.addEventListener('input', ev => {
  if (ev.target.id !== 'findt') return;
  const q = ev.target.value.toLowerCase();
  document.querySelectorAll('.col .card').forEach(c => c.hidden = !c.textContent.toLowerCase().includes(q));
});
const settings4 = views.ajustes;
views.ajustes = () => settings4() + `<div class="card"><b>Taller</b><label>Días de garantía<input type="number" min="0" id="wd" value="${db.warranty || ''}"></label><label>Avisar de retraso tras (días)<input type="number" min="1" id="dd" value="${db.delay || 7}"></label></div>`;
document.addEventListener('change', ev => {
  if (ev.target.id !== 'wd' && ev.target.id !== 'dd') return;
  db[ev.target.id === 'wd' ? 'warranty' : 'delay'] = Math.max(0, Math.round(Number(ev.target.value) || 0)); save();
});
render();

// Piezas del stock: se reservan al presupuestar y se descuentan al cobrar o al pasar al equipo.
const pending = o => o.partsUsed ? [] : o.parts || [];
const free = (id, except) => stock(id).q - orders().filter(o => o !== except && o.state !== 'cerrado').flatMap(pending).filter(p => p === id).length;
function partPicker(i) {
  const list = db.products.filter(p => p.ref !== 'Usado' && (!p.model || p.model === job.model) && free(p.id, job) > 0);
  if (!list.length) return '<small>No hay piezas en stock. Añádelas con «Nueva compra».</small>';
  return `<label>Pieza del stock<select name="part_${i}"><option value="">Ninguna</option>${list.map(p => `<option value="${p.id}">${esc(p.name)} (${free(p.id, job)})</option>`).join('')}</select></label>`;
}
function reserve(o) {
  const ids = [...document.querySelectorAll('#dlg [name^=part_]:checked')].map(x => x.value).filter(Boolean);
  for (const id of ids) if (ids.filter(x => x === id).length > free(id, o)) throw Error('No quedan unidades de esa pieza');
  o.parts = ids; o.partsUsed = false;
}
// Se llama antes de registrar nada: si falta stock, no se guarda ningún movimiento.
function takeParts(o) {
  const count = {};
  for (const id of pending(o)) count[id] = (count[id] || 0) + 1;
  return Object.entries(count).map(([id, n]) => take(id, n));
}
function useParts(o, used, date, device) {
  if (!used.length) return;
  const cost = -used.reduce((t, s) => t + s.v, 0);
  db.entries.push({ id: crypto.randomUUID(), type: 'piezas', date, concept: 'Piezas: ' + o.client + ' · ' + o.model,
    lines: device ? [] : [['coste', cost], ['inventario', -cost]], stock: device ? [...used, { p: device, q: 0, v: cost }] : used });
  o.partsUsed = true; save();
}
document.addEventListener('change', ev => {
  if (!ev.target.name?.startsWith('part_')) return;
  const p = db.products.find(x => x.id === ev.target.value), field = $('#p' + ev.target.name.slice(5));
  field.value = p ? p.price / 100 : ''; field.dispatchEvent(new Event('input', { bubbles: true }));
});
