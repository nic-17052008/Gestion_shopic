// Fichas de clientes y aviso por WhatsApp.
const clients = () => db.clients ||= [];
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const findClient = n => clients().find(c => same(c.name, n));
const names = () => [...new Map([...clients().map(c => c.name), ...orders().filter(o => !o.own).map(o => o.client)].map(n => [n.trim().toLowerCase(), n.trim()])).values()].sort((a, b) => a.localeCompare(b, 'es'));
function saveClient(name, phone) {
  const c = findClient(name);
  if (c) c.phone = phone; else clients().push({ id: crypto.randomUUID(), name: name.trim(), phone });
}
function waLink(phone, text) {
  let n = String(phone || '').replace(/\D/g, '').replace(/^00/, '');
  if (n.length === 9) n = '34' + n;
  return n.length >= 11 ? `<a class="wa" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(text)}">💬 WhatsApp</a>` : '';
}
const waButton = o => waLink(findClient(o.client)?.phone, `Hola ${o.client}, tu ${o.model} ya está listo para recoger. Pendiente de pago: ${eur(o.total - (o.deposit || 0))}.`) || '<small>Añade su teléfono en Clientes para avisarle.</small>';

views.clientes = () => `<input id="findc" placeholder="Buscar cliente"><div class="card"><b>Nuevo cliente</b><input id="cn" placeholder="Nombre y apellidos"><input id="cp" type="tel" placeholder="Teléfono"><button data-client="new">Guardar</button></div>
  <div class="grid">${names().map(n => {
    const c = findClient(n), jobs = orders().filter(o => same(o.client, n)).reverse();
    return `<div class="card person"><strong>${esc(n)}</strong><input type="tel" value="${esc(c?.phone || '')}" placeholder="Teléfono"><button data-client="phone" data-name="${esc(n)}">Guardar teléfono</button>
      <p>${jobs.length} reparación(es)</p>${jobs.map(o => `<small>${o.date} · ${esc(o.model)} · ${esc(o.fault)}<br></small>`).join('')}${waLink(c?.phone, `Hola ${n}, `)}</div>`;
  }).join('')}</div>`;

const formBeforeClients = form;
form = type => {
  formBeforeClients(type);
  if (type !== 'reparacion') return;
  const input = $('#dlg input[name=client]'); input.setAttribute('list', 'clientlist'); input.autocomplete = 'off';
  input.closest('label').insertAdjacentHTML('afterend', `<datalist id="clientlist">${names().map(n => `<option value="${esc(n)}">`).join('')}</datalist>${field('Teléfono (para WhatsApp)', 'phone', 'type="tel"')}`);
};
const postBeforeClients = post;
post = (type, d) => {
  if (type === 'orden' && d.client.trim()) saveClient(d.client, d.phone.trim() || findClient(d.client)?.phone || '');
  return postBeforeClients(type, d);
};
document.addEventListener('change', ev => {
  if (ev.target.name === 'client') ev.target.form.elements.phone.value = findClient(ev.target.value)?.phone || '';
});
document.addEventListener('input', ev => {
  if (ev.target.id !== 'findc') return;
  const q = ev.target.value.toLowerCase();
  document.querySelectorAll('.person').forEach(p => p.hidden = !p.querySelector('strong').textContent.toLowerCase().includes(q));
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-client]'); if (!b) return;
  const isNew = b.dataset.client === 'new', name = isNew ? $('#cn').value : b.dataset.name;
  if (!name.trim()) return alert('Escribe el nombre');
  saveClient(name, (isNew ? $('#cp') : b.previousElementSibling).value.trim()); save(); render();
});
markNav(); render();
