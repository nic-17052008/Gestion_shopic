# SHOPIC
Gestión interna para una tienda y taller de iPhone. Web estática, sin instalación.

## Qué hace
- **Taller:** entrada de equipos, presupuestos, señales, resguardo, garantías y avisos de retraso.
- **Clientes:** fichas, historial y aviso por WhatsApp.
- **Stock:** piezas por modelo, entrada rápida, pedidos y equipos para vender (coste medio ponderado).
- **Dinero:** caja y banco con partida doble; los movimientos se anulan, no se borran.
- **Wallapop:** apunte rápido de compras y ventas.

## Uso
Con `SUPABASE_URL` y `SUPABASE_KEY` vacías en `config.js`, abre `index.html`: los datos se guardan solo en ese navegador.
Con ellas rellenas, pide usuario y contraseña y sincroniza entre dispositivos. Necesita internet al cargar.

## Activar usuarios y sincronización
1. Crea un proyecto en supabase.com (región de la UE).
2. SQL Editor: pega `supabase.sql` y ejecútalo (solo en un proyecto nuevo).
3. Authentication: crea el usuario nerea@shopic.example (confirmado automáticamente) y desactiva el registro de nuevos usuarios.
4. Copia la URL y la clave publicable en `config.js`. Nunca la clave secreta ni la `service_role`.

En un proyecto ya creado, ejecuta `actualizar-copias.sql` para aplicar el sistema de copias actual.

## Copias de seguridad
La nube guarda como máximo una copia por hora durante 90 días; la app muestra las 20 últimas.
Descarga además una copia desde «Ajustes» cada semana. No subas copias de datos al repositorio.

## Publicar
GitHub Pages: Settings → Pages → Deploy from a branch → main / root.

## Límites conocidos
- No calcula IVA.
- Se puede vender una pieza reservada para una reparación.
- Anular una señal en «Dinero» no la quita de la orden.
- Una pieza del stock y el campo de coste de piezas a la vez cuentan el coste dos veces.
- Las fotos ocupan espacio en el navegador, que es limitado.


## Mejoras incluidas en esta edición
- El inicio muestra cuántas reparaciones siguen abiertas y cuáles llevan 5 días o más sin cerrar.
- Se añade la pestaña «Actividad», con registro de altas, modificaciones y eliminaciones detectadas al guardar reparaciones, productos y movimientos.
- El historial conserva los últimos 300 eventos dentro de los datos de SHOPIC y se sincroniza con Supabase cuando la sincronización está activada.

### Instalación
Esta edición ya incluye `mejoras-pro.js` y la referencia al archivo en `index.html`. Para actualizar tu repositorio, sustituye los archivos del proyecto por los de esta carpeta o copia los archivos modificados (`index.html`, `styles.css`, `README.md`) y el nuevo `mejoras-pro.js`.

Haz primero una copia de seguridad desde Ajustes. Prueba la actualización con una copia de tus datos antes de usarla en el trabajo diario.

### Alcance de esta primera mejora
Esta entrega incorpora el panel de seguimiento y el historial de actividad. No modifica todavía la contabilidad, el cálculo de IVA ni las reservas de stock; esas mejoras requieren cambios específicos en los flujos de reparación y movimientos para evitar duplicar costes o alterar existencias.
