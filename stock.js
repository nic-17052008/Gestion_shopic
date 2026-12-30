// Stock agrupado por modelo, edición y eliminación de productos, y pedidos de varias piezas.
const visible = p => (!p.archived && p.ref !== 'Usado') || stock(p.id).q > 0;
const groupOf = p => p.ref === 'Usado' ? 'iPhone para vender' : p.model || 'Accesorios y otros';
const openGroups = new Set();
function productCard(p) {
  const s = stock(p.id), col = s.q <= p.min ? (s.q ? A : R) : s.q ? G : '#A1A1A6';
  const input = (key, label, v) => `<label>${label}<input type="number" min="0" step="${key === 'price' ? '0.01' : '1'}" data-edit="${key}" data-id="${p.id}" value="${v}"></label>`;
  return `<div class="card prod"><span class="dot" style="background:${col}"></span>${PARTS[p.part] || '🏷️'} ${esc(p.name)}<strong>${s.q} uds.</strong><small>Valor ${eur(s.v)}</small>
    ${input('price', 'Precio de venta (€)', p.price ? p.price / 100 : '')}${input('min', 'Avisar si quedan', p.min >= 0 ? p.min : '')}
    <button data-st="edit" data-id="${p.id}">✏️ Editar</button><button data-st="del" data-id="${p.id}">🗑️ Eliminar</button></div>`;
}
views.inventario = () => {
  const groups = {};
  for (const p of db.products.filter(visible)) (groups[groupOf(p)] ||= []).push(p);
  return `<div class="tiles"><button data-st="order">🚚 Pedido de varias piezas</button><button data-pz="open">⚡ Añadir piezas</button><button data-op="producto">${OPS.producto}</button></div><input id="findp" placeholder="Buscar pieza o modelo">` +
    (Object.keys(groups).sort().map(g => `<details data-g="${esc(g)}" ${openGroups.has(g) ? 'open' : ''}><summary>${esc(g)} · ${groups[g].reduce((t, p) => t + stock(p.id).q, 0)} uds. · ${eur(groups[g].reduce((t, p) => t + stock(p.id).v, 0))}</summary><div class="grid">${groups[g].map(productCard).join('')}</div></details>`).join('') || '<div class="card">Sin productos todavía</div>');
};
document.addEventListener('toggle', ev => {
  const g = ev.target.dataset?.g; if (g && !$('#findp')?.value) openGroups[ev.target.open ? 'add' : 'delete'](g);
}, true);
document.addEventListener('input', ev => {
  if (ev.target.id !== 'findp') return;
  const q = ev.target.value.toLowerCase();
  document.querySelectorAll('#view details').forEach(d => {
    const cards = [...d.querySelectorAll('.prod')];
    cards.forEach(c => c.hidden = !(c.firstChild.parentNode.textContent + d.dataset.g).toLowerCase().includes(q));
    d.hidden = cards.every(c => c.hidden); d.open = q ? !d.hidden : openGroups.has(d.dataset.g);
  });
});

const formBeforeStock = form;
form = type => {
  formBeforeStock(type);
  for (const i of document.querySelectorAll('#dlg input[name=product]')) if (db.products.find(p => p.id === i.value && !visible(p) && p.archived)) i.closest('label').remove();
};

const dialog = html => { $('#dlg').classList.add('big'); $('#dlg').innerHTML = html + '<button data-act="close">Cerrar</button>'; if (!$('#dlg').open) $('#dlg').showModal(); };
const orderLine = () => `<div class="line"><select aria-label="Pieza"><option value="">Elige pieza</option>${db.products.filter(p => !p.archived && p.ref !== 'Usado').sort((a, b) => a.name.localeCompare(b.name, 'es')).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
  <input type="number" min="1" placeholder="Uds." aria-label="Unidades"><input type="number" min="0.01" step="0.01" placeholder="Total €" aria-label="Importe total de la línea"></div>`;
let current;
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-st]'); if (!b) return;
  const act = b.dataset.st, p = db.products.find(x => x.id === (b.dataset.id || current));
  try {
    if (act === 'edit') { current = p.id; dialog(`<h3>Editar producto</h3><label>Nombre<input id="en1" value="${esc(p.name)}"></label><label>Referencia<input id="er1" value="${esc(p.ref || '')}" ${p.ref === 'Usado' ? 'disabled' : ''}></label><button type="button" data-st="save">Guardar cambios</button>`); }
    if (act === 'save') {
      if (!$('#en1').value.trim()) throw Error('Escribe un nombre');
      p.name = $('#en1').value.trim(); if (p.ref !== 'Usado') p.ref = $('#er1').value.trim(); save(); $('#dlg').close(); render();
    }
    if (act === 'del') {
      if (stock(p.id).q > 0) throw Error('Tiene unidades. Antes anula su compra en Dinero o véndelas.');
      if (!confirm(`¿Eliminar «${p.name}»?`)) return;
      if (db.entries.some(e => e.stock?.some(s => s.p === p.id))) p.archived = true; else db.products = db.products.filter(x => x !== p);
      save(); render();
    }
    if (act === 'order') dialog(`<div class="dhead">🚚</div><h3>Pedido de varias piezas</h3><label>Fecha<input type="date" id="od" value="${iso(new Date())}"></label><label>Proveedor<input id="os" list="sups"><datalist id="sups">${(db.suppliers || []).map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
      <label>Pagado desde<select id="oa">${ACCOUNTS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label><div id="lines">${orderLine()}${orderLine()}</div><button type="button" data-st="line">+ Otra línea</button><button type="button" data-st="buy">Guardar pedido</button>`);
    if (act === 'line') $('#lines').insertAdjacentHTML('beforeend', orderLine());
    if (act === 'buy') {
      const lines = [...document.querySelectorAll('.line')].map(l => [...l.children].map(c => c.value)).filter(l => l.some(Boolean));
      if (!$('#od').value || !lines.length) throw Error('Indica la fecha y al menos una pieza');
      // Se revisa todo antes de guardar, para no dejar el pedido a medias.
      if (lines.some(([id, q, a]) => !id || !Number.isInteger(Number(q)) || q < 1 || !(cents(a) > 0))) throw Error('Completa pieza, unidades e importe en cada línea');
      const sup = $('#os').value.trim();
      if (sup && !(db.suppliers ||= []).includes(sup)) db.suppliers.push(sup);
      for (const [product, qty, amount] of lines) post('compra', { date: $('#od').value, account: $('#oa').value, product, qty, amount, concept: `Compra${sup ? ' a ' + sup : ''}: ${db.products.find(x => x.id === product).name}` });
      $('#dlg').close(); render();
    }
  } catch (e) { alert(e.message); }
});
document.addEventListener('click', ev => {
  if (ev.target.closest('[data-pz]')?.dataset.pz !== 'add') return;
  const model = $('#pmodel').value;
  document.querySelectorAll('.pc:checked').forEach(c => { const p = db.products.find(x => x.name === `${c.value} ${model}`); if (p) p.archived = false; });
  save(); render();
});
render();
