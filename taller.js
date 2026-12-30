// Taller: órdenes, presupuesto con tabla de precios, devolución o venta.
const orders = () => db.orders ||= [], prices = () => db.prices ||= [];
const STATES = { taller: '🔧 En reparación', devolver: '📱 Para devolver', venta: '🏷️ Para vender', cerrado: '✅ Cerradas' };
const name = o => `${o.model} ${o.capacity} ${o.color}`;
OPS.reparacion = 'Nueva reparación';

const visualForm = form;
form = type => {
  visualForm(type);
  if (type !== 'reparacion') return;
  const f = $('#dlg form'); f.dataset.type = 'orden'; f.querySelector('h3').textContent = 'Entrada al taller';
  for (const n of ['product', 'qty', 'other', 'amount', 'account']) f.elements[n].closest('label').remove();
};
const visualPost = post;
post = (type, d) => {
  if (type !== 'orden') return visualPost(type, d);
  orders().push({ ...d, id: crypto.randomUUID(), fault: d.concept, state: 'taller' }); save(); location.hash = 'taller';
};

views.taller = () => `<div class="tiles"><button data-op="reparacion">+ Nueva reparación</button></div><div class="board">${Object.entries(STATES).map(([k, title]) => {
  const list = orders().filter(o => o.state === k).reverse().slice(0, k === 'cerrado' ? 30 : 99);
  return `<div class="col"><h4>${title} (${list.length})</h4>${list.map(o => `<div class="card"><div class="job">${phone(o.color, o.model)}<div>${esc(name(o))}<br><small>${esc(o.client)} · ${esc(o.fault)} · ${o.date}</small></div></div>
    ${extra(o)}${k === 'cerrado' ? '' : `<button data-job="open" data-id="${o.id}">${{ taller: '✓ Reparación finalizada', devolver: 'Entregar y cobrar', venta: 'Ficha de venta' }[k]}</button>`}${k === 'devolver' ? waButton(o) : ''}<button data-job="del" data-id="${o.id}">🗑️ Eliminar</button></div>`).join('') || '<small>Nada aquí</small>'}</div>`;
}).join('')}</div>`;

const num = (label, id, v = '') => `<label>${label}<input type="number" min="0" step="0.01" id="${id}" value="${v}"></label>`;
const btn = (action, text) => `<button type="button" data-job="${action}">${text}</button>`;
const account = () => select('Cuenta', 'acc', ACCOUNTS);
const val = id => Number($('#' + id)?.value || 0);
let job;
const show = html => { $('#dlg').classList.add('big'); $('#dlg').innerHTML = `<h3>${esc(name(job))}</h3>${html}<button data-act="close">Cerrar</button>`; window.enhance?.(); if (!$('#dlg').open) $('#dlg').showModal(); };

function budget() {
  const faults = job.fault.split(' + '), find = f => prices().find(x => x.model === job.model && x.fault === f) || prices().find(x => x.model === '*' && x.fault === f) || tarifa(job.model, f);
  show(faults.map((f, i) => { const p = find(f); return `<fieldset><legend>${esc(f)}${p ? ' · de tu tabla' : ''}</legend>${num('Pieza (€)', 'p' + i, p?.part ? p.part / 100 : '')}${partPicker(i)}${num('Mano de obra (€)', 'l' + i, p ? p.labor / 100 : '')}</fieldset>`; }).join('') +
    num('Descuento pack sobre mano de obra (€)', 'disc', pack(faults.length)) + (faults.length > 1 ? '<small>Las combinaciones de tu tarifa admiten más descuento: puedes cambiarlo.</small>' : '') +
    `<p class="total" id="total">${eur(faults.reduce((t, f) => t + (find(f)?.part || 0) + (find(f)?.labor || 0), 0) - pack(faults.length) * 100)}</p>${num('Piezas compradas aparte, fuera del stock (€)', 'cost')}<small>Las que elijas del stock ya se cuentan solas.</small>${''}${btn('back', '📱 Listo para devolución al dueño')}${btn('sell', '🏷️ Listo para venta')}`);
}
const sum = () => { const add = k => [...document.querySelectorAll('#dlg input')].filter(x => new RegExp(`^${k}\\d+$`).test(x.id)).reduce((t, x) => t + cents(x.value || 0), 0); return add('p') + Math.max(0, add('l') - cents(val('disc'))); };
function deliver() {
  show(`<p class="total">${eur(job.total - (job.deposit || 0))}</p><p>Total ${eur(job.total)} · Señal ${eur(job.deposit || 0)}</p>${account()}${btn('charge', 'Cobrado y entregado')}`);
}
function sale() {
  const q = encodeURIComponent(`${job.model} ${job.capacity}`);
  const links = [['Wallapop', 'https://es.wallapop.com/search?keywords='], ['eBay (vendidos)', 'https://www.ebay.es/sch/i.html?LH_Sold=1&LH_Complete=1&_nkw='], ['Back Market', 'https://www.backmarket.es/es-es/search?q='], ['Milanuncios', 'https://www.milanuncios.com/anuncios/?s=']]
    .map(([n, u]) => `<a href="${u}${q}" target="_blank" rel="noopener">${n} ↗</a>`).join('');
  show(`<p>1. Mira precios de equipos parecidos:</p><p>${links}</p><p>2. Apunta los que veas:</p>${[1, 2, 3, 4].map(i => num('Precio ' + i + ' (€)', 'c' + i)).join('')}<div id="compare"></div>
    ${select('Estado estético', 'look', ['Como nuevo', 'Muy bueno', 'Bueno', 'Con marcas de uso'].map(x => [x, x]))}${num('Salud de batería (%)', 'batt')}
    <textarea id="desc" rows="7" aria-label="Descripción del anuncio"></textarea><fieldset><legend>Publicar en Wallapop</legend><label>Título<input id="title" value="${esc(name(job))}"></label>${btn('ctitle', '1. Copiar título')}${btn('copy', '2. Copiar descripción')}${btn('cprice', '3. Copiar precio')}
    <a class="wa" target="_blank" rel="noopener" href="https://es.wallapop.com/app/catalog/upload">4. Abrir Wallapop ↗</a></fieldset>${num('Precio de venta (€)', 'price', job.price || '')}
    ${account()}${job.productId ? btn('sold', 'Marcar como vendido') : num('Lo que pagaste por el iPhone, más piezas (€)', 'paid', '') + btn('stock', 'Guardar en stock')}`);
  describe();
}
function describe() {
  const l = $('[name=look]:checked').value, b = val('batt');
  $('#desc').value = `${job.model}${job.capacity ? ' de ' + job.capacity : ''}${job.color ? ', color ' + job.color.toLowerCase() : ''}.\nEstado estético: ${l.toLowerCase()}.${b ? `\nSalud de batería: ${b} %.` : ''}\n${job.fault ? `Revisado en taller. Reparación realizada: ${job.fault.toLowerCase()}.\n` : ''}Pregunta sin compromiso.`;
}
document.addEventListener('input', ev => {
  const id = ev.target.id;
  if (/^([pl]\d+|disc)$/.test(id)) $('#total').textContent = eur(sum());
  if (id === 'batt' || ev.target.name === 'look') describe();
  if (/^c\d$/.test(id)) {
    const v = [1, 2, 3, 4].map(i => val('c' + i)).filter(x => x > 0).sort((a, b) => a - b), n = v.length;
    if (!n) return $('#compare').innerHTML = '';
    const mid = (v[Math.floor((n - 1) / 2)] + v[Math.ceil((n - 1) / 2)]) / 2, rec = Math.round(mid / 5) * 5;
    $('#compare').innerHTML = `<p>Mínimo ${eur(v[0] * 100)} · Máximo ${eur(v[n - 1] * 100)}</p><p class="total">Sugerido: ${eur(rec * 100)}</p>`;
    $('#price').value = rec;
  }
});
document.addEventListener('click', ev => {
  const d = ev.target.closest('button, [data-job]')?.dataset; if (!d?.job) return;
  const acc = () => $('[name=acc]:checked').value, date = iso(new Date()), done = () => { save(); $('#dlg').close(); render(); };
  try {
    if (d.job === 'del') {
      const o = orders().find(x => x.id === d.id);
      if (o.deposit && o.state !== 'cerrado') throw Error('Devuelve antes la señal (botón Editar)');
      if (o.productId && stock(o.productId).q > 0) throw Error('Antes anula su compra en el apartado Dinero');
      if (!confirm(o.state === 'cerrado' ? 'Se quitará del Taller, pero el cobro o la venta seguirá en Dinero salvo que lo anules allí. ¿Eliminar?' : '¿Eliminar esta reparación?')) return;
      db.orders = orders().filter(x => x !== o); save(); return render();
    }
    if (d.job === 'open') { job = orders().find(o => o.id === d.id); return { taller: budget, devolver: deliver, venta: sale }[job.state](); }
    if (d.job === 'back' || d.job === 'sell') {
      const total = sum();
      if (d.job === 'back' && !total) throw Error('Indica el precio de la reparación');
      if (job.deposit && d.job === 'sell') throw Error('Devuelve antes la señal (botón Editar)');
      if (job.deposit > total) throw Error('El total es menor que la señal');
      if (job.own && d.job === 'back') throw Error('Este iPhone es tuyo: usa «Listo para venta»');
      if (val('cost') && document.querySelector('#dlg [name^=part_]:checked:not([value=""])') && !confirm(`Has elegido piezas del stock, que ya se cuentan solas. ¿Los ${eur(cents(val('cost')))} son de otras piezas compradas aparte?`)) return;
      reserve(job);
      Object.assign(job, { total, cost: val('cost'), state: d.job === 'back' ? 'devolver' : 'venta' }); save(); render();
      return d.job === 'back' ? $('#dlg').close() : sale();
    }
    if (d.job === 'charge') {
      const used = takeParts(job);
      post('reparacion', { date, account: acc(), client: job.client, model: job.model, capacity: job.capacity, color: job.color, concept: job.fault, photo: job.photo, amount: job.total / 100, other: job.cost });
      if (job.deposit) entry('señal aplicada', date, 'Señal descontada: ' + job.client, 'anticipos', acc(), job.deposit);
      useParts(job, used, date);
      job.delivered = date; job.state = 'cerrado'; done();
    }
    const source = { ctitle: '#title', copy: '#desc', cprice: '#price' }[d.job];
    if (source) {
      if (!$(source).value) throw Error('No hay nada que copiar todavía');
      navigator.clipboard.writeText($(source).value).then(() => ev.target.textContent = 'Copiado ✓', () => alert('No se ha podido copiar'));
    }
    if (d.job === 'stock') {
      const id = crypto.randomUUID(), used = takeParts(job); post('compra', { date, account: acc(), product: id, qty: 1, amount: val('paid'), concept: 'Compra para venta: ' + name(job) });
      db.products.push({ id, name: name(job), ref: 'Usado', min: -1, price: cents(val('price')) }); Object.assign(job, { productId: id, price: val('price') }); useParts(job, used, date, id); done();
    }
    if (d.job === 'sold') { const used = takeParts(job); if (used.length) useParts(job, used, date, job.productId); post('venta', { date, account: acc(), product: job.productId, qty: 1, amount: val('price'), concept: 'Venta: ' + name(job) }); job.delivered = date; job.state = 'cerrado'; done(); }
  } catch (e) { alert(e.message); }
});

const settings2 = views.ajustes;
views.ajustes = () => settings2() + `<div class="card"><b>Tabla de precios</b><p>Una línea por precio: Modelo;Avería;Pieza;Mano de obra. Usa * para cualquier modelo.</p>
  <textarea id="table" rows="8" placeholder="iPhone 13;Pantalla;precio pieza;precio mano de obra">${esc(prices().map(p => [p.model, p.fault, p.part / 100, p.labor / 100].join(';')).join('\n'))}</textarea><button data-job="prices">Guardar precios</button></div>`;
document.addEventListener('click', ev => {
  if (ev.target.dataset.job !== 'prices') return;
  const rows = $('#table').value.split('\n').filter(x => x.trim()).map(x => x.split(/[;\t]/).map(s => s.trim()));
  const list = rows.map(([model, fault, a, b]) => ({ model, fault, part: cents(String(a).replace(/[€\s]/g, '').replace(',', '.')), labor: cents(String(b).replace(/[€\s]/g, '').replace(',', '.')) }));
  const bad = list.findIndex(p => !p.fault || !(p.part >= 0) || !(p.labor >= 0));
  if (bad >= 0) return alert(`Revisa la línea ${bad + 1}`);
  db.prices = list; save(); alert(`${list.length} precios guardados`);
});
markNav(); render();
