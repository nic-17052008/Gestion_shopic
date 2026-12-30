// Entrada rápida de piezas: recuerda modelo, proveedor, cuenta y último coste de cada pieza.
const prefs = () => db.prefs ||= {};
// Busca por pieza y modelo, para que renombrar un producto no cree otro. El nombre queda como segunda opción.
function findPart(part, model) {
  const same = db.products.filter(p => p.part === part && p.model === model);
  return same.find(p => !p.archived) || same[0] || db.products.find(p => p.name === `${part} ${model}`);
}
function quickRows(model) {
  return Object.entries(PARTS).map(([part, icon]) => {
    const p = findPart(part, model);
    return `<div class="qline" data-part="${part}"><span>${icon} ${part}<small>${p ? ` · tienes ${stock(p.id).q}` : ''}</small></span>
      <div class="step"><button type="button" data-q="-1" aria-label="Quitar ${part}">−</button><input class="qq" type="number" min="0" value="0" aria-label="Unidades de ${part}"><button type="button" data-q="1" aria-label="Añadir ${part}">+</button></div>
      <input class="qc" type="number" min="0" step="0.01" placeholder="€ / ud." aria-label="Coste por unidad de ${part}" value="${p?.lastCost ? p.lastCost / 100 : ''}"></div>`;
  }).join('');
}
catalog = () => {
  const f = prefs(), model = f.model || 'iPhone 13';
  const opts = (list, chosen) => list.map(([v, t]) => `<option value="${v}" ${v === chosen ? 'selected' : ''}>${t}</option>`).join('');
  $('#dlg').classList.add('big');
  $('#dlg').innerHTML = `<div class="dhead">⚡</div><h3>Añadir piezas</h3><label>Modelo<select id="qm">${opts(MODELS.slice(0, -1).map(m => [m, m]), model)}</select></label>
    <label>Cómo entran<select id="qa">${opts([...[...ACCOUNTS].reverse().map(([v, t]) => [v, 'Compradas · pagadas desde ' + t]), ['tenia', 'Ya las tenía (no sale dinero)']], f.account || 'banco')}</select></label>
    <label>Proveedor<input id="qs" value="${esc(f.supplier || '')}"></label><div id="qrows">${quickRows(model)}</div><p class="total" id="qt">0 piezas · ${eur(0)}</p>
    <button type="button" data-q="save">Guardar en stock</button><button data-act="close">Cerrar</button>`;
  $('#qm').dataset.model = model;
  if (!$('#dlg').open) $('#dlg').showModal();
};
const quickLines = () => [...document.querySelectorAll('.qline')].map(l => ({ part: l.dataset.part, qty: Number(l.querySelector('.qq').value), cost: cents(l.querySelector('.qc').value || 0) })).filter(l => l.qty);
const quickTotal = () => { const l = quickLines(); $('#qt').textContent = `${l.reduce((t, x) => t + x.qty, 0)} piezas · ${eur(l.reduce((t, x) => t + x.qty * x.cost, 0))}`; };
document.addEventListener('change', ev => {
  const m = ev.target;
  if (m.id !== 'qm') return;
  if (quickLines().length && !confirm('Se borrarán las cantidades que has marcado. ¿Cambiar de modelo?')) { m.value = m.dataset.model; return; }
  m.dataset.model = m.value; $('#qrows').innerHTML = quickRows(m.value); quickTotal();
});
document.addEventListener('input', ev => { if (ev.target.matches('.qq, .qc')) quickTotal(); });
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-q]'); if (!b) return;
  if (b.dataset.q !== 'save') {
    const q = b.parentNode.querySelector('input'); q.value = Math.max(0, Number(q.value) + Number(b.dataset.q)); return quickTotal();
  }
  const lines = quickLines(), model = $('#qm').value, how = $('#qa').value, supplier = $('#qs').value.trim(), date = iso(new Date());
  if (!lines.length) return alert('Pulsa + en las piezas que quieras añadir');
  // Se revisa todo antes de guardar.
  if (lines.some(l => !Number.isInteger(l.qty) || l.qty < 1 || l.cost < 0 || (how !== 'tenia' && !l.cost))) return alert('Revisa las unidades y pon cuánto cuesta cada pieza comprada');
  Object.assign(prefs(), { model, account: how, supplier });
  for (const l of lines) {
    let p = findPart(l.part, model);
    if (!p) db.products.push(p = { id: crypto.randomUUID(), name: `${l.part} ${model}`, ref: 'Pieza', cat: 'Repuesto', part: l.part, model, price: 0, min: -1 });
    p.archived = false; if (l.cost) p.lastCost = l.cost;
    const value = l.qty * l.cost, name = p.name;
    if (how === 'tenia') { db.entries.push({ id: crypto.randomUUID(), type: 'inicial', date, concept: 'Stock inicial: ' + name, lines: value ? [['inventario', value], ['capital', -value]] : [], stock: [{ p: p.id, q: l.qty, v: value }] }); save(); }
    else post('compra', { date, account: how, product: p.id, qty: l.qty, amount: value / 100, concept: `Compra${supplier ? ' a ' + supplier : ''}: ${name}` });
  }
  openGroups.add(model); $('#dlg').close(); location.hash = 'inventario'; render();
});
