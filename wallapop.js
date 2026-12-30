// Apunte rápido de compras y ventas hechas en Wallapop.
OPS.wallapop = 'Wallapop'; ICON.wallapop = '🤝';
const radios = (legend, key, list) => `<fieldset><legend>${legend}</legend><div class="chips">${list.map(([v, t], i) => `<label><input type="radio" name="${key}" value="${v}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</div></fieldset>`;
const options = list => list.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');

const formBeforeWallapop = form;
form = type => {
  if (type !== 'wallapop') return formBeforeWallapop(type);
  const parts = db.products.filter(p => !p.archived && p.ref !== 'Usado').map(p => [p.id, p.name]);
  const sellable = db.products.filter(p => stock(p.id).q > 0).map(p => [p.id, `${p.name} (${stock(p.id).q})`]);
  $('#dlg').classList.add('big');
  $('#dlg').innerHTML = `<form data-type="wallapop"><div class="dhead">🤝</div><h3>Apunte de Wallapop</h3>${radios('¿Qué has hecho?', 'mode', [['compra', '📦 He comprado'], ['venta', '💶 He vendido']])}
    <label>Pega aquí la confirmación (opcional)<textarea id="paste" rows="3"></textarea></label>
    <div data-show="compra">${radios('¿Qué es?', 'kind', [['iphone', '📱 iPhone'], ['pieza', '🔩 Pieza']])}
      <div data-show="iphone"><label>Modelo<select name="model"><option value="">Elige…</option>${options(MODELS.slice(0, -1).map(m => [m, m]))}</select></label><label>Capacidad<select name="capacity"><option value="">Elige…</option>${options(['64 GB', '128 GB', '256 GB', '512 GB', '1 TB', '2 TB'].map(v => [v, v]))}</select></label>
        <label>Color<select name="color"><option value="">Elige…</option>${options(Object.keys(COLORS).map(v => [v, v]))}</select></label><label><input type="checkbox" name="fix" style="width:auto"> Necesita arreglo (va a «En reparación»)</label></div>
      <div data-show="pieza" hidden><label>Pieza<select name="part">${options([['', 'Nueva pieza…'], ...parts])}</select></label>${field('Nombre, si es nueva', 'newname', '')}${field('Unidades', 'qty', 'type="number" min="1" value="1"')}</div></div>
    <div data-show="venta" hidden><label>Qué has vendido<select name="sold">${options(sellable)}</select></label>${field('Unidades', 'sqty', 'type="number" min="1" value="1"')}</div>
    ${field('Importe total (€): lo que pagaste o recibiste', 'amount', money)}${field('Fecha', 'date', `type="date" value="${iso(new Date())}" required`)}${select('Cuenta', 'account', [...ACCOUNTS].reverse())}
    <button type="submit">Guardar</button><button type="button" data-act="close">Cancelar</button></form>`;
};

const postBeforeWallapop = post;
post = (type, d) => {
  if (type !== 'wallapop') return postBeforeWallapop(type, d);
  const n = cents(d.amount), base = { date: d.date, account: d.account, amount: d.amount };
  if (!(n > 0)) throw Error('Escribe el importe');
  if (db.entries.some(e => e.date === d.date && e.concept.startsWith('Wallapop') && e.lines.some(l => l[1] === n)) && !confirm('Ya hay un apunte de Wallapop con esa fecha e importe. ¿Guardar otro?')) throw Error('No se ha guardado');
  if (d.mode === 'venta') {
    const p = db.products.find(x => x.id === d.sold), qty = Number(d.sqty);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > stock(p.id).q) throw Error('Elige un producto con unidades suficientes');
    const o = orders().find(x => x.productId === p.id);
    if (o) { const used = takeParts(o); useParts(o, used, d.date, p.id); Object.assign(o, { state: 'cerrado', delivered: d.date }); }
    return postBeforeWallapop('venta', { ...base, product: p.id, qty, concept: 'Wallapop · venta: ' + p.name });
  }
  if (d.kind === 'iphone') {
    if (!d.model || !d.capacity || !d.color) throw Error('Elige modelo, capacidad y color');
    const id = crypto.randomUUID(), title = `${d.model} ${d.capacity} ${d.color}`;
    postBeforeWallapop('compra', { ...base, product: id, qty: 1, concept: 'Wallapop · compra: ' + title });
    db.products.push({ id, name: title, ref: 'Usado', min: -1, price: 0 });
    orders().push({ id: crypto.randomUUID(), own: true, client: 'Wallapop', model: d.model, capacity: d.capacity, color: d.color, date: d.date, productId: id, state: d.fix ? 'taller' : 'venta', fault: d.fix ? 'Otra' : '' });
  } else {
    let p = db.products.find(x => x.id === d.part);
    const qty = Number(d.qty), title = p?.name || d.newname.trim();
    if (!title || !Number.isInteger(qty) || qty < 1) throw Error('Indica la pieza y las unidades');
    if (!p) db.products.push(p = { id: crypto.randomUUID(), name: title, ref: 'Pieza', price: 0, min: -1 });
    postBeforeWallapop('compra', { ...base, product: p.id, qty, concept: 'Wallapop · compra: ' + title });
  }
  save();
};

document.addEventListener('change', ev => {
  const f = ev.target.form;
  if (f?.dataset.type !== 'wallapop' || !['mode', 'kind'].includes(ev.target.name)) return;
  f.querySelectorAll('[data-show]').forEach(el => el.hidden = ![f.elements.mode.value, f.elements.kind.value].includes(el.dataset.show));
});
document.addEventListener('input', ev => {
  if (ev.target.id !== 'paste') return;
  const lines = ev.target.value.split('\n'), line = lines.find(l => /total/i.test(l) && l.includes('€')) || lines.find(l => l.includes('€'));
  const m = line?.match(/(\d[\d.]*(?:,\d{1,2})?)\s*€|€\s*(\d[\d.]*(?:,\d{1,2})?)/);
  if (m) ev.target.form.elements.amount.value = Number((m[1] || m[2]).replace(/\.(?=\d{3})/g, '').replace(',', '.'));
});
