// Tarifa de mano de obra (repuestos, adhesivos y envío aparte).
const FAULTS = ['Pantalla', 'Batería', 'Conector de carga', 'Cámara frontal', 'Cámara trasera', 'Altavoz inferior', 'Auricular superior', 'Micrófono', 'Botones / flex', 'Cristal trasero', 'Otra'];
const RATES = {};
for (const [models, row] of [
  ['8,8 Plus', '25 20 25 20 25 15 20 20 20 30'], ['X,XS,XR', '30 25 30 20 25 15 20 20 20 35'], ['11', '30 25 30 25 30 20 25 25 25 40'],
  ['11 Pro,11 Pro Max', '35 30 35 25 30 20 25 25 25 45'], ['12,12 mini', '35 30 35 25 30 20 25 25 25 40'], ['12 Pro', '40 30 40 25 30 20 25 25 25 45'],
  ['12 Pro Max', '40 35 40 25 30 20 25 25 25 45'], ['13', '35 30 35 25 30 20 25 25 25 45'], ['13 mini', '35 30 35 30 35 25 30 30 30 45'],
  ['13 Pro', '40 35 40 30 35 25 30 30 30 50'], ['13 Pro Max', '45 40 45 30 35 25 30 30 30 50'], ['14,14 Plus', '40 35 40 30 35 25 30 30 30 50'],
  ['14 Pro', '45 40 45 30 35 25 30 30 30 55'], ['14 Pro Max', '50 45 50 30 35 25 30 30 30 55'], ['15', '40 35 40 30 35 25 30 30 30 50'],
  ['15 Plus', '45 40 45 30 35 25 30 30 30 55'], ['15 Pro', '50 40 50 30 35 25 30 30 30 60'], ['15 Pro Max', '55 45 55 30 35 25 30 30 30 65'],
  ['16', '45 40 45 30 35 25 30 30 30 55'], ['16 Plus', '50 40 50 30 35 25 30 30 30 60'], ['16 Pro', '55 45 55 30 35 25 30 30 30 70'],
  ['16 Pro Max', '60 50 60 30 35 25 30 30 30 80']
]) for (const m of models.split(',')) RATES['iPhone ' + m] = row.split(' ').map(Number);
const tarifa = (model, fault) => { const v = RATES[model]?.[FAULTS.indexOf(fault)]; return v ? { part: 0, labor: v * 100 } : undefined; };
const pack = n => [0, 0, 5, 10, 15][Math.min(n, 4)];
for (const m of ['8', '8 Plus', 'X', 'XS', 'XR']) MODELS.splice(-1, 0, 'iPhone ' + m);
Object.assign(ICON, { 'Conector de carga': '🔌', 'Cámara frontal': '🤳', 'Cámara trasera': '📷', 'Altavoz inferior': '🔊', 'Auricular superior': '👂', 'Micrófono': '🎙️', 'Botones / flex': '🔘', 'Cristal trasero': '🔲' });

// Fotos propias por modelo: sustituyen al dibujo.
const settings3 = views.ajustes;
views.ajustes = () => settings3() + `<div class="card"><b>Fotos de los modelos</b><p>Elige un modelo y sube tu foto. Se usará en lugar del dibujo.</p>
  <select id="pm">${MODELS.slice(0, -1).map(m => `<option>${m}</option>`).join('')}</select> <input type="file" accept="image/*" id="pf">
  <p>Con foto: ${Object.keys(db.modelPhotos || {}).map(esc).join(', ') || 'ninguno'}</p></div>`;
document.addEventListener('change', async ev => {
  if (ev.target.id !== 'pf' || !ev.target.files[0]) return;
  try {
    const img = await createImageBitmap(ev.target.files[0]), k = Math.min(1, 300 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    (db.modelPhotos ||= {})[$('#pm').value] = c.toDataURL('image/jpeg', .7); save(); render();
  } catch { alert('No se ha podido guardar la foto'); }
});
render();
