// Menú visual de reparaciones: modelo, color, capacidad, avería y foto del equipo.
const MODELS = ['18 Pro Max', '18 Pro', 'Duo', 'Air', '17 Pro Max', '17 Pro', '17', '17e', '16 Pro Max', '16 Pro', '16 Plus', '16', '16e',
  '15 Pro Max', '15 Pro', '15 Plus', '15', '14 Pro Max', '14 Pro', '14 Plus', '14', '13 Pro Max', '13 Pro', '13', '13 mini',
  '12 Pro Max', '12 Pro', '12', '12 mini', '11 Pro Max', '11 Pro', '11', 'SE', 'Otro'].map(m => m === 'Otro' ? m : 'iPhone ' + m);
const COLORS = { Negro: '#1d1d1f', Blanco: '#f2f2f2', Gris: '#8e8e93', Plata: '#d1d1d6', Dorado: '#d9c19a', Azul: '#3b6ea8',
  Verde: '#5f8a6a', Amarillo: '#e8cf52', Naranja: '#e07a2f', Rosa: '#e9a9b8', Morado: '#8b77b5', Rojo: '#b82e38' };
const chips = (legend, name, values, mark = () => '') => `<fieldset><legend>${legend}</legend><div class="chips">${values.map(v =>
  `<label><input type="radio" name="${name}" value="${v}" required><span>${mark(v)}${v}</span></label>`).join('')}</div></fieldset>`;
const phone = (color, model) => String(db.modelPhotos?.[model]).startsWith('data:image/jpeg;base64,') ? `<img src="${esc(db.modelPhotos[model])}" alt="Foto del modelo">` : `<div class="phone" style="background:${COLORS[color] || '#2C2C2E'}"></div>`;

const baseForm = form;
form = type => {
  $('#dlg').classList.toggle('big', type === 'reparacion');
  if (type !== 'reparacion') return baseForm(type);
  const prods = db.products.map(p => [p.id, `${p.name} (${stock(p.id).q})`]);
  $('#dlg').innerHTML = `<form data-type="reparacion"><h3>Nueva reparación cobrada</h3>
    <div id="preview">${phone()}</div>
    ${chips('Modelo', 'model', MODELS)}${chips('Color', 'color', Object.keys(COLORS), v => `<i class="sw" style="background:${COLORS[v]}"></i>`)}
    ${chips('Capacidad', 'capacity', ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB', '2 TB'])}
    ${chips('Avería', 'concept', FAULTS)}
    <label>Foto del equipo (opcional)<input type="file" accept="image/*" id="shot"></label><input type="hidden" name="photo">
    ${field('Cliente', 'client')}${select('Pieza del inventario', 'product', [['', 'Ninguna'], ...prods])}
    ${field('Unidades de la pieza', 'qty', 'type="number" min="1" value="1"')}${field('Otros costes (€)', 'other', 'type="number" step="0.01" min="0"')}
    ${field('Precio cobrado (€)', 'amount', money)}${field('Fecha', 'date', `type="date" value="${iso(new Date())}" required`)}
    ${select('Cuenta', 'account', ACCOUNTS)}<button type="submit">Guardar</button><button type="button" data-act="close">Cancelar</button></form>`;
};

const basePost = post;
post = (type, d) => {
  if (type !== 'reparacion') return basePost(type, d);
  basePost(type, { ...d, model: `${d.model} ${d.capacity} ${d.color}` });
  Object.assign(db.entries.at(-1), { device: { model: d.model, color: d.color, capacity: d.capacity, fault: d.concept }, photo: d.photo });
  save();
};

document.addEventListener('change', async ev => {
  const f = ev.target.form;
  if (!['reparacion', 'orden'].includes(f?.dataset.type)) return;
  if (ev.target.id === 'shot' && ev.target.files[0]) try {
    const img = await createImageBitmap(ev.target.files[0]), k = Math.min(1, 360 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    f.photo.value = c.toDataURL('image/jpeg', .6);
  } catch { alert('No se ha podido leer la foto'); }
  if (['model', 'color', 'shot'].includes(ev.target.name || ev.target.id))
    $('#preview').innerHTML = phone(new FormData(f).get('color'), new FormData(f).get('model')) + (f.photo.value ? `<img src="${f.photo.value}" alt="Foto del equipo">` : '');
});

const baseMovements = views.movimientos;
views.movimientos = () => {
  const jobs = db.entries.filter(e => e.device && !e.voids && !db.entries.some(x => x.voids === e.id)).slice(-6).reverse();
  return (jobs.length ? `<div class="grid">${jobs.map(e => `<div class="card job">${String(e.photo).startsWith('data:image/jpeg;base64,') ? `<img src="${esc(e.photo)}" alt="Equipo">` : phone(e.device.color, e.device.model)}
    <div>${esc(e.device.model)}<br><small>${esc(e.device.capacity)} · ${esc(e.device.color)}<br>${esc(e.device.fault)} · ${e.date}</small></div></div>`).join('')}</div>` : '') + baseMovements();
};
render();
