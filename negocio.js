// Revisión de entrada, ¿compensa comprar? y lo que más dinero deja.
const CHECKS = ['Enciende', 'Pantalla', 'Táctil', 'Face ID / Touch ID', 'Cámara trasera', 'Cámara frontal', 'Carga', 'Altavoz', 'Micrófono', 'Botones', 'Wifi / Bluetooth', 'Cobertura'];
const MARKS = ['➖ Sin probar', '✅ Funciona', '❌ Falla'];
const formBeforeCheck = form;
form = type => {
  formBeforeCheck(type);
  if (type !== 'reparacion') return;
  $('#dlg button[type=submit]').insertAdjacentHTML('beforebegin', `<details><summary>📋 Revisión de entrada</summary><p><small>Toca una vez si funciona y dos si falla.</small></p><div class="chips">${CHECKS.map((c, i) => `<button type="button" data-chk="0" data-i="${i}">${c}: ${MARKS[0]}</button>`).join('')}</div><input type="hidden" name="check" value="${'0'.repeat(CHECKS.length)}"></details>`);
};
window.checkRows = o => /[12]/.test(o.check || '') ? `<p><b>Revisión de entrada:</b><br>${CHECKS.map((c, i) => `${c}: ${MARKS[o.check[i] || 0]}`).join('<br>')}</p>` : '';

const homeBefore2 = views.dashboard;
views.dashboard = () => homeBefore2().replace('<div class="tiles big-tiles">', '<div class="tiles big-tiles"><button data-n="worth">💡 ¿Compensa comprar?</button><button data-n="rank">🏆 Lo que más deja</button>');

const amount = (label, id) => `<label>${label}<input type="number" min="0" step="0.01" id="${id}"></label>`;
const unitCost = (part, model) => { const p = findPart(part, model); if (!p) return 0; const s = stock(p.id); return s.q ? s.v / s.q : p.lastCost || 0; };
function worth() {
  openBox(`<div class="dhead">💡</div><h3>¿Compensa comprar este iPhone?</h3><label>Modelo<select id="wm">${MODELS.slice(0, -1).map(m => `<option>${m}</option>`).join('')}</select></label>${amount('Lo que te piden (€)', 'wa')}
    <p>Piezas que necesita:</p><div class="chips">${FAULTS.slice(0, -1).map(f => `<label><input type="checkbox" class="wf" value="${f}"><span>${ICON[f]} ${f}</span></label>`).join('')}</div>
    ${amount('Coste de las piezas (€)', 'wp')}<small id="wn"></small>${amount('Otros gastos: envío, comisiones… (€)', 'wo')}${amount('Precio al que lo venderías (€)', 'ws')}${amount('Quiero ganar al menos (€)', 'wg')}<p class="total" id="wr">—</p><p id="wx"></p>`);
}
function worthParts() {
  const picked = [...document.querySelectorAll('.wf:checked')].map(c => c.value), model = $('#wm').value;
  const costs = picked.map(f => unitCost(f, model));
  $('#wp').value = costs.reduce((a, b) => a + b, 0) ? Math.round(costs.reduce((a, b) => a + b, 0)) / 100 : '';
  const unknown = picked.filter((f, i) => !costs[i]);
  $('#wn').textContent = unknown.length ? `No sé cuánto te cuesta: ${unknown.join(', ')}. Súmalo a mano.` : '';
  worthResult();
}
function worthResult() {
  const n = id => cents($('#' + id).value || 0);
  if (!n('wa') || !n('ws')) { $('#wr').textContent = '—'; return $('#wx').textContent = 'Pon lo que te piden y el precio de venta.'; }
  const costs = n('wp') + n('wo'), gain = n('ws') - n('wa') - costs;
  $('#wr').textContent = `${gain >= 0 ? 'Ganas' : 'Pierdes'} ${eur(Math.abs(gain))}`;
  $('#wr').style.color = gain > 0 && gain >= n('wg') ? G : gain > 0 ? A : R;
  $('#wx').textContent = `Sobre lo invertido: ${Math.round(gain / (n('wa') + costs) * 100)} %. Para ganar ${eur(n('wg'))}, paga como mucho ${eur(Math.max(0, n('ws') - costs - n('wg')))}. Antes de impuestos.`;
}

let rankDays = 0;
function ranking() {
  const alive = db.entries.filter(e => !e.voids && !db.entries.some(x => x.voids === e.id));
  const sum = (e, acc) => e.lines.filter(l => l[0] === acc).reduce((t, l) => t + l[1], 0);
  const from = rankDays ? iso(new Date(Date.now() - rankDays * 864e5)) : '';
  const byFault = {}, byModel = {}, sold = {};
  const add = (map, key, gain) => { map[key] ||= [0, 0]; map[key][0]++; map[key][1] += gain; };
  for (const e of alive.filter(e => e.date >= from)) {
    const linked = e.group ? alive.filter(x => x !== e && x.group === e.group) : [];
    const cost = sum(e, 'coste') + linked.reduce((t, x) => t + sum(x, 'coste'), 0);
    if (e.type === 'reparacion') { const gain = -sum(e, 'reparaciones') - cost; add(byFault, e.device?.fault || 'Sin detalle', gain); add(byModel, e.device?.model || 'Sin detalle', gain); }
    if (e.type === 'venta') { const p = db.products.find(x => x.id === e.stock?.[0]?.p); if (p?.ref === 'Usado') add(sold, orders().find(o => o.productId === p.id)?.model || p.name, -sum(e, 'ventas') - sum(e, 'coste')); }
  }
  const block = (title, map) => {
    const list = Object.entries(map).sort((a, b) => b[1][1] - a[1][1]).slice(0, 6), max = Math.max(1, ...list.map(x => Math.abs(x[1][1])));
    return `<h4>${title}</h4>${list.map(([k, [n, v]]) => `<div>${esc(k)} · <b>${eur(v)}</b> <small>(${n}, media ${eur(Math.round(v / n))})</small><div class="meter"><i style="width:${Math.abs(v) / max * 100}%;background:${v < 0 ? R : G}"></i></div></div>`).join('') || '<small>Sin datos todavía</small>'}`;
  };
  openBox(`<div class="dhead">🏆</div><h3>Lo que más deja</h3><label>Periodo<select id="rp">${[[0, 'Todo'], [30, 'Últimos 30 días'], [90, 'Últimos 90 días']].map(([v, t]) => `<option value="${v}" ${v === rankDays ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${block('Reparaciones por avería', byFault)}${block('Reparaciones por modelo', byModel)}${block('iPhone vendidos', sold)}<p><small>Ganancia sin descontar gastos fijos ni impuestos.</small></p>`);
}
document.addEventListener('click', ev => {
  const chk = ev.target.closest('[data-chk]');
  if (chk) {
    const v = (Number(chk.dataset.chk) + 1) % 3, i = Number(chk.dataset.i), input = chk.form.elements.check;
    chk.dataset.chk = v; chk.textContent = `${CHECKS[i]}: ${MARKS[v]}`;
    input.value = input.value.slice(0, i) + v + input.value.slice(i + 1);
  }
  const act = ev.target.closest('[data-n]')?.dataset.n;
  if (act === 'worth') worth();
  if (act === 'rank') ranking();
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'wm' || ev.target.matches('.wf')) worthParts();
  if (ev.target.id === 'rp') { rankDays = Number(ev.target.value); ranking(); }
});
document.addEventListener('input', ev => { if (['wa', 'wp', 'wo', 'ws', 'wg'].includes(ev.target.id)) worthResult(); });
render();
