// Inicio con accesos directos, formulario corto de reparación y cliente en un paso.
let analysisOpen = false;
const analysis = views.dashboard;
views.dashboard = () => {
  const todo = orders().filter(o => o.state !== 'cerrado').sort((a, b) => a.date.localeCompare(b.date));
  const next = { taller: '✓ Finalizada', devolver: 'Cobrar', venta: 'Vender' };
  return `<div class="tiles big-tiles"><button data-op="reparacion">🔧 Nueva reparación</button><button data-pz="open">⚡ Añadir piezas</button><button data-op="wallapop">🤝 Wallapop</button><button data-op="venta">🛍️ Venta</button><button data-op="gasto">🧾 Gasto</button></div>
    <div class="card"><b>Pendientes (${todo.length})</b>${todo.slice(0, 8).map(o => `<div class="todo"><span>${STATES[o.state].split(' ')[0]} ${esc(o.client)} · ${esc(o.model)} <small>${esc(o.fault)} · ${o.date}</small></span><button data-job="open" data-id="${o.id}">${next[o.state]}</button></div>`).join('') || '<p>Nada pendiente 🎉</p>'}</div>
    <details data-analysis ${analysisOpen ? 'open' : ''}><summary>Ver análisis</summary>${analysis().replace(/<div class="tiles">.*?<\/div>/, '')}</details>`;
};
document.addEventListener('toggle', ev => { if (ev.target.hasAttribute?.('data-analysis')) analysisOpen = ev.target.open; }, true);

const formBeforeShort = form;
form = type => {
  formBeforeShort(type);
  if (type !== 'reparacion') return;
  const f = $('#dlg form'), box = n => { const el = f.querySelector(`[name=${n}]`); return el.closest('fieldset') || el.closest('label'); };
  const used = {};
  for (const o of orders()) used[o.model] = (used[o.model] || 0) + 1;
  const top = Object.keys(used).sort((a, b) => used[b] - used[a]).slice(0, 4), opt = m => `<option>${esc(m)}</option>`;
  box('model').outerHTML = `<label>Modelo<select name="model" required><option value="">Elige modelo…</option>${top.length ? `<optgroup label="Más usados">${top.map(opt).join('')}</optgroup>` : ''}<optgroup label="Todos">${MODELS.map(opt).join('')}</optgroup></select></label>`;
  const save = f.querySelector('button[type=submit]');
  const more = document.createElement('details');
  more.innerHTML = '<summary>Más datos (color, capacidad, IMEI, foto, señal…)</summary>';
  // Color y capacidad pasan a ser opcionales.
  for (const n of ['color', 'capacity']) {
    box(n).querySelector('.chips').insertAdjacentHTML('afterbegin', `<label><input type="radio" name="${n}" value="" checked><span>Sin indicar</span></label>`);
    box(n).querySelectorAll('input').forEach(i => i.required = false);
  }
  more.append($('#preview'), box('color'), box('capacity'), f.querySelector('#shot').closest('label'), box('imei'), box('notes'), box('dep'), f.querySelector('[name=depacc]').closest('fieldset'), box('date'));
  save.before(box('concept'), box('client'), f.querySelector('#clientlist'), box('phone'), more);
  $('#clientlist').innerHTML = names().map(n => `<option value="${esc(n)}">${esc(findClient(n)?.phone || '')}</option>`).join('');
};
document.addEventListener('change', ev => {
  if (ev.target.name !== 'phone' || ev.target.form?.dataset.type !== 'orden') return;
  const digits = v => String(v || '').replace(/\D/g, '').slice(-9), n = digits(ev.target.value);
  const c = n.length === 9 && clients().find(x => digits(x.phone) === n), input = ev.target.form.elements.client;
  if (c && !input.value.trim()) input.value = c.name;
});
render();
