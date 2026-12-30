// Libro de partida doble. Importes en céntimos; debe positivo, haber negativo.
const KEY = 'shopic-v1';
const db = JSON.parse(localStorage.getItem(KEY) || '{"products":[],"entries":[]}');
let save = () => localStorage.setItem(KEY, JSON.stringify(db));
const cents = v => Math.round(Number(v) * 100);
const balance = (acc, from = '', to = '9999') => db.entries
  .filter(e => e.date >= from && e.date <= to)
  .flatMap(e => e.lines).filter(l => l[0] === acc).reduce((s, l) => s + l[1], 0);
const stock = id => db.entries.flatMap(e => e.stock || []).filter(s => s.p === id)
  .reduce((a, s) => ({ q: a.q + s.q, v: a.v + s.v }), { q: 0, v: 0 });

function take(id, q) { // salida a coste medio ponderado
  const s = stock(id);
  if (!(q > 0) || q > s.q) throw Error('No hay stock suficiente');
  return { p: id, q: -q, v: -Math.round(s.v * q / s.q) };
}
function post(type, d) {
  const n = cents(d.amount || 0), qty = Number(d.qty || 0), acc = d.account;
  const e = { id: crypto.randomUUID(), type, date: d.date, concept: d.concept || type, lines: [] };
  const move = (debit, credit, x) => x && e.lines.push([debit, x], [credit, -x]);
  if (type !== 'reparacion' && !(n > 0)) throw Error('El importe debe ser mayor que cero');
  if (type === 'ingreso') move(acc, 'otros', n);
  if (type === 'gasto') move('gastos', acc, n);
  if (type === 'aportacion') move(acc, 'capital', n);
  if (type === 'retirada') move('retiradas', acc, n);
  if (type === 'transferencia') { if (acc === d.to) throw Error('Elige cuentas distintas'); move(d.to, acc, n); }
  if (type === 'compra') {
    if (!Number.isInteger(qty) || qty < 1) throw Error('Unidades no válidas');
    move('inventario', acc, n); e.stock = [{ p: d.product, q: qty, v: n }];
  }
  if (type === 'venta' || (type === 'reparacion' && d.product)) {
    const out = take(d.product, qty); e.stock = [out]; move('coste', 'inventario', -out.v);
  }
  if (type === 'venta') move(acc, 'ventas', n);
  if (type === 'reparacion') {
    if (!(n > 0)) throw Error('Indica el precio cobrado');
    move(acc, 'reparaciones', n); move('coste', acc, cents(d.other || 0));
    e.concept = `${d.client} · ${d.model} · ${d.concept}`;
  }
  db.entries.push(e); save();
}
function voidEntry(id) { // anula con contraasiento: nada se borra
  const o = db.entries.find(e => e.id === id);
  if (!o || o.voids || db.entries.some(e => e.voids === id)) throw Error('No se puede anular');
  for (const s of o.stock || []) if (stock(s.p).q - s.q < 0) throw Error('Antes anula las ventas de ese stock');
  db.entries.push({ ...o, id: crypto.randomUUID(), voids: id, concept: 'Anulación: ' + o.concept,
    lines: o.lines.map(([a, x]) => [a, -x]), stock: (o.stock || []).map(s => ({ p: s.p, q: -s.q, v: -s.v })) });
  save();
}
