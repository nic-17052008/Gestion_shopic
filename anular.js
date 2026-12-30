// Anular todo junto: los movimientos de una misma operación del Taller se anulan a la vez
// y la reparación vuelve al estado anterior. La señal cobrada al cliente se conserva.
let before;
const snapshot = () => ({ n: db.entries.length, orders: (db.orders || []).map(o => ({ id: o.id, state: o.state, partsUsed: !!o.partsUsed, productId: o.productId || null, delivered: o.delivered || null })) });
const remember = () => before = snapshot();
function link() {
  if (!before) return;
  const added = db.entries.slice(before.n);
  if (!added.length || added.some(e => e.voids)) return;
  const undo = before.orders.filter(p => { const o = db.orders.find(x => x.id === p.id); return o && (o.state !== p.state || (o.productId || null) !== p.productId); });
  if (!undo.length) return;
  const group = crypto.randomUUID();
  added.forEach(e => Object.assign(e, { group, undo })); save();
}
for (const type of ['click', 'submit']) { document.addEventListener(type, remember, true); document.addEventListener(type, link); }

const voidOne = voidEntry;
voidEntry = id => {
  const first = db.entries.find(e => e.id === id);
  if (!first?.group) return voidOne(id);
  const group = db.entries.filter(e => e.group === first.group && !e.voids && !db.entries.some(x => x.voids === e.id));
  if (!group.length) throw Error('No se puede anular');
  const size = db.entries.length;
  try { [...group].reverse().forEach(e => voidOne(e.id)); }
  catch (error) { db.entries.length = size; save(); throw error; } // o todo o nada
  for (const p of first.undo) {
    const o = db.orders.find(x => x.id === p.id);
    if (o) Object.assign(o, p, { productId: p.productId || undefined, delivered: p.delivered || undefined });
  }
  save();
};
// Al anular una señal (o su devolución), la orden se actualiza igual que el dinero.
const voidGroup = voidEntry;
voidEntry = id => {
  const live = e => !e.voids && !db.entries.some(x => x.voids === e.id);
  const first = db.entries.find(e => e.id === id);
  if (!first || !live(first)) return voidGroup(id);
  const changes = new Map();
  for (const e of db.entries.filter(e => (e === first || (first.group && e.group === first.group)) && live(e))) {
    if (e.type !== 'señal' && e.type !== 'señal devuelta') continue;
    const sign = e.type === 'señal' ? -1 : 1, n = Math.abs(e.lines[0][1]);
    const client = e.concept.slice(e.concept.indexOf(': ') + 2).trim().toLowerCase();
    // Las señales antiguas no guardan la orden: se buscan por el nombre del cliente.
    const found = (db.orders || []).filter(o => o.state !== 'cerrado' && (e.order ? o.id === e.order : o.client.trim().toLowerCase() === client)
      && (sign > 0 || (o.deposit || 0) + (changes.get(o) || 0) >= n));
    if (!found.length) throw Error('Esa señal ya está cobrada o devuelta. Anula antes el cobro o la devolución.');
    if (found.length > 1) throw Error('Este cliente tiene varias órdenes con señal. Usa «Editar / señal» en la orden correcta.');
    changes.set(found[0], (changes.get(found[0]) || 0) + sign * n);
  }
  voidGroup(id);
  for (const [o, n] of changes) o.deposit = (o.deposit || 0) + n;
  if (changes.size) save();
};

const movementsBefore = views.movimientos;
views.movimientos = () => '<p><small>Al anular un cobro o una venta del Taller se anulan juntos todos sus movimientos.</small></p>' + movementsBefore();
render();
