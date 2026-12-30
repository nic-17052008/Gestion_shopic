// Capa visual: dashboard interactivo, inventario en tarjetas y buscador.
const METRICS = { sales: 'Ingresos', cost: 'Costes', exp: 'Gastos', net: 'Beneficio' };
let metric = 'sales', picked = 5;
const G = '#30D158', A = '#FF9F0A', R = '#FF453A';

function delta(now, before, lowerIsBetter) {
  if (!before) return 'Sin periodo anterior comparable';
  const p = (now - before) / Math.abs(before) * 100, good = lowerIsBetter ? p <= 0 : p >= 0;
  return `<span style="color:${good ? G : R}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(0)} %</span> vs. anterior`;
}
const light = (color, text) => `<p><span class="dot" style="background:${color}"></span>${text}</p>`;

views.dashboard = () => {
  const c = result(0), p = result(1), hist = [5, 4, 3, 2, 1, 0].map(result), sel = hist[picked];
  const max = Math.max(1, ...hist.map(h => Math.abs(h[metric])));
  const liquid = balance('caja') + balance('banco');
  const parts = [['Ventas', 'ventas', '#64D2FF'], ['Reparaciones', 'reparaciones', G], ['Otros', 'otros', A]]
    .map(([n, a, col]) => ({ n, col, v: Math.max(0, -balance(a, ...range(0))) }));
  const total = parts.reduce((s, x) => s + x.v, 0);
  let acc = 0;
  const donut = total ? parts.map(x => `${x.col} ${acc / total * 100}% ${(acc += x.v) / total * 100}%`).join(',') : '#2C2C2E 0 100%';
  const low = db.products.filter(x => stock(x.id).q <= x.min).length;
  return PERIODS.map(x => `<button data-period="${x}" class="${x === period ? 'on' : ''}">${x}</button> `).join('') +
    `<div class="tiles">${['venta', 'reparacion', 'gasto', 'compra'].map(k => `<button data-op="${k}">${OPS[k]}</button>`).join('')}</div>
    <div class="card hero">Beneficio del periodo<strong>${eur(c.net)}</strong>${delta(c.net, p.net)}</div>
    <div class="grid">${card('Ingresos', eur(c.sales), delta(c.sales, p.sales))}${card('Costes directos', eur(c.cost), delta(c.cost, p.cost, true))}
    ${card('Gastos', eur(c.exp), delta(c.exp, p.exp, true))}${card('Caja', eur(balance('caja')))}${card('Banco', eur(balance('banco')))}${card('Inventario', eur(balance('inventario')))}</div>
    <div class="card">${Object.entries(METRICS).map(([k, v]) => `<button data-metric="${k}" class="${k === metric ? 'on' : ''}">${v}</button> `).join('')}
    <div class="bars">${hist.map((h, i) => `<button data-bar="${i}" class="${i === picked ? 'sel' : ''}" aria-label="${h.from}: ${eur(h[metric])}"><i class="${h[metric] < 0 ? 'neg' : ''}" style="height:${Math.abs(h[metric]) / max * 100}px"></i>${h.from.slice(2)}</button>`).join('')}</div>
    <p><b>Desde ${sel.from}</b> · Ingresos ${eur(sel.sales)} · Costes ${eur(sel.cost)} · Gastos ${eur(sel.exp)} · Beneficio ${eur(sel.net)}</p></div>
    <div class="grid"><div class="card">Origen de los ingresos<div class="donut" style="background:conic-gradient(${donut})"></div>${parts.map(x => light(x.col, `${x.n}: ${eur(x.v)}`)).join('')}</div>
    <div class="card"><b>Salud de SHOPIC</b>${total || c.exp ? light(c.net >= 0 ? G : R, c.net >= 0 ? 'El periodo no tiene pérdidas' : 'El periodo está en pérdidas') : light(A, 'Aún no hay actividad en el periodo')}
    ${light(liquid > 0 ? G : R, `Liquidez: ${eur(liquid)}`)}${light(low ? A : G, low ? `${low} producto(s) con stock bajo` : 'Sin alertas de stock')}</div></div>`;
};
views.inventario = () => `<div class="tiles"><button data-op="producto">${OPS.producto}</button><button data-op="compra">${OPS.compra}</button></div><div class="grid">${db.products.map(p => {
  const s = stock(p.id), col = s.q === 0 ? R : s.q <= p.min ? A : G;
  return `<div class="card">${esc(p.name)}<small> · ${esc(p.ref)}</small><strong>${s.q} uds.</strong><div class="meter"><i style="width:${Math.min(100, s.q / Math.max(1, p.min * 3) * 100)}%;background:${col}"></i></div>
    <small>Mínimo ${Math.max(0, p.min)} · PVP ${eur(p.price)} · Valor ${eur(s.v)}</small></div>`;
}).join('') || '<div class="card">Sin productos todavía</div>'}</div>`;
const movements = views.movimientos;
views.movimientos = () => '<input id="search" placeholder="Buscar por fecha, tipo o concepto">' + movements();

function markNav() {
  const now = location.hash || '#dashboard';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === now));
}
document.addEventListener('click', ev => {
  const d = ev.target.closest('button')?.dataset; if (!d) return;
  if (d.op && !$('#dlg').open) $('#dlg').showModal();
  if (d.metric) { metric = d.metric; render(); }
  if (d.bar) { picked = Number(d.bar); render(); }
});
document.addEventListener('input', ev => {
  if (ev.target.id !== 'search') return;
  const q = ev.target.value.toLowerCase();
  document.querySelectorAll('#view tr').forEach((r, i) => r.hidden = i > 0 && !r.textContent.toLowerCase().includes(q));
});
addEventListener('hashchange', markNav); markNav(); render();
