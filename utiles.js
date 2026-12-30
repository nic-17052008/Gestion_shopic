// Calculadora de mostrador y lista de la compra.
const homeBefore = views.dashboard;
views.dashboard = () => homeBefore().replace('<div class="tiles big-tiles">', '<div class="tiles big-tiles"><button data-u="calc">🧮 Calcular precio</button><button data-u="list">🛒 Lista de la compra</button>');
const openBox = html => { $('#dlg').classList.add('big'); $('#dlg').innerHTML = html + '<button data-act="close">Cerrar</button>'; if (!$('#dlg').open) $('#dlg').showModal(); };
const share = '<textarea id="msg" rows="6" aria-label="Mensaje"></textarea><button type="button" data-u="copy">Copiar</button><button type="button" data-u="wa">💬 Enviar por WhatsApp</button>';
const known = (model, fault) => prices().find(x => x.model === model && x.fault === fault) || prices().find(x => x.model === '*' && x.fault === fault);

function calculator() {
  openBox(`<div class="dhead">🧮</div><h3>¿Cuánto cuesta?</h3><label>Modelo<select id="um"><option value="">Elige modelo…</option>${MODELS.slice(0, -1).map(m => `<option>${m}</option>`).join('')}</select></label>
    <div class="chips">${FAULTS.slice(0, -1).map(f => `<label><input type="checkbox" class="uf" value="${f}"><span>${ICON[f]} ${f}</span></label>`).join('')}</div><div id="urows"></div><p class="total" id="ut"></p><small id="uw"></small>${share}`);
}
// Prellena pieza y mano de obra con tu tabla, tu tarifa y el precio de venta del stock.
function rows() {
  const model = $('#um').value;
  $('#urows').innerHTML = [...document.querySelectorAll('.uf:checked')].map(c => {
    const f = c.value, table = known(model, f), product = findPart(f, model);
    const part = table?.part || product?.price || 0, labor = table?.labor ?? tarifa(model, f)?.labor ?? 0;
    const inp = (cls, label, v) => `<label>${label}<input type="number" min="0" step="0.01" class="${cls}" value="${v ? v / 100 : ''}"></label>`;
    return `<fieldset data-f="${f}"><legend>${f}</legend>${inp('up', 'Pieza (€)', part)}${inp('ul', 'Mano de obra (€)', labor)}</fieldset>`;
  }).join('');
  quote();
}
function quote() {
  const list = [...document.querySelectorAll('#urows fieldset')], model = $('#um').value;
  const sum = cls => list.reduce((t, x) => t + cents(x.querySelector(cls).value || 0), 0);
  const total = sum('.up') + Math.max(0, sum('.ul') - pack(list.length) * 100);
  const missing = list.some(x => !x.querySelector('.up').value || !x.querySelector('.ul').value);
  const ready = model && list.length && !missing;
  $('#ut').textContent = ready ? eur(total) : '—';
  $('#uw').textContent = !model || !list.length ? 'Elige modelo y avería.' : missing ? 'Falta algún precio: escríbelo para ver el total.' : pack(list.length) ? `Incluye ${pack(list.length)} € de descuento por pack.` : '';
  $('#msg').value = ready ? `Presupuesto orientativo para tu ${model}: ${list.map(x => x.dataset.f.toLowerCase()).join(' + ')}, ${eur(total)}. El precio final puede variar según el estado del equipo.` : '';
}

// Lo que piden las reparaciones pendientes más lo necesario para superar tu mínimo, menos lo libre.
function needs() {
  const need = new Map();
  const add = (p, name, n) => { const key = p?.id || name, row = need.get(key) || [p?.name || name, 0, p]; row[1] += n; need.set(key, row); };
  for (const o of orders().filter(o => o.state === 'taller')) for (const f of o.fault.split(' + ')) if (PARTS[f]) add(findPart(f, o.model), `${f} ${o.model}`, 1);
  for (const p of db.products) if (!p.archived && p.ref !== 'Usado' && p.min >= 0) add(p, p.name, p.min + 1);
  return [...need.values()].map(([name, n, p]) => [name, n - (p ? free(p.id) : 0)])
    .filter(x => x[1] > 0).sort((a, b) => a[0].localeCompare(b[0], 'es'));
}
function shopping() {
  const list = needs();
  openBox(`<div class="dhead">🛒</div><h3>Lista de la compra</h3>` + (list.length ? `<p>Según tus reparaciones pendientes y los mínimos de stock. Puedes editarla antes de enviarla.</p>${share}` : '<p>No falta nada 🎉</p>'));
  if (list.length) $('#msg').value = 'Pedido:\n' + list.map(([n, q]) => `- ${q} × ${n}`).join('\n');
}
document.addEventListener('click', ev => {
  const act = ev.target.closest('[data-u]')?.dataset.u; if (!act) return;
  if (act === 'calc') return calculator();
  if (act === 'list') return shopping();
  const text = $('#msg').value;
  if (!text) return alert('Completa los datos primero');
  if (act === 'copy') navigator.clipboard.writeText(text).then(() => ev.target.textContent = 'Copiado ✓', () => alert('No se ha podido copiar'));
  if (act === 'wa') open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
});
document.addEventListener('change', ev => { if (ev.target.id === 'um' || ev.target.matches('.uf')) rows(); });
document.addEventListener('input', ev => { if (ev.target.matches('.up, .ul')) quote(); });
render();
