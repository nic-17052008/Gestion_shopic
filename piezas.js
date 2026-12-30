// Catálogo de piezas de iPhone y stock editable. Las piezas se crean con 0 unidades.
const PARTS = { 'Placa base': '🧠', Pantalla: '📱', Chasis: '🔲', 'Batería': '🔋', 'Cristal trasero': '🪟', 'Conector de carga': '🔌', 'Cámara trasera': '📷', 'Cámara frontal': '🤳',
  'Lente de cámara': '🔍', 'Altavoz inferior': '🔊', 'Auricular superior': '👂', 'Micrófono': '🎙️', 'Botones / flex': '🔘', 'Motor de vibración': '📳', 'Bandeja SIM': '💳', Antena: '📡', Tornillos: '🔩', Adhesivo: '🩹' };

function catalog() {
  $('#dlg').classList.add('big');
  $('#dlg').innerHTML = `<div class="dhead">🧩</div><h3>Añadir piezas de iPhone</h3><label>Modelo<select id="pmodel">${MODELS.slice(0, -1).map(m => `<option>${m}</option>`).join('')}</select></label>
    <fieldset><legend>Piezas</legend><div class="chips">${Object.entries(PARTS).map(([n, i]) => `<label><input type="checkbox" class="pc" value="${n}"><span>${i} ${n}</span></label>`).join('')}</div></fieldset>
    <button type="button" data-pz="all">Marcar todas</button><button type="button" data-pz="add">Añadir al stock</button><button data-act="close">Cerrar</button>`;
  $('#dlg').showModal();
}

views.inventario = () => `<div class="tiles"><button data-pz="open">🧩 Piezas de iPhone</button><button data-op="producto">${OPS.producto}</button><button data-op="compra">${OPS.compra}</button></div>
  <input id="findp" placeholder="Buscar pieza o modelo"><div class="grid">${db.products.filter(p => p.ref !== 'Usado' || stock(p.id).q > 0).map(p => {
    const s = stock(p.id), col = s.q <= p.min ? (s.q ? A : R) : s.q ? G : '#A1A1A6';
    const input = (key, label, v) => `<label>${label}<input type="number" min="0" step="${key === 'price' ? '0.01' : '1'}" data-edit="${key}" data-id="${p.id}" value="${v}"></label>`;
    return `<div class="card prod"><span class="dot" style="background:${col}"></span>${PARTS[p.part] || '🏷️'} ${esc(p.name)}<strong>${s.q} uds.</strong><small>Valor ${eur(s.v)}</small>
      ${input('price', 'Precio de venta (€)', p.price ? p.price / 100 : '')}${input('min', 'Avisar si quedan', p.min >= 0 ? p.min : '')}</div>`;
  }).join('') || '<div class="card">Sin productos todavía</div>'}</div>`;

document.addEventListener('click', ev => {
  const act = ev.target.closest('[data-pz]')?.dataset.pz;
  if (act === 'open') catalog();
  if (act === 'all') document.querySelectorAll('.pc').forEach(c => c.checked = true);
  if (act !== 'add') return;
  const model = $('#pmodel').value, chosen = [...document.querySelectorAll('.pc:checked')].map(c => c.value);
  if (!chosen.length) return alert('Marca al menos una pieza');
  for (const part of chosen) {
    const name = `${part} ${model}`;
    if (!db.products.some(p => p.name === name)) db.products.push({ id: crypto.randomUUID(), name, ref: 'Pieza', cat: 'Repuesto', part, model, price: 0, min: -1 });
  }
  save(); $('#dlg').close(); render();
});
document.addEventListener('change', ev => {
  const d = ev.target.dataset; if (!d?.edit) return;
  const p = db.products.find(x => x.id === d.id), v = ev.target.value;
  p[d.edit] = d.edit === 'price' ? Math.max(0, cents(v || 0)) : v === '' ? -1 : Math.max(0, Math.round(Number(v)));
  save(); render();
});
document.addEventListener('input', ev => {
  if (ev.target.id !== 'findp') return;
  const q = ev.target.value.toLowerCase();
  document.querySelectorAll('.prod').forEach(c => c.hidden = !c.textContent.toLowerCase().includes(q));
});
render();
