const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eur = c => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const PERIODS = ['Diario', 'Semanal', 'Mensual', 'Trimestral', 'Anual'];
let period = 'Mensual';

function range(back) {
  const t = new Date(), y = t.getFullYear(), m = t.getMonth(), d = t.getDate(), w = d - (t.getDay() + 6) % 7;
  const f = { Diario: i => new Date(y, m, d - i), Semanal: i => new Date(y, m, w - 7 * i),
    Mensual: i => new Date(y, m - i, 1), Trimestral: i => new Date(y, m - m % 3 - 3 * i, 1), Anual: i => new Date(y - i, 0, 1) }[period];
  const end = f(back - 1); end.setDate(end.getDate() - 1);
  return [iso(f(back)), iso(end)];
}
function result(back) {
  const r = range(back), b = a => balance(a, ...r);
  const sales = -b('ventas') - b('reparaciones') - b('otros'), cost = b('coste'), exp = b('gastos');
  return { sales, cost, exp, net: sales - cost - exp, from: r[0] };
}
const card = (t, v, s = '') => `<div class="card">${t}<strong>${v}</strong><small>${s}</small></div>`;
const table = (head, rows) => `<div class="card wrap"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('') || '<tr><td>Sin datos todavía</td></tr>'}</table></div>`;

const views = {
  dashboard() {
    const c = result(0), p = result(1), prev = v => 'Anterior: ' + eur(v);
    const hist = [5, 4, 3, 2, 1, 0].map(result), max = Math.max(1, ...hist.map(h => h.sales));
    return PERIODS.map(x => `<button data-period="${x}" class="${x === period ? 'on' : ''}">${x}</button> `).join('') +
      '<div class="grid">' + card('Ingresos', eur(c.sales), prev(p.sales)) + card('Costes directos', eur(c.cost), prev(p.cost)) +
      card('Gastos operativos', eur(c.exp), prev(p.exp)) + card('Beneficio', eur(c.net), prev(p.net)) +
      card('Caja', eur(balance('caja'))) + card('Banco', eur(balance('banco'))) +
      card('Liquidez', eur(balance('caja') + balance('banco'))) + card('Inventario', eur(balance('inventario'))) + '</div>' +
      '<div class="card">Evolución de ingresos<div class="bars">' + hist.map(h =>
        `<div>${eur(h.sales)}<i style="height:${Math.max(0, h.sales) / max * 100}px"></i>${h.from.slice(2)}</div>`).join('') + '</div></div>';
  },
  movimientos() {
    return table(['Fecha', 'Tipo', 'Concepto', 'Importe', ''], [...db.entries].reverse().map(e =>
      `<tr><td>${e.date}</td><td>${e.type}</td><td>${esc(e.concept)}</td><td>${eur(e.lines.reduce((s, l) => s + Math.max(0, l[1]), 0))}</td><td>${
        e.voids || db.entries.some(x => x.voids === e.id) ? 'Anulado' : `<button data-void="${e.id}">Anular</button>`}</td></tr>`));
  },
  inventario() {
    return table(['Producto', 'Referencia', 'Unidades', 'Mínimo', 'PVP', 'Valor'], db.products.map(p => {
      const s = stock(p.id);
      return `<tr class="${s.q <= p.min ? 'low' : ''}"><td>${esc(p.name)}</td><td>${esc(p.ref)}</td><td>${s.q}${s.q <= p.min ? ' (bajo)' : ''}</td><td>${p.min}</td><td>${eur(p.price)}</td><td>${eur(s.v)}</td></tr>`;
    }));
  },
  ajustes: () => `<div class="card"><p>Los datos se guardan solo en este navegador. Haz copias con frecuencia.</p>
    <button data-act="backup">Descargar copia</button> <button data-act="csv">Exportar CSV (Excel)</button>
    <p>Restaurar copia: <input type="file" id="restore" accept=".json"></p></div>`
};
const render = () => $('#view').innerHTML = (views[location.hash.slice(1)] || views.dashboard)();

const OPS = { ingreso: 'Nuevo ingreso', gasto: 'Nuevo gasto', venta: 'Nueva venta', compra: 'Nueva compra', reparacion: 'Reparación cobrada',
  producto: 'Nuevo producto', transferencia: 'Transferencia', aportacion: 'Aportación de capital', retirada: 'Retirada' };
const field = (label, name, attrs = 'required') => `<label>${label}<input name="${name}" ${attrs}></label>`;
const select = (label, name, opts) => `<label>${label}<select name="${name}">${opts.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>`;
const money = 'type="number" step="0.01" min="0.01" required';
const ACCOUNTS = [['caja', 'Caja (efectivo)'], ['banco', 'Banco']];

function form(type) {
  const prods = db.products.map(p => [p.id, `${p.name} (${stock(p.id).q})`]);
  let h;
  if (type === 'producto') h = field('Nombre', 'name') + field('Referencia', 'ref') + field('Categoría', 'cat') + field('Proveedor', 'supplier', '') +
    field('Precio de venta (€)', 'price', money) + field('Stock mínimo', 'min', 'type="number" min="0" value="1"');
  else {
    h = field('Fecha', 'date', `type="date" value="${iso(new Date())}" required`) + select(type === 'transferencia' ? 'Desde' : 'Cuenta', 'account', ACCOUNTS);
    if (type === 'transferencia') h += select('Hacia', 'to', [...ACCOUNTS].reverse());
    if (type === 'reparacion') h += field('Cliente', 'client') + field('Modelo de iPhone', 'model') + select('Pieza del inventario', 'product', [['', 'Ninguna'], ...prods]) +
      field('Unidades de la pieza', 'qty', 'type="number" min="1" value="1"') + field('Otros costes (€)', 'other', 'type="number" step="0.01" min="0"');
    if (type === 'venta' || type === 'compra') h += select('Producto', 'product', prods) + field('Unidades', 'qty', 'type="number" min="1" value="1" required');
    h += field(type === 'reparacion' ? 'Precio cobrado (€)' : 'Importe total (€)', 'amount', money) + field('Concepto', 'concept');
  }
  $('#dlg').innerHTML = `<form data-type="${type}"><h3>${OPS[type]}</h3>${h}<button type="submit">Guardar</button><button type="button" data-act="close">Cancelar</button></form>`;
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click();
}
document.addEventListener('click', ev => {
  const t = ev.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (t.id === 'new') { $('#dlg').innerHTML = Object.entries(OPS).map(([k, v]) => `<button data-op="${k}">${v}</button>`).join('') + '<button data-act="close">Cerrar</button>'; $('#dlg').showModal(); }
  if (d.op) form(d.op);
  if (d.act === 'close') $('#dlg').close();
  if (d.period) { period = d.period; render(); }
  if (d.void && confirm('¿Anular este movimiento?')) try { voidEntry(d.void); render(); } catch (e) { alert(e.message); }
  if (d.act === 'backup') download(`shopic-${iso(new Date())}.json`, JSON.stringify(db));
  if (d.act === 'csv') download('shopic.csv', '\ufeffFecha;Tipo;Concepto;Cuenta;Importe\n' + db.entries.flatMap(e => e.lines.map(([a, x]) =>
    [e.date, e.type, `"${e.concept.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`, a, (x / 100).toFixed(2).replace('.', ',')].join(';'))).join('\n'));
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const type = ev.target.dataset.type, d = Object.fromEntries(new FormData(ev.target));
  try {
    if ((type === 'venta' || type === 'compra') && !d.product) throw Error('Crea primero un producto');
    if (type === 'producto') { db.products.push({ ...d, id: crypto.randomUUID(), price: cents(d.price), min: Number(d.min) }); save(); }
    else post(type, d);
    $('#dlg').close(); render();
  } catch (e) { alert(e.message); }
});
document.addEventListener('change', async ev => {
  if (ev.target.id !== 'restore') return;
  try {
    const x = JSON.parse(await ev.target.files[0].text());
    if (!Array.isArray(x.entries) || !Array.isArray(x.products)) throw Error();
    if (confirm('Esto sustituye los datos actuales. ¿Continuar?')) { Object.assign(db, x); save(); render(); }
  } catch { alert('Copia no válida'); }
});
addEventListener('hashchange', render); render();
