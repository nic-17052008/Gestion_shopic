// El mismo menú visual en todas las ventanas.
const ICON = { ingreso: '💶', gasto: '🧾', venta: '🛍️', compra: '📦', reparacion: '🔧', producto: '🏷️', transferencia: '🔁', aportacion: '📥', retirada: '📤',
  caja: '💵', banco: '🏦', Pantalla: '📱', 'Batería': '🔋', 'Puerto de carga': '🔌', 'Cámara': '📷', Altavoz: '🔊', 'Tapa trasera': '🔲', Otra: '🛠️' };
const IDEAS = {
  gasto: ['🏠 Alquiler', '💡 Luz', '📶 Internet', '🪛 Herramientas', '🚚 Envíos', '📣 Publicidad', '🧽 Limpieza'],
  ingreso: ['🛠️ Servicio técnico', '📲 Configuración', '♻️ Reciclaje'],
  compra: ['📦 Reposición', '🔩 Repuestos'], venta: ['🏪 En tienda', '🌐 Online'],
  aportacion: ['👤 Ahorros propios'], retirada: ['👤 Retirada personal'], transferencia: ['🏦 Ingreso en banco', '💵 Sacar efectivo'],
  producto: ['🛡️ Funda', '🔌 Cargador', '➰ Cable', '🎧 Auriculares', '🪟 Protector', '🔩 Repuesto']
};
const choice = (kind, name, value, text, on) => `<label><input type="${kind}" name="${name}" value="${esc(value)}" ${on ? 'checked' : ''}><span>${text}</span></label>`;
const group = (legend, inner) => { const f = document.createElement('fieldset'); f.innerHTML = `<legend>${legend}</legend><div class="chips">${inner}</div>`; return f; };

window.enhance = () => {
  for (const s of document.querySelectorAll('#dlg select')) {
    const icon = v => ICON[v] || (s.name === 'product' ? '📦' : '');
    s.closest('label').replaceWith(group(s.closest('label').firstChild.textContent,
      [...s.options].map((o, i) => choice('radio', s.name, o.value, `${icon(o.value)} ${esc(o.text)}`, !i)).join('') || 'Crea primero un producto'));
  }
  for (const q of document.querySelectorAll('#dlg input[name=qty]')) {
    const box = document.createElement('div'); box.className = 'step'; q.replaceWith(box);
    box.innerHTML = '<button type="button" data-step="-1" aria-label="Menos">−</button><button type="button" data-step="1" aria-label="Más">+</button>';
    box.insertBefore(q, box.lastChild);
  }
};

const previousForm = form;
form = type => {
  previousForm(type);
  const f = $('#dlg form'); $('#dlg').classList.add('big');
  f.insertAdjacentHTML('afterbegin', `<div class="dhead">${ICON[type]}</div>`);
  if (type === 'reparacion') {
    const set = f.querySelector('input[name=concept]').closest('fieldset');
    set.querySelector('legend').textContent = 'Averías (puedes elegir varias)';
    set.querySelectorAll('input').forEach(i => { i.type = 'checkbox'; i.name = 'fault'; i.required = false; i.nextSibling.prepend(ICON[i.value] + ' '); });
    set.insertAdjacentHTML('beforeend', '<input type="hidden" name="concept">');
  }
  if (IDEAS[type]) {
    const target = f.elements[type === 'producto' ? 'cat' : 'concept'];
    target.closest('label').before(group(type === 'producto' ? 'Tipo' : 'Rápido', IDEAS[type].map(t => choice('radio', 'idea', t.slice(t.indexOf(' ') + 1), t)).join('')));
  }
  enhance();
};

const earlierPost = post;
post = (type, d) => {
  if (type === 'orden' && !d.concept) throw Error('Elige al menos una avería');
  return earlierPost(type, d);
};

document.addEventListener('change', ev => {
  const f = ev.target.form;
  if (!f) return;
  if (ev.target.name === 'fault') f.elements.concept.value = [...f.querySelectorAll('[name=fault]:checked')].map(i => i.value).join(' + ');
  if (ev.target.name === 'idea') f.elements[f.dataset.type === 'producto' ? 'cat' : 'concept'].value = ev.target.value;
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.step) { const q = b.parentNode.querySelector('input'); q.value = Math.max(1, Number(q.value || 1) + Number(b.dataset.step)); }
  if (b.id === 'new') $('#dlg').innerHTML = `<div class="menu">${Object.entries(OPS).map(([k, v]) => `<button data-op="${k}"><b>${ICON[k]}</b>${v}</button>`).join('')}</div><button data-act="close">Cerrar</button>`;
});
