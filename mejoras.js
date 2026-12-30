// Piezas reservadas, aviso de copia y espacio usado.
function checkFree(id, qty) {
  const s = stock(id).q;
  if (!id || !(qty > 0) || qty > s) return; // la falta de stock ya la avisa el registro normal
  const left = Math.max(0, free(id));
  if (qty > left) throw Error(`Unidades libres: ${left}. El resto está reservado para reparaciones.`);
}
const postBeforeReserved = post;
post = (type, d) => {
  if (type === 'venta' || type === 'reparacion') checkFree(d.product, Number(d.qty));
  // En una venta de Wallapop, las piezas apartadas para ese mismo equipo sí se pueden usar.
  if (type === 'wallapop' && d.mode === 'venta' && !orders().some(o => o.productId === d.sold)) checkFree(d.sold, Number(d.sqty));
  return postBeforeReserved(type, d);
};

const BACKUP = 'shopic-ultima-copia', LIMIT = 5e6;
const used = () => (localStorage.getItem(KEY) || '').length;
const backupDue = () => db.entries.length > 0 && Date.now() - Number(localStorage.getItem(BACKUP) || 0) > 7 * 864e5;
document.addEventListener('click', ev => {
  if (ev.target.closest('[data-act="backup"]')) { localStorage.setItem(BACKUP, Date.now()); render(); }
});
const homeBeforeBackup = views.dashboard;
views.dashboard = () => (backupDue() ? '<div class="card">💾 Hace más de una semana que no descargas una copia en este dispositivo. <button data-act="backup">Descargar copia</button></div>' : '') +
  (used() > LIMIT * .8 ? '<div class="card late">El espacio del navegador está casi lleno. Descarga una copia y no añadas más fotos.</div>' : '') + homeBeforeBackup();
const settingsBeforeSpace = views.ajustes;
views.ajustes = () => settingsBeforeSpace() + `<div class="card">Espacio usado en este navegador: ${(used() / 1e6).toFixed(1).replace('.', ',')} MB de unos 5 MB</div>`;
render();
