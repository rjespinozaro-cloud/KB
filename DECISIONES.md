# Decisiones — Sistema Kokobombo Tarapoto

Registro de decisiones tomadas sin consultar, según la regla de trabajo del
prompt maestro. Se completará en cada fase.

## Fase 6 — Administrador (Dashboard, sectores, usuarios, cajas, programación, mermas, reportes, configuración)

1. **Vista de administrador.** `js/vistas/admin.js` implementa el menú lateral (escritorio) con 8 secciones:
   - **Dashboard:** cifras clave (pedidos activos, total vendido, ticket promedio, unidades en merma), ventas por hora (barras CSS), ventas por caja y ranking de productos.
   - **Sectores y mesas:** listado de sectores con conteo de mesas y ocupadas.
   - **Usuarios:** listado con rol y estado; botón para activar/desactivar cada uno.
   - **Cajas:** listado con categorías atendidas y grupo de barra destino.
   - **Grupos y programación:** tabla de programación por fecha con mozos, cajas, grupos y sectores.
   - **Mermas:** listado de mermas con estado; botón para confirmar mermas pendientes de barra.
   - **Reportes:** conciliación por producto (inicial → vendido → merma caja/almacén → sobrante esperado) usando `sobranteEsperado` y `ubicacionDeMerma`.
   - **Configuración:** nombre, ciudad y días de operación (segmentado lunes–domingo), con aviso al guardar.
2. **Ruta.** `#/admin` se registra en `js/app.js` con `renderAdmin`/`montarAdmin` (ya no usa `vistaPendiente`). `#/almacen` sigue como vista pendiente (Fase 7).
3. **Diseño según diseno.md:** menú lateral fijo para escritorio, modo claro/oscuro a través de los tokens globales, estados con etiqueta (color+texto), sin dependencias externas (gráficos con barras CSS puro), datos escapados con `escaparHtml` para evitar XSS.
4. **Persistencia:** cambios de usuarios, mermas y configuración se guardan con `guardarColeccion` y se sincronizan entre pestañas.

## Fase 5 — Barra (Bartender y Atención en barra)

1. **Vista de barra.** `js/vistas/barra.js` implementa la pantalla única de
   Bartender y Atención en barra: cola de tarjetas grandes del grupo,
   ordenadas por antigüedad, con mesa, sector, ítems, hora, monto y
   cronómetro. Un tap en la tarjeta avanza el estado
   `pendiente → en-proceso → por-entregar → entregado`; al llegar a
   `entregado` la tarjeta sale de la cola. Cada tarjeta incluye un botón
   "Merma" para registrar una merma de preparación (queda `pendiente` hasta
   que caja o administrador la confirme). Si un pedido en "Por entregar"
   excede `config.tiempoLimiteBarraMin` (12 min), se resalta en naranja.
2. **Ruta.** `#/barra` se registra en `js/app.js` con `renderBarra`/`montarBarra`
   (ya no usa `vistaPendiente`). `#/admin` y `#/almacen` siguen como vistas
   pendientes (Fases 6-7).
3. **Grupo por usuario.** Cada usuario de barra tiene su `grupoId`
   (`grupo-bartender` o `grupo-barra`) y solo ve los subpedidos de su grupo.
4. **Sincronización.** La vista se suscribe a `alCambiarDatos` para que varias
   sesiones del mismo grupo vean la misma cola al instante, y un `setInterval`
   actualiza los cronómetros cada segundo.
5. **Cronómetro.** Se cuenta el tiempo transcurrido desde `creadoEn` del
   subpedido y se muestra en formato `Xm` / `Xh Ym`.

## Fase 0 — Base y sistema de diseño

1. **Logo provisional.** No se entregó `logo.png`. Se creó un emblema vectorial
   propio (`assets/img/logo.svg`) con la paleta del sistema y un gorila
   estilizado, exportado a `assets/img/logo.png` (512 × 512, fondo transparente).
   Se puede reemplazar por el logo definitivo sin tocar código.
2. **Imágenes de login.** `claro.png`, `oscuro.png` y `celular.png` eran en
   realidad WebP con extensión `.png`. Se convirtieron a PNG reales y se
   ubicaron como `assets/img/login-claro.png`, `login-oscuro.png` y
   `login-celular.png` (diseno.md §12).
3. **Fuentes locales.** Se descargaron una sola vez Inter variable y Poppins
   600/700 (subconjunto latin, `.woff2`) a `assets/fonts/`. No hay CDN ni
   dependencias externas en tiempo de ejecución.
4. **Primera visita y tema.** Si no hay elección guardada se usa
   `prefers-color-scheme` y se guarda el resultado; desde ese momento el
   interruptor manda. El tema se aplica en un script previo al CSS para evitar
   el parpadeo y se sincroniza entre pestañas (`storage` + `BroadcastChannel`).
5. **Contraste AA.** Los tokens de marca se conservan tal cual, pero se añaden
   variantes accesibles: `--secondary-accion` (verde más oscuro para el botón
   secundario, porque `#0F8F85` con texto blanco da 3.97:1), `--primary-texto`
   (morado claro en modo noche para textos pequeños), `--secondary-fuerte`,
   `--gold-fuerte`, `--orange-fuerte` y `--success-fuerte` para etiquetas de
   estado. Los botones usan tokens `--on-*` para el color del texto.
   Contrastes comprobados: primario 7.1:1, peligro 6.5:1, secundario 5.7:1.
   Lighthouse: accesibilidad 100 en claro y en oscuro.
6. **Catálogo con doble muestra.** `#/ui` muestra cada componente en dos paneles
   fijos (claro y oscuro) mediante `data-tema` anidado. El resto de la interfaz
   responde al interruptor global. Es una decisión de demostración, no una
   excepción al sistema de tokens.
7. **Ruta inicial.** Mientras no exista el login real (Fase 1), la aplicación
   abre en `#/ui`. Las rutas de roles existen como vistas provisionales para
   evitar enlaces muertos.
8. **Router propio.** Router por hash sin dependencias (`js/core/router.js`),
   con rutas registradas por vista, título de documento y foco en el `h1`.
9. **Colores.** Ningún color literal fuera de `css/tokens.css`. Los componentes
   usan exclusivamente variables; incluso sombras, focos y velos son tokens.
10. **Iconografía.** Sprite SVG local en `index.html`; los estados siempre se
    muestran con color + icono + texto.

## Fase 4 — Caja (cola de cobros, confirmación, turno, mermas, reporte)

1. **Vista de caja.** `js/vistas/caja.js` implementa la pantalla del cajero: cola de subpedidos `pendiente-cobro` de SU caja, detalle con items y total grande, confirmación de cobro (POS/efectivo) que avanza el subpedido a `cobrado` y lo envía al grupo de barra, apertura/cierre de turno, registro de mermas de caja (descuenta inventario de la caja) y resumen de montos cobrados por categoría. Reusa `cabeceraApp`, `aviso`, modales y el segmento de método de pago del proyecto.
2. **Ruta.** `#/caja` se registra en `js/app.js` con `renderCaja`/`montarCaja` (ya no usa `vistaPendiente`). `#/barra`, `#/admin` y `#/almacen` siguen como vistas pendientes (Fases 5-7).
3. **Caja por usuario.** Cada cajero tiene su caja fija mapeada (`u-caja1` → `caja-cerveza`, `u-caja2` → `caja-tragos`) en `CAJA_POR_USUARIO`; solo ve y cobra los subpedidos de su caja.
4. **Cobro.** Al confirmar, `transaccion()` marca el subpedido como `cobrado`, guarda el `cobroId`, crea el registro en `cobros` y despacha un evento `caja:actualizar` para repintar.
5. **Mermas de caja.** Quedan `confirmada` directamente (no pendiente), descuentan stock de la ubicación `caja-cerveza`/`caja-tragos` en el inventario.
6. **Turno.** Abrir turno captura el `conteoInicial` del inventario de la caja; cerrar turno fija `cerradoEn` y `cerradoPor`.

## Fase 1 — Datos, sesión, permisos y login

1. **Datos semilla en JSON.** La carpeta `data/` contiene 17 colecciones
   (`config`, `usuarios`, `sectores`, `mesas`, `categorias`, `productos`,
   `cajas`, `grupos`, `programacion`, `turnos`, `inventario`, `pedidos`,
   `subpedidos`, `cobros`, `ajustes`, `mermas`, `movimientosAlmacen`). Los
   pedidos de ejemplo usan fechas 13–15/11/2026 y cubren todos los estados
   del flujo. La colección `ajustes` se añadió en la Fase 3.
2. **Persistencia simulada.** La copia de trabajo vive en
   `localStorage["kokobombo:datos"]` con `esquema: 2`. Si el esquema no
   coincide o el JSON está corrupto, se vuelve a cargar la semilla. No hay
   backend ni base de datos.
3. **Sincronización entre pestañas.** `js/core/datos.js` usa
   `BroadcastChannel` y, como respaldo, el evento `storage`. Las vistas se
   suscriben con `alCambiarDatos`/`alCambiarSesion` y se limpian al
   desmontarse. La sesión NO se sincroniza: es independiente por pestaña
   (ver ajuste al final de la Fase 1).
4. **Restablecer demostración.** El botón vive en `#/ui` y solo aparece para
   el administrador. Reemplaza la copia local por el JSON original, avisa a
   las demás pestañas y muestra un aviso de éxito. No borra la sesión.
5. **Sesión simulada.** Usuario y contraseña se comparan contra
   `data/usuarios.json`; todas las claves de demostración son `1234`. La
   sesión guarda solo `usuarioId` en `sessionStorage`, por lo que cada
   pestaña tiene su propio usuario. Si el usuario se desactiva o elimina,
   solo se cierra la sesión de las pestañas que lo usaban, en la siguiente
   comprobación.
6. **Permisos centralizados.** `js/core/permisos.js` define rutas por rol,
   ruta de inicio y acciones permitidas. Las vistas no deciden permisos.
   `#/ui` está disponible para todos los roles; `#/test` solo para el
   administrador.
7. **Protección de rutas.** Cada vista declara `publica: true/false`. El
   router redirige a `#/login` sin sesión y a la pantalla del rol cuando se
   intenta abrir una ruta ajena. Si ya hay sesión, `#/login` redirige a la
   pantalla del rol.
8. **Pantalla de login.** Formulario con validación simulada, mensaje de
   error con `role="alert"` y lista desplegable de usuarios de demostración
   que rellena usuario y clave. El fondo cambia a la versión móvil por debajo
   de 640 px.
9. **Cabecera con usuario.** La cabecera muestra nombre, rol, avatar con
   iniciales, cambio de tema y cierre de sesión. En móvil se oculta el texto
   del usuario y se conserva el avatar y el botón de salir.
10. **Panel de verificación.** `#/ui` muestra usuarios activos, productos
    activos, mesas y pedidos, más la hora de la última sincronización. Sirve
    para comprobar en clase que los datos y el reinicio funcionan.
11. **Autocompletado.** Los campos corrigen el fondo y el texto que Chrome
    impone al autocompletar, para que el modo oscuro no muestre inputs
    blancos.

### Ajuste posterior: sesión independiente por pestaña

Solicitado antes de iniciar la Fase 2 para poder ver el flujo en vivo con
mozo, caja, barra y administrador al mismo tiempo.

- La sesión vive en `sessionStorage["kokobombo:sesion"]`, no en
  `localStorage`. Cada pestaña conserva su propio `usuarioId` y sobrevive a
  recargas de esa pestaña, pero no se comparte con las demás.
- Se eliminó el `BroadcastChannel` de sesión. Iniciar o cerrar sesión en una
  pestaña no afecta a las otras. `alCambiarSesion` sigue notificando solo
  dentro de la pestaña que cambió.
- Los datos siguen en `localStorage["kokobombo:datos"]` y se sincronizan
  entre pestañas con `BroadcastChannel` + `storage`.
- Al desactivar un usuario, cada pestaña reevalúa su sesión al recibir el
  cambio de datos; solo las pestañas con ese usuario vuelven a `#/login`.
- Si el navegador bloquea `sessionStorage`, la sesión funciona en memoria
  durante esa pestaña.

## Fase 2 — Reglas de negocio

1. **Módulos puros en `js/reglas/`.** `estados.js`, `montos.js`,
   `enrutamiento.js`, `edicion.js`, `ranking.js`, `programacion.js`,
   `inventario.js` y `conciliacion.js`. Reciben datos por parámetro y no
   leen el DOM ni el almacenamiento, salvo la página de pruebas, que carga la
   semilla. Las vistas no contienen reglas.
2. **Estados.** El subpedido avanza
   `pendiente-cobro → cobrado → pendiente → en-proceso → por-entregar →
   entregado`. Solo se cancela antes de preparar (`pendiente-cobro` o
   `pendiente`). El pedido es una cabecera derivada: se resume con el
   subpedido activo menos avanzado, ignorando los cancelados; sin
   subpedidos es `creado` y con todos cancelados es `cancelado`.
3. **División por caja.** Los ítems se agrupan por `cajaId` de su categoría.
   Categorías de la misma caja forman un único subpedido. Cada subpedido
   hereda el `grupoId` de la caja y nace en `pendiente-cobro`. El caso 6
   cervezas + 5 daiquiris produce S/ 60 para caja de cerveza y S/ 110 para
   caja de tragos.
4. **Montos.** Se calculan por categoría y total, redondeando a dos
   decimales con `redondear2`. Los ajustes se generan solo si el subpedido ya
   estaba cobrado: diferencia positiva → por cobrar; negativa → por devolver.
5. **Edición.** Solo un mozo del mismo sector y mientras ningún subpedido
   esté `en-proceso` o posterior. Si el pedido está `cancelado` o sin
   subpedidos activos, se bloquea. `planificarEdicion` devuelve los nuevos
   subpedidos, los totales y los ajustes sin mutar los datos; la vista de la
   Fase 3 aplicará ese plan.
6. **Ranking.** Cuenta cantidades de productos en subpedidos no cancelados,
   dentro de la semana (lunes a domingo) o del mes calendario, y ordena por
   cantidad, monto y nombre. Los pedidos cancelados no suman.
7. **Programación.** Primero se busca una entrada de fecha exacta y luego una
   de semana (`semana` = lunes, opcional `dias`). Si la fecha no es día de
   operación según `config.diasOperacion`, no hay personal activo. Los
   sectores del mozo salen de `asignacionesMozos`; si no hay programación, se
   usa su ficha (`sectorIds`).
8. **Mermas.** Los motivos base quedan validados. La merma descuenta stock de
   su ubicación; las de barra descuentan la caja vinculada al grupo y quedan
   `pendiente` hasta que caja o administrador las confirme. Se rechaza una
   merma sin stock suficiente. Una merma pendiente no altera la conciliación
   ni el reporte.
9. **Conciliación.** Fórmulas explícitas por producto:
   `esperado caja = inicial + entregado − vendido − merma caja − devuelto`;
   `esperado almacén = inicial − entregado + devuelto − merma almacén`.
   Solo cuentan como vendidos los subpedidos cobrados o posteriores.
10. **Pruebas.** `#/test` es solo para administrador. Ejecuta 35 casos contra
    la semilla y casos sintéticos, muestra esperado vs. obtenido y permite
    volver a ejecutar. No modifica los datos. Incluye el caso obligatorio de
    6 cervezas + 5 daiquiris, cinco casos de fecha de operación y comprueba
    que no hay reglas en las vistas.

### Ajuste posterior: modo demostración en cualquier día

Solicitado antes de iniciar la Fase 3 para poder presentar el sistema
cualquier día de la semana, no solo viernes, sábado o domingo.

- **Fecha de operación.** `js/reglas/fechas.js` resuelve una sola fecha para
  toda la app: si hoy es día de operación según `config.diasOperacion`, se usa
  la fecha real; si no, se usa `config.fechaSimulada` o, cuando es `null`, la
  fecha programada más cercana (viernes o sábado). La resolución vive en las
  reglas, no en las vistas.
- **Indicador visible.** Cuando la fecha es simulada, todas las pantallas
  muestran una franja sobre el contenido: “Modo demostración · Fecha de
  operación simulada: …”. `cabeceraApp()` la pinta con
  `franjaDemostracion()`; las vistas que se repintan en vivo (Mozo) la
  actualizan sin recargar.
- **Control del administrador.** En `#/ui`, el panel “Fecha de operación”
  permite aplicar una de las fechas programadas cercanas o volver a
  “Usar la más cercana automáticamente”. El cambio se guarda en
  `config.fechaSimulada` y se sincroniza entre pestañas.
- **Marcas de tiempo.** Los registros nuevos usan
  `timestampEnFecha(fechaOperacion)`, de modo que un pedido creado en modo
  demostración queda con la fecha simulada y no con la fecha real.
- **Pruebas.** La suite de `#/test` incluye cinco casos: día operativo real,
  día no operativo con fecha simulada, fecha fijada por el administrador,
  fecha por defecto y zona horaria de las marcas de tiempo. Total: 35 casos.
- **Semilla.** `config.fechaSimulada` queda en `null`; los días de operación
  son viernes, sábado y domingo. Con la fecha real del 15/11/2026 (domingo)
  no aparece la franja; al quitar el domingo de `diasOperacion` aparece y la
  app usa el sábado 14/11/2026.

## Fase 3 — Pantalla del mozo

1. **Solo reglas deciden.** `js/vistas/mozo.js` pinta y aplica planes; los
   montos salen de `resumenPedido`, la división por caja de
   `dividirEnSubpedidos`, la edición de `puedeEditarPedido`/`planificarEdicion`,
   el ranking de `rankingSemana`/`rankingMes` y los sectores de
   `sectoresDeMozo` (con la fecha de operación resuelta).
2. **Pedido nuevo.** Se guarda como cabecera `pendiente-cobro` con un
   subpedido por caja, todos `pendiente-cobro`, y la mesa pasa a `ocupada`.
   `creadoEn`/`actualizadoEn` usan `timestampEnFecha(fechaOperacion)`. La
   cabecera se resume con `resumirEstadoPedido`.
3. **Edición de pedido.** Se conservan los `id` de subpedidos existentes, sus
   estados y sus `cobroId`; se actualizan ítems, montos y totales. Las cajas
   nuevas nacen `pendiente-cobro` y las cajas que desaparecen se cancelan. Si
   el pedido ya estaba cobrado, el método de pago queda fijo y las
   diferencias se guardan como `ajustes` pendientes para caja; si no estaba
   cobrado, el mozo puede cambiar el método.
4. **Ajustes persistidos.** Cada ajuste guarda `pedidoId`, `subpedidoId`,
   `cajaId`, `montoAnterior`, `montoNuevo`, `diferencia`, `sentido`
   (`cobrar`/`devolver`), `metodoPago`, `creadoPor`, `creadoEn` y queda
   `pendiente`, con `resueltoPor`/`resueltoEn` en `null`. Se aplican dentro de
   `transaccion()` junto con pedidos, subpedidos y mesas. El esquema de datos
   subió a `2` para incluir la colección `ajustes`.
5. **Alcance del mozo.** Ve todas las mesas y todos los pedidos de sus
   sectores programados para la fecha de operación, no solo los que él creó,
   para poder cubrir a un compañero. Editar sí exige ser mozo del mismo
   sector y que ningún subpedido esté `en-proceso` o posterior.
6. **Flujo móvil.** Tres secciones fijas (Mesas, Carta, Pedidos), carta con
   buscador y chips de categoría, ranking semanal/mensual que agrega al
   carrito, controles de 44 px para +/−, resumen por categoría, total grande,
   elección POS/efectivo y confirmación con “Editar” y “Volver a mi
   pantalla”. Tras guardar vuelve a “Pedidos de mi sector” con un aviso.
7. **Sincronización en vivo.** La vista se suscribe a `alCambiarDatos`; cuando
   caja o barra cambian un subpedido en otra pestaña, la lista del mozo se
   repinta sin recargar y el estado mostrado es siempre el resumen calculado.
8. **Móvil primero.** El diseño parte de 390 px (una columna, mesas en dos
   columnas, barra de carrito fija) y crece a 2–4 columnas desde 640/760 px.
   Verificado sin desbordamiento horizontal a 390 px.
9. **Caché de desarrollo.** `index.html` referencia `css/mozo.css` y
   `js/app.js` con `?v=3` para evitar que el navegador sirva versiones
   antiguas durante la revisión. Es solo caché, no una dependencia.

## Fase intermedia — Skin "Selva Neón" y cierre de la Fase 3

1. **Skin al final, sin reescribir el HTML.** `kokobombo-skin.css` se copió a
   `css/` y se carga después de `tokens.css`, `base.css`, `componentes.css`,
   `vistas.css` y `mozo.css`. En lugar de renombrar todo el marcado, se añadió
   al final del archivo una sección **ADAPTADOR** que viste los selectores
   existentes (`.app`, `.cabecera-app`, `.btn`, `.tarjeta`, `.chip`, `.toast`,
   `.mesa`, `.mozo__tabs`, `.login__tarjeta`, etc.) con la apariencia `.kb-*`.
   El marcado solo incorpora las clases `.kb-*` donde aportan estructura o
   contrato: `kb-app`, `kb-header`, `kb-brand`, `kb-user`, `kb-iconbtn`,
   `kb-tabs`/`kb-tab`/`kb-tab__count`, `kb-mesa`/`kb-mesa__num`/
   `kb-mesa__estado`/`kb-mesa__pedidos`, `kb-card`, `kb-title`, `kb-sub`,
   `kb-legend`/`kb-dot`, `kb-section`. Así se conservan los `data-accion` y
   toda la lógica.
2. **Pantallas cubiertas.** Login, catálogo `#/ui`, `#/test`, cabecera,
   pantallas de rol pendientes y las tres vistas del mozo (Mesas, Carta,
   Pedidos). `#/ui` estrena la sección “Skin Selva Neón” con mesas en sus tres
   estados, dock, tarjeta de vidrio, botones, chips y aviso, siempre en muestra
   clara y oscura.
3. **Mesas con estado derivado.** Se añadió la regla pura
   `estadoVisualMesa(mesa, pedidos)` en `js/reglas/estados.js`: devuelve
   `libre|ocupada|entregar` y el número de pedidos activos (ignora `entregado`
   y `cancelado`). La vista solo pinta `data-estado` y
   `<span class="kb-mesa__pedidos">N</span>`; no calcula reglas. Se agregaron
   cuatro casos a `#/test` (total 39).
4. **Dock y carrito.** En móvil el dock es `position: fixed` abajo (12 px +
   `safe-area`) y el carrito flotante sube a
   `calc(var(--kb-dock-h) + 24px + safe-area)`, con 12 px de separación
   verificados. En escritorio (≥ 900 px) el dock pasa a `sticky` arriba y se
   centra; se añadió `left: auto` porque el skin original fijaba `left: 50%` y
   lo desplazaba. El contador del dock se movió a `top: 3px; right: 6px` para
   no tapar icono ni etiqueta.
5. **Tokens y contraste AA.** No se cambió ningún token de color. El skin
   deriva superficies con `color-mix()`; para que las muestras claras y oscuras
   anidadas de `#/ui` no hereden el vidrio equivocado, `--kb-glass`,
   `--kb-hair`, `--kb-glow` y `--kb-shadow` se recalculan también en
   `[data-tema="claro"]` y `[data-tema="oscuro"]`. Ajustes AA: chips con
   `--gold-fuerte`; etiquetas de mesa con `--secondary-fuerte`/
   `--orange-fuerte`; botones primario y peligro con `--on-primary`/
   `--on-danger`; secundario con `--secondary-accion` + `--on-secondary`;
   contador del dock con `--on-orange`; contador de mesa en verde con texto
   oscuro fijo. Contrastes resultantes ≥ 4.5:1 en claro y oscuro.
6. **Estilos viejos retirados.** De `css/mozo.css` se eliminaron los bloques de
   navegación segmentada, leyenda, rejilla y tarjeta de mesa, que ahora vienen
   del skin; se conservaron solo la estructura y el espaciado. `.app` pasa a
   fondo transparente para dejar ver el degradado selvático del skin.
7. **Movimiento reducido.** `@media (prefers-reduced-motion: reduce)` anula
   `transform`, `transition` y `animation` en mesas, botones, tabs e
   interruptor. Verificado con emulación: `transition: none`.
8. **Caché.** `index.html` carga `mozo.css?v=4` y `kokobombo-skin.css?v=1`, y
   `app.js?v=4`. Es solo control de caché para la revisión.
9. **Verificación.** Probado en claro y oscuro a 390 px y 1280 px: login,
   catálogo, pruebas y las tres vistas del mozo; sin desbordamiento horizontal
   (`scrollWidth ≤ innerWidth`) ni errores de consola; `#/test` en 39/39;
   creación de pedido (Mesa 5, S/ 42) y confirmación con “Editar” y “Volver a
   mi pantalla” a 390 px.
10. **Pendiente conocido.** El escritorio estira el contenido del mozo porque
    `.app.kb-app .contenido` anula el ancho máximo histórico; se aceptó para no
    tocar la estructura. Los estilos heredados de `vistas.css` se mantienen
    como base y no chocan visualmente.

### Ajuste posterior: cabecera de ancho completo

Solicitado después de la revisión intermedia: el panel superior (logo,
usuario, tema, cerrar sesión) quedaba limitado al ancho del contenido
del `.kb-app` y no llegaba de borde a borde.

- **Estructura.** La cabecera se movió fuera de `.kb-app`: ahora es
  hermana de `main.kb-app`, no hija. Cada vista (`mozo.js`, `test.js`,
  `ui.js`, `pendiente.js`) renderiza `cabeceraApp()` antes de abrir
  el `div.app.kb-app`.
- **CSS.** `.kb-header` lleva `width: 100%`, `box-sizing: border-box`
  y padding lateral `max(16px, calc((100% - 1080px) / 2 + 16px))` para
  cubrir todo el ancho de la pantalla. En móvil (≤ 760 px) el padding
  lateral es `16px`.
- **Contenido de la cabecera.** El logo va a la izquierda y el usuario,
  tema y cerrar sesión a la derecha; ambos alineados con el ancho
  máximo de 1080 px en pantallas grandes. La cabecera sigue `sticky`
  arriba (z-index 30) y no tapa el contenido ni el toast
  (z-index 60, posicionado debajo de ella).
- **Verificación.** Probado en claro y oscuro a 390 px, 768 px y
  1280 px: sin desbordamiento horizontal, sin solapamiento del toast,
  cabecera fija al hacer scroll. `index.html` actualizado a
  `kokobombo-skin.css?v=2` y `app.js?v=5` para caché.

### Ajuste posterior: títulos, fechas y subtítulos (todas las pantallas)

Solicitado después de la revisión intermedia: los títulos se veían blanco
plano (sin degradado), la fecha estaba pegada al subtítulo y todo quedaba
pegado a la cabecera.

1. **Título `.kb-title`** (`css/kokobombo-skin.css`):
   - `font-weight: 700`, `font-size: clamp(1.75rem, 6vw, 2.25rem)` (28–36 px),
     `line-height: 1.05`, `font-family: Poppins`, `letter-spacing: -0.02em`.
   - `margin: 24px 0 6px` (24 px arriba desde la línea de cabecera, 6 px
     abajo hacia la fecha).
   - Degradado sin `color` puro blanco:
     - Claro: `linear-gradient(100deg, var(--text) 40%, var(--primary))`
     - Oscuro: `linear-gradient(100deg, #D8D5EE 40%, #2DD4BF)`
   - Se eliminaron reglas que pisaban el degradado:
     - `.contenido__titulo.kb-title` y `.mozo__vista-cabecera h1.kb-title` etc.
       en el adaptador del skin (ya no redeclaran degradado).
     - `font-size: var(--texto-xl)` de `.mozo__vista-cabecera h1` y
       `.mozo__contexto-datos h1` en `css/mozo.css`.
     - `font-size: var(--texto-2xl)` de `.contenido__titulo` en
       `css/vistas.css`.

2. **Fecha `.kb-fecha`** (nueva clase):
   - `display: block`, `margin: 6px 0 0`, color `--text-muted`, peso 400,
     `var(--texto-sm)`.
   - El día va en `<strong>` con color `--text` y peso 600.
   - Ejemplo: `<strong>Domingo</strong> 15 de noviembre de 2026`.
   - Helpers en `js/core/formatos.js`: `formatearFechaDia()` y
     `formatearFechaSinDia()`.

3. **Subtítulo `.kb-sub`**:
   - `margin: 4px 0 0`, color `--text-muted`, peso 400, `var(--texto-sm)`.
   - Separado de la fecha (antes iban juntos en un mismo párrafo).

4. **Markup actualizado**:
   - `js/vistas/mozo.js` (vista "Mis mesas"): título + `<p class="kb-fecha">`
     + `<p class="kb-sub">`.
   - `js/vistas/ui.js`, `js/vistas/test.js`, `js/vistas/pendiente.js`:
     título + `.kb-sub` (sin fecha, sin cambios de estructura).
   - Caché: `kokobombo-skin.css?v=4`.

5. **Verificación**: 390 px y 1280 px, claro y oscuro; título con degradado
   (nunca blanco puro), fecha legible (AA), sin desbordamiento horizontal,
   `#/test` en 39/39, sin errores de consola.

### Ajuste posterior: corrección de errores de la IA anterior

La IA anterior introdujo dos errores que rompían la carga de vistas:

1. **`js/vistas/test.js` línea 13**: llamada a `contextoOperacion()` a nivel de
   módulo (`const op = contextoOperacion();`), que se ejecutaba antes de que
   la capa de datos se inicializara. Movido `const op = contextoOperacion();`
   dentro de `render()`.

2. **`js/vistas/ui.js` línea 384**: uso de `operacion.fecha` sin llamar a la
   función importada. Añadido `const operacion = contextoOperacion();` al
   inicio de `render()`.

3. **`js/vistas/admin.js`**: `seccionDashboard()` referenciaba `op` fuera de ámbito.
   Se añadió `const op = contextoOperacion()` dentro de la función para que
   `op.fecha` esté disponible al renderizar el subtítulo de la fecha.

4. **`js/vistas/barra.js`**: Faltaba la importación de `alCambiarDatos` desde
   `datos.js`. Se añadió en la importación principal para que la suscripción
   a cambios de datos funcione correctamente.

También se completó el estilo unificado de **título + fecha + subtítulo** en
**todas** las pantallas:
- `mozo.js`: "Mis mesas", "Mesa N", "Pedidos de mi sector", estados vacíos.
- `ui.js`: "Catálogo de componentes".
- `test.js`: "Pruebas de reglas".
- `pendiente.js`: Caja, Barra, Admin, Almacén (usa `vistaPendiente`).

Se eliminó el `border-image: linear-gradient(...)` de `.cabecera-app` y `.kb-header`
en `kokobombo-skin.css` para evitar la "raya blanca degradada" en la cabecera
del modo oscuro; el borde ahora usa `border-bottom: 1px solid transparent`.

Caché actualizada: `kokobombo-skin.css?v=9`, `app.js?v=11`.

Verificación final:
- 39/39 pruebas pasan en #/test.
- 0 errores de consola.
- Sin desbordamiento horizontal a 390 px y 1280 px, claro y oscuro.
- Título con degradado (nunca blanco plano), fecha con día en negrita,
  subtítulo en --text-muted, márgenes correctos (24/6/4/20 px).
  Sin raya blanca degradada en la cabecera.

## Fase 8 — Pulido y revisión final

1. **README.md creado**. Incluye: cómo ejecutar (`python3 -m http.server 8080`), tabla de usuarios de demostración por rol con credenciales, pasos para probar el flujo completo con 4 ventanas (mozo, caja, barra, admin), páginas adicionales (#/ui, #/test, #/almacen), resumen de reglas de negocio, criterios de accesibilidad y diseño, y enlace a DECISIONES.md.

2. **Duplicación de funciones de conciliación eliminada**. `js/reglas/inventario.js` exportaba `sobranteEsperado(inicial, vendido, merma)` (3 args) y `diferenciaSobrante`; `js/reglas/conciliacion.js` exporta `sobranteEsperado(inicial, entregado, vendido, merma)` (4 args) y `diferenciaSobrante`. Se eliminaron las de `inventario.js` (versión simplificada solo para stock de almacén) y se unificó el uso en `conciliacion.js` (versión completa para conciliación). `js/reglas/pruebas.js` actualizado para importar desde `conciliacion.js` y usar 4 args con `entregado=0` en el caso simple. `js/vistas/admin.js` y `js/vistas/almacen.js` ya usaban `conciliacion.js`.

3. **CSS sincronizado**. `kokobombo-skin.css` (raíz) copiado desde `css/kokobombo-skin.css` para que ambos archivos sean idénticos (el HTML carga el de `css/`).

4. **Validación de JSON**. Los 17 archivos de `/data/` validados con `python3 -m json.tool`.

5. **Iconografía completa**. Todos los `icono("nombre")` usados en JS tienen su `<symbol id="i-nombre">` en el sprite SVG de `index.html`.

6. **Accesibilidad y contraste**. Verificado que:
   - Tokens `--on-*`, `--secondary-accion`, `--*-fuerte` garantizan AA en botones y etiquetas.
   - Estados usan color + icono + texto (clase `.etiqueta--<estado>`).
   - Foco visible con `--foco` en `:focus-visible`.
   - Reducción de movimiento en `base.css` y `kokobombo-skin.css`.
   - Skip link funcional en `index.html`.
   - Cifras con `font-variant-numeric: tabular-nums`.

7. **Responsive**. Puntos de quiebre según `diseno.md §11`: 390 px (mozo), 640/760/900 px (breakpoints internos), 1280 px (admin/almacén). Verificado en código: `mozo.css`, `vistas.css`, `kokobombo-skin.css` usan `max-width: 1080px` para `.kb-app` y `width: min(440px, calc(100% - 24px))` para el dock.

8. **Sin dependencias externas**. Fuentes locales (`.woff2`), imágenes PNG locales, sprite SVG inline, sin CDN.

9. **DECISIONES.md completado**. Este archivo registra todas las decisiones de las Fases 0–8 según la regla de trabajo.

## Fase 9 — Alineación con los documentos del proyecto

Revisión solicitada: «arreglar para que el proyecto se alinee con los mds».
Se interpretó como corregir defectos de ejecución y completar comportamiento ya
documentado, conservando arquitectura, nombres de archivo y lenguaje visual.

### 9.1 Datos de demostración alineados con la documentación

- Fechas de operación normalizadas a `2026-11-14` en `/data` (pedidos,
  subpedidos, cobros, turnos, mermas y movimientos). La programación conserva
  sus fechas históricas para mostrar exacta/semana.
- Sectores definitivos: **Segundo piso**, **Zona entrada pagada**,
  **Zona promociones** y **Barra** (4). Mesas: **20**.
- Pedidos reasignados a pares mesa/sector válidos; `Barra` añadida a todas las
  entradas de programación.
- `sub-003-a` pasó de `cobrado` a `pendiente-cobro` para que exista cola real de
  cobro en caja.
- `js/reglas/pruebas.js` actualizado: la suite espera 4 sectores (39/39).

### 9.2 Correcciones críticas de ejecución

1. **Bucle infinito al notificar datos** (`js/core/datos.js`): `notificar()`
   recorría el `Set` vivo de oyentes; si un oyente se desuscribía o suscribía
   durante la notificación, el recorrido podía reentrar indefinidamente. Ahora
   itera sobre una copia (`[...oyentes]`).
2. **Modales nativos visibles por defecto** (`css/componentes.css`):
   `dialog.modal:not([open]) { display: none; }` y `::backdrop` transparente.
   `abrirModal`/`cerrarModal` ahora reconocen `<dialog>` nativo.
3. **`transaccion(...).then(...)` sobre una función síncrona** en caja, barra y
   mozo: se eliminó el encadenamiento inválido; el guardado y los avisos se
   ejecutan de forma síncrona dentro de `try/catch`.
4. **Layout de admin/almacén en escritorio**: contenido con `overflow-x: auto`
   para evitar pestañas y tablas cortadas; pestañas con desplazamiento
   horizontal accesible.
5. **Acceso a `#/test`**: solo administrador; un mozo es redirigido a su vista.

### 9.3 Caja

- Nuevo módulo puro `js/reglas/reportes.js` con `reporteCaja(...)`.
- Semántica corregida: el **conteo inicial ya incluye** lo entregado antes de
  abrir el turno. El reporte solo suma entregas posteriores a `turno.abiertoEn`.
  `esperado = inicial + entregado − vendido − merma − devuelto`;
  `diferencia = contado − esperado`.
- Interfaz de reporte, cierre de turno con conteo final, registro de mermas,
  marcas de tiempo y refresco de datos.
- La cola solo muestra cobros pendientes y se vacía al confirmar.

### 9.4 Barra

- Se excluyen subpedidos `entregado`: el último toque los retira de la cola.
- Merma con selector de producto y `ubicacionId` correctos.
- Se eliminó «MESA UNDEFINED»: mesa y sector se resuelven por `sub.pedidoId`
  cuando el subpedido no los trae.
- Cronómetros calculados sobre la fecha de operación, con mínimo 0.

### 9.5 Almacén

- Se importa `cerrarSesion` (faltaba).
- Entregas y recepción de sobrantes generan movimientos de inventario con
  validación de stock.
- Diferencias de conciliación desde `filasConciliacion()`; cálculo de stock
  esperado corregido.
- Historial y suscripción a cambios de datos con limpieza correcta al salir.

### 9.6 Administración

- Dashboard con ventas, ranking, mermas reales y «Ventas por sector».
- CRUD de sectores y mesas, usuarios con asignaciones, cajas (categorías,
  sectores, grupo), grupos y programación.
- Control de caja, filtro/confirmación/observación de mermas y reportes con
  `conciliarProducto`.
- Configuración con logo, nombre, ciudad, fecha simulada y días de operación;
  la cabecera refleja los cambios al guardar.
- Corregido el filtro de mermas del dashboard: usa `m.fecha`, no `m.creadoEn`.

### 9.7 Documentación, caché y verificación

- `README.md` actualizado: usuarios reales (`admin`, `caja1`, `caja2`,
  `mozo1..4`, `bart1`, `bart2`, `atencion1/2`, `almacen`), 4 sectores/20 mesas,
  fecha simulada y nuevas capacidades de caja/administración.
- `kokobombo-skin.css` de la raíz sincronizado con `css/kokobombo-skin.css`.
- Versiones de caché unificadas en `index.html` (`mozo.css?v=12`,
  `kokobombo-skin.css?v=12`, `app.js?v=12`).
- Verificación: `node --check` sin errores; `#/test` 39/39; smoke de todas las
  rutas/roles sin errores de consola; flujo mozo → caja → barra comprobado en
  pestañas con almacenamiento compartido, incluyendo creación de pedido y
  aparición del subpedido en la cola de caja.

## Rediseño visual global — Skin v2 «Selva Neón» (transversal, sin avanzar de fase)

Encargo: unificar todo el proyecto con un lenguaje visual moderno tocando solo
estilos y marcado (`class`, `data-*`, `aria-*`). No se modificó lógica, reglas,
datos ni rutas.

### R.1 Carga de estilos y estrategia de adaptación

- Se añadió `css/kokobombo-skin-2.css` y se carga **después** de
  `css/kokobombo-skin.css` en `index.html`. La v1 queda como base y la v2 la
  refina; no se duplican reglas innecesarias.
- La v2 contiene el contrato `.kb-*` y, al final, un **adaptador** para el
  marcado existente. Se eligió añadir clases `.kb-*` al HTML generado por JS en
  lugar de renombrar selectores antiguos, porque así no se rompe ningún
  comportamiento ni consulta del DOM.
- Selectores antiguos adaptados (sin renombrarlos en JS):
  - `.admin__menu`, `.admin__tab`, `.admin__contenido`, `.admin__cifras`,
    `.admin__cifra`, `.admin__graficas`, `.admin__grafica`, `.admin__barra*`,
    `.admin__tabla`.
  - `.almacen__menu`, `.almacen__tab`, `.almacen__contenido`,
    `.almacen__tabla`, `.almacen__formulario`, `.almacen__pie`.
  - `.caja__fila`, `.caja__cola`, `.caja__detalle`, `.caja__resumen`,
    `.caja__reporte-tabla`, `.caja__montos`, `.caja__monto*`, `.caja__dif--*`.
  - `.barra__lista`, `.barra__tarjeta`, `.barra__item`, `.barra__monto`,
    `.barra__cronometro`.
  - `.btn`, `.btn--primario`, `.btn--peligro`, `.tarjeta`, `.login__tarjeta`,
    `.franja-demo` (sustituida por `.kb-demo` en el marcado).

### R.2 Fuera el blanco puro

- `--surface` pasó de `#FFFFFF` a `#F8FAF3` y `--overlay` se deriva de `--bg`
  con `color-mix`, por lo que las tarjetas y capas translúcidas ya no son
  blancas.
- El texto usa `--kb-t1` (texto + tinte de marca) y `--kb-t2` (apoyo); títulos y
  cifras en `--kb-t1`, sin `#fff`.
- Quedan `#fff` solo donde el encargo lo permite: texto sobre botones rellenos
  (`--on-*` y `.btn--primario/.btn--peligro/.kb-btn--*`), previsualización de
  impresión y reglas `@media print`.
- Jerarquía de cifras: dorado (`--gold`) para dinero, verde azulado
  (`--info`/`--secondary`) para positivo y rojo (`--danger`) para faltantes.
  Las tablas usan `data-signo="neg|pos|cero"` con punto de color y sin depender
  solo del color.

### R.3 Administrador

- `#/admin` ahora es `.kb-admin` + `.kb-sidebar` + `.kb-nav__item` con
  `aria-current="page"` y `aria-selected` sincronizados al cambiar de sección.
- Dashboard en rejilla: KPIs `.kb-kpis > .kb-kpi[data-tono]` con icono,
  etiqueta, valor en degradado y delta; gráficos de hora, caja, sector y ranking
  con `.kb-bar` y `--v` calculado en la vista (solo presentación); ranking a
  todo el ancho. En móvil el panel lateral pasa a pestañas horizontales y los
  gráficos a una columna con `minmax(0, 1fr)`.
- Reportes de administración con `.kb-tablewrap`, `.kb-table`, columnas `.num`,
  `data-signo`, `<tfoot>` de totales y cabecera con logo, negocio y fecha.

### R.4 Caja

- `.kb-split` para cola y detalle alineados arriba; se eliminó el rectángulo
  claro previo y se redujo el halo morado de las tarjetas.
- Cola como `.kb-ticket` (mesa circular, detalle, monto dorado) con
  `role="listbox"`/`option` y `aria-selected`.
- Total a cobrar con `.kb-total`; «Resumen del turno» convertido a `.kb-table`
  con cifras a la derecha y total en `<tfoot>`.
- Reporte de caja con cabecera (logo, caja, fecha, turno), tabla `.kb-table`,
  diferencias con `data-signo` y `<tfoot>` de totales. El modal de cierre usa la
  misma tabla dentro de `.kb-tablewrap`.

### R.5 Resto de vistas

- **Mozo:** `.kb-reveal` escalonado en mesas, productos y pedidos; se conservan
  los estados con color, icono y texto.
- **Barra:** título de vista, tarjetas grandes `.kb-card/.kb-reveal`, rejilla
  `repeat(auto-fit, minmax(340px, 1fr))`, borde y tinte por estado
  (`pendiente` dorado, `en-proceso` azul, `por-entregar` verde) y alerta.
- **Almacén:** mismo panel lateral que administración, pestañas `.kb-nav__item`,
  tablas `.kb-table` responsivas, conciliación con `.num`, `data-signo` en las
  diferencias y `<tfoot>`; cabecera de reporte con logo y fecha.
- **Login:** tarjeta `.kb-card/.kb-reveal` y título `.kb-title`.
- **`#/ui`:** nueva sección de muestra con KPIs, barras, ticket, total y panel
  lateral; la tabla de ejemplo usa `.kb-table` y `data-signo`.
- **`#/test`:** conserva su estructura, ahora con `.kb-card` y `.kb-title`.

### R.6 Franja de modo demostración

- `.franja-demo` se reemplazó por `.kb-demo`: una sola línea, chip pequeño y
  texto con la fecha de operación. En móvil el texto se recorta con puntos
  suspensivos (`max-width: 60vw`). `mozo.js` actualiza `.kb-demo` en lugar de la
  franja antigua.

### R.7 Movimiento y responsive

- `.kb-reveal` con `style="--i:N"` y retardo de 60 ms por elemento.
- `prefers-reduced-motion` ya desactiva animaciones y transiciones en la base;
  la entrada escalonada respeta esa preferencia.
- `html, body { overflow-x: clip; }` y `min-width: 0` en rejillas evitan scroll
  horizontal. El sidebar móvil ya no ocupa `100dvh`: se limita a su contenido.
- Las tablas numéricas usan `white-space: nowrap` solo en celdas `.num`.

### R.8 Impresión

- `@media print` fuerza fondo blanco, texto `#111`, sin sombras, halos ni
  `backdrop-filter`; oculta cabecera, pestañas, panel lateral, franja demo y
  acciones de caja. Los reportes (caja, almacén y administración) salen en claro.
- Verificado con `emulateMedia({ media: "print" })` esperando el fin de la
  transición de color: `body` y celdas computan `rgb(255,255,255)` con texto
  `rgb(17,17,17)`.

### R.9 Verificación

- `node --check` sobre todo `js/` sin errores.
- `#/test`: **39/39** casos, 100 % de cumplimiento.
- Smoke de admin, caja, barra, mozo y almacén en claro y oscuro a 390, 768 y
  1280 px: sin scroll horizontal de página y sin errores de consola.
- Capturas revisadas de dashboard (claro/oscuro), caja (claro/oscuro, impresión),
  barra, almacén, mozo, login y `#/ui`.

### R.10 Pendientes / límites

- Las cifras del dashboard siguen siendo presentacionales: se calculan en la
  vista a partir de los datos existentes; no se añadieron reglas nuevas.
- La vista previa de impresión depende del navegador; el CSS cubre los reportes
  principales, pero no se añadió una hoja de impresión independiente.
- `kokobombo-skin.css` se mantiene cargada para no romper componentes antiguos;
  una limpieza futura podría absorberla en la v2.

### R.11 Pulido posterior (alineación, títulos, etiquetas)

- **Un ancho por pantalla.** Se definieron `--kb-max: 1280px` (admin, almacén y
  caja) y `--kb-max-angosto: 1080px` (mozo, barra, `#/ui`, `#/test`), con
  `--kb-gutter: 16px`. La cabecera usa el mismo carril que el panel mediante
  `#app:has(...) .kb-header`, sin tocar el router ni añadir lógica.
  - Admin y almacén: panel de 1280 con guía lateral de 16 px; la cabecera
    comparte ese carril (el contenido interno sigue desplazado por el sidebar).
  - Caja: `.app.caja-app` y su `.contenido` pasan a 1280; cabecera y panel
    comparten borde interior.
  - Mozo, barra, `#/ui` y `#/test`: app y contenido a 1080, con la cabecera en
    el mismo carril.
- **Título con degradado.** `[data-tema] .kb-title` recupera el degradado
  (texto → primario → secundario) y gana a las reglas de tema que lo dejaban en
  color sólido. Se añadió `width: fit-content` para que el degradado se lea
  sobre el texto y no sobre todo el carril. En impresión se anula el degradado y
  se fuerza texto oscuro.
- **20 px tras la fecha.** `.kb-fecha` y `.kb-title + .kb-sub` llevan
  `margin-bottom: 20px`, de modo que el primer bloque de contenido respira
  respecto a la fecha en todas las pantallas.
- **Etiquetas de gráficos.** `.kb-bar__label` admite hasta 2 líneas
  (`-webkit-line-clamp: 2`) y la columna se amplió a `minmax(150px, 1.75fr)`.
  Los nombres de caja, sector y producto llevan `title="..."` con el texto
  completo por si el espacio sigue siendo insuficiente.
- **Icono y duplicados.** «Sectores y mesas» usa un nuevo icono de cuadrícula
  (`#i-cuadricula` en el sprite). Se eliminó la fecha repetida del pie del menú
  lateral de administración; la fecha queda solo en el encabezado de la vista.
- **Verificación.** `node --check` sin errores; `#/test` 39/39; smoke de 30
  combinaciones rol × ancho (390/768/1280) × tema sin overflow ni errores de
  consola; impresión de caja en blanco con texto `#111`. Capturas revisadas en
  claro y oscuro de admin, almacén, caja, mozo, barra y `#/ui`.

## Fase 10 — Biblioteca de componentes `.kb-*` (transversal, sin tocar lógica)

Objetivo: reutilizar los mismos controles en todas las vistas y eliminar el CSS
de formularios y tablas escrito a mano por pantalla.

### K.1 Archivo y orden de carga

- Nueva hoja `css/kokobombo-components.css`, cargada **después** de
  `css/kokobombo-skin-2.css` en `index.html` (`?v=1`). Solo usa tokens
  existentes y `color-mix()`, por lo que funciona en claro y oscuro sin duplicar
  reglas.
- La hoja declara su contrato en el encabezado:
  - Formulario: `.kb-form > .kb-field[--wide] > .kb-label + (.kb-input | .kb-select | .kb-textarea | .kb-chips)`, con `.kb-hint`, `.kb-error`, `[aria-invalid]` y `.kb-actions`.
  - Selección: `.kb-chips > label.kb-chipcheck > input[type=checkbox|radio] + span`.
  - Interruptor: `label.kb-switch > input[type=checkbox] + span`.
  - Búsqueda: `.kb-toolbar > .kb-search` + filtros.
  - Tablas: `.kb-table.kb-table--stack` con `data-label` en cada `td`, envuelta en `.kb-tablewrap`.
  - Etiquetas: `.kb-tags > .kb-tag[data-tono]`; acciones: `.kb-rowactions > .kb-iconbtn.kb-iconbtn--sm[--danger]`; vacío: `.kb-empty`.

### K.2 Selectores y helpers

- `js/core/componentes.js`: nuevo `chipsHtml(lista, { valor, etiqueta, tipo, seleccionados, name })`, que genera `.kb-chips > .kb-chipcheck` y sirve para listas múltiples y para radios de elección única.
- Filtro global de tablas en `iniciarComponentes()`: cualquier `input[data-filtro-tabla="#tabla-x"]` oculta filas por texto normalizado, respeta `data-filtro-fijo="true"` y muestra `[data-sin-resultados]` cuando no queda ninguna. Elimina el repetir filtros por vista.
- `admin.js`: `listaIds()` acepta `<select>` y contenedores `.kb-chips`; `marcarSeleccion()` restaura el estado en ambos. Los `id` originales (`#usr-*`, `#caja-*`, `#grupo-*`, `#prog-*`, `#ent-*`, `#merma-*`, etc.) se conservan para no romper handlers, datos ni rutas.
- Se eliminaron las clases de formulario/tabla propias de cada vista del marcado y del CSS: `admin__tabla`, `admin__formulario`, `admin__acciones`, `almacen__tabla`, `almacen__formulario`, `almacen__acciones`, `almacen__input-contado`, `caja__tabla-resumen`, `caja__reporte-tabla`, `mozo__buscador`, `mozo__chips`, `campo__*`, entre otras. La regla «si un patrón se repite 2 veces, se vuelve componente» se aplicó a filtros, formularios de tres campos y tablas de reporte.

### K.3 Tablas y desbordes

- El apilado pasa de 760 a **1024 px**, de modo que 768 ya muestra cada fila como tarjeta y no aparece scroll horizontal interno.
- Nueva variante `.kb-table--compact` (fuentes y `padding-inline` menores, encabezados que pueden partir palabra) para reportes de muchas columnas: reportes y conciliación de administración, reporte y cierre de caja y conciliación de almacén. La tabla de conciliación queda exactamente al ancho disponible a 1280.
- A 390 cada fila es una tarjeta con `data-label`; el `tfoot` apilado usa el mismo formato con borde dorado. Los listados dentro de celdas usan `.kb-tags` y las acciones `.kb-rowactions`; el vacío usa `.kb-empty` (con `hidden` para el estado «sin coincidencias»).
- La franja de pestañas de administración sigue siendo un scroll horizontal **interno** de su propio carril; la página mide 390 px y no desborda.

### K.4 Accesibilidad y foco

- El foco se declaró con `:focus-visible`, pero Chromium no siempre lo aplica en
  `<input type="date">`; se añadió también `:focus` en `.kb-input`, `.kb-select`,
  `.kb-textarea`, `.kb-chipcheck` y `.kb-switch`, de modo que el indicador
  (borde primario + halo, o anillo dorado en chips e interruptor) siempre
  aparece. Los errores mantienen `aria-invalid="true"` y `.kb-error`.
- Barrido de teclado con Tab en 30 vistas (login, admin en sus 8 secciones, caja
  con modal de merma, almacén en sus 4 pestañas, mozo y barra con modal) en claro
  y oscuro a 1280 px: todos los controles se alcanzan y todos muestran indicador
  visible; `Space` alterna chips e interruptores y `Enter` envía el login.

### K.5 Catálogo y verificación

- `#/ui` se actualizó con formulario completo (campo, select, textarea, chips de
 checkbox y radio, interruptor, ayuda, error y acciones), toolbar con búsqueda,
  etiquetas por tono, acciones de fila, tabla responsiva con `data-label`,
  `rowactions` y estado vacío, en claro y oscuro.
- `node --check` en todo `js/` sin errores.
- `#/test`: **39/39** casos, 100 %.
- Smoke de 96 combinaciones (admin con sus 8 secciones, caja, almacén con 4
  pestañas, mozo, barra y `#/ui`; 2 temas × 3 anchos): sin scroll horizontal de
  página, sin scroll interno en tablas, sin `td` sin `data-label`, sin errores de
  consola. Se verificaron además el interruptor de usuario, el filtro de usuarios
  y los chips de cajas.
- Capturas revisadas en claro y oscuro: login, admin (usuarios, cajas,
  programación, reportes), caja (resumen y modal de merma), almacén
  (stock y conciliación), mozo, barra y `#/ui`.

### K.6 Pendientes

- `.kb-iconbtn--danger` está definido y se muestra en `#/ui`, pero las vistas
  actuales todavía no tienen acciones de borrado; cuando existan, deben usar
  `.kb-rowactions` + `--danger` y confirmación antes de eliminar.
- `kokobombo-skin.css`, `componentes.css` y `vistas.css` se mantienen cargados
  para no romper reglas antiguas; una futura limpieza puede retirar lo que ya no
  se use.

## Fase 10 — Cajas/barras configurables, apertura, relleno, notificaciones y stock doble

Se implementaron las siete mejoras solicitadas, en el orden acordado.

### 1. Varias barras por caja

- En Admin → Cajas, el antiguo selector único "Barra destino" se sustituyó por
  chips de **"Barras disponibles"** (`#caja-barras`). Se requiere al menos una.
- El array `barraIds` guarda todas las seleccionadas. `barraId` se mantiene como
  la primera de la lista para no romper el enrutamiento ni las pruebas
  existentes; el orden de los chips define el destino por defecto.
- `barrasDisponibles()` y `barraPrincipal()` en `js/reglas/enrutamiento.js`
  aceptan ambos formatos. `dividirEnSubpedidos()` propaga `barraIds` a cada
  subpedido y `mozo.js` sincroniza la selección al confirmar.
- La tabla y el formulario de cajas muestran las barras disponibles; al guardar
  una caja se completa `cajaId` de las barras que aún no tenían caja vinculada.

### 2. Configuración de barras

- Admin → Barras ahora tiene tres campos numéricos juntos: **cajas máximas**
  (`cajasMax`), **máximo de atención en barra** (`personalAtencion`) y
  **máximo de bartenders** (`maxBartender`). `personalBarra` queda como campo
  heredado sincronizado con `maxBartender` para compatibilidad.
- Validación: `cajasMax` entero entre 1 y el número de cajas; atención +
  bartenders ≤ 20. En la vista, `maxBartender` lee `personalBarra` como
  fallback para datos antiguos.

### 3. Programación sin grupos de atención

- El título de la vista de barra pasó de "Barra · Grupo de atención" a
  "Barra · «nombre de la barra»". Programación sigue trabajando solo con
  mozos, barras y sectores.

### 4. Apertura de turno con conteo

- Nuevo modal `#modal-apertura`: lista los productos activos de las categorías
  de la caja con el stock actual y un campo editable de **conteo inicial**, más
  **efectivo inicial** y **POS inicial**.
- `turno.conteoInicial` guarda el conteo; `turno.apertura` guarda ambos montos,
  su total, quién registró y cuándo. **No se muta `inventario`**: el dinero de
  apertura es información del turno y alterar el stock rompería la
  conciliación (`esperado = inicial + entregado − vendido − merma − devuelto`).
- La unicidad del turno se comprueba por `cajaId + fecha`, no por un id con
  formato fijo (los turnos sembrados usan otro patrón). Si el turno estaba
  cerrado se reapertura conservando el mismo id; si está abierto se avisa.
- `reporteCaja` ya usaba `conteoInicial` cuando existe, así que el cierre sigue
  calculando la diferencia sobre el conteo real declarado al abrir.

### 5. Pedido de relleno al almacén

- Botón "Pedir relleno al almacén" en Caja → modal `#modal-relleno`: muestra
  pedidos pendientes de la caja y permite elegir producto/cantidad (sugerida
  hasta el máximo de caja) con observación.
- Cada pedido crea una entrada en `solicitudesAlmacen` con
  `tipo: "relleno"`, `destino: cajaId` y `destinoEtiqueta`. En almacén la
  aprobación trata como compra solo `tipo === "compra"` o `destino ===
  "almacen"`; los rellenos se aprueban como **entrega** (`origen: "almacen"`,
  `destino: cajaId`) y suman al stock de la caja.

### 6. Notificaciones

- Nuevo módulo `js/reglas/alertas.js` con `limitesDe`, `ubicacionAlmacen`,
  `ubicacionCaja`, `ubicacionBarra`, `alertasStock` y `notificacionesPara`.
- `cabeceraApp(..., { notificaciones: true })` añade la campana en caja,
  admin, almacén y barra; el panel lista avisos de stock y de solicitudes
  pendientes según el rol (cajero: su caja; admin/almacén: todo el local).
- Las barras leen el mismo stock que su caja. Para no duplicar avisos se
  deduce por `stock + producto`, conservando la etiqueta de la caja, que
  aparece primero.

### 7. Dos pares de mínimos/máximos

- `minStock`/`maxStock` siguen siendo los límites de **almacén**; los nuevos
  `minStockCaja`/`maxStockCaja` gobiernan caja/barra, con fallback a los de
  almacén cuando faltan. Se cargaron en los 28 productos de la semilla,
  incluidas frutas y productos de cócteles.
- Admin → Productos es una sección nueva con formulario y tabla de los cuatro
  límites; valida que mínimo ≤ máximo en ambos pares (máximo 0 = ilimitado).
- Se subió `ESQUEMA_DATOS` de 3 a 4 para descartar `localStorage` de esquemas
  anteriores que no contiene los nuevos campos.

### Correcciones drive-by

- `css/tokens.css` tenía `.` donde debía haber `;` en varias declaraciones;
  se corrigió y se añadieron variables derivadas suaves/fuertes usadas por los
  estados de notificación.
- Se definieron los iconos `i-copa` y `pedido` (alias de `lista`) que ya se
  usaban en vistas pero no existían en el sprite.
- Se añadió `.kb-check` para la casilla "Producto activo" y se ajustó el
  ancho del campo de conteo en el modal.

### Verificación

- `node --check` en todos los módulos JS y `python3 -m json.tool` en los JSON
  modificados: sin errores.
- `#/test`: **45/45** casos, 100 %. Se añadieron 6 casos para límites dobles,
  alertas por categoría, dedupe, notificaciones por rol y `barraIds`.
- Pruebas en navegador sobre `http://localhost:8080` sin errores de consola:
  - Admin: campana con avisos, secciones Cajas/Barras/Productos/Programación,
    guardar caja con dos barras (`barraId` + `barraIds` correctos).
  - Caja: campana, reapertura de turno con 18 conteos, `apertura`
    `{ efectivo: 50, pos: 10, total: 60 }` y primer conteo `7` guardados sin
    tocar el inventario; pedido de relleno enviado.
  - Almacén: campana, solicitud `relleno` visible y aprobada como entrega a
    `caja-cerveza`.
  - Barra: campana y cabecera "Barra · Barra de cerveza y bebidas", sin el
    antiguo "Grupo de atención".

## Fase 11 — Enrutamiento por barra, cierre con dinero, insumos y relleno desde barra

1. **Barra destino por categoría.** `dividirEnSubpedidos` agrupa ahora por
   `cajaId + barraId` usando `categoria.barraId` (con respaldo en la primera
   barra de la caja si la categoría no la tiene entre sus disponibles). Si dos
   categorías de la misma caja van a barras distintas se crean subpedidos
   separados, de modo que un bartender no recibe cerveza ni atención en barra
   recibe tragos. Se añadió `barraParaCategoria` en `js/reglas/enrutamiento.js`.
2. **Tipo y límites de barra.** Nuevo módulo puro `js/reglas/barras.js` con
   `limitesBarra`, `personalAsignado`, `cajasAsignadas`, `rolesPermitidos`,
   `validarPersonalBarra`, `validarCajaBarra` y `validarMiembrosBarra`.
   - El tipo de barra (`bartender`, `atencion_barra`, `mixta`) determina qué
     rol puede asignarse: un bartender no entra a una barra de solo atención.
   - Al guardar un usuario se valida el aforo de bartenders/atención; al
     guardar una caja se valida `cajasMax`; al guardar una barra se validan
     sus miembros y que no se baje `cajasMax` por debajo de las cajas ya
     asignadas. La lista `miembros` de la barra sincroniza `usuario.barraId`.
3. **Cierre con efectivo y POS.** `#modal-cierre` añade efectivo final y POS
   final, con resumen en vivo del esperado (`apertura + ventas`) y su
   diferencia. El turno guarda `cierre: { efectivo, pos, total,
   aperturaEfectivo, aperturaPos, diferenciaEfectivo, diferenciaPos,
   registradoPor, contadoEn }`. La apertura sigue comparando el conteo
   inicial contra el último turno cerrado anterior (`turnoAnteriorCerrado` y
   `compararApertura` en `js/reglas/conciliacion.js`), mostrando columnas
   "Cierre anterior" y "Diferencia".
4. **Conteo opcional de insumos.** Nueva categoría semilla `insumo` con
   productos de cóctel (`esInsumo: true`) e inventario de almacén y caja de
   tragos. `config.conteoInsumos` (Admin → Configuración) decide si aparecen
   en apertura, cierre y reporte; `reporteCaja` recibe `incluirInsumos`.
5. **Relleno desde barra.** La vista de barra incorpora el mismo modal de
   relleno. La solicitud usa `destino: barra.cajaId` y
   `destinoEtiqueta: "Barra · …"`, porque el stock de la barra vive en su caja
   vinculada; almacén la aprueba como entrega normal. Se añadió el permiso
   `pedir-relleno` a bartender y atención en barra.
6. **Alertas y etiquetas.** La alerta de stock se dispara al llegar al mínimo
   exacto (`cantidad <= min`). El dedupe por `stock + producto` conserva la
   etiqueta de caja para administración/caja y la de barra para el personal de
   barra, que es la que reconoce.
7. **Esquema.** `ESQUEMA_DATOS` sube de 4 a 5 para descartar `localStorage`
   anterior sin los insumos ni los nuevos campos de cierre.

### Verificación

- `node --check` en todos los módulos modificados y validación de los JSON:
  sin errores.
- `#/test`: **52/52** casos, 100 %. Se añadieron casos para enrutamiento por
  `categoria.barraId`, límites de personal/cajas, compatibilidad rol-tipo de
  barra, comparación con el cierre anterior, alerta en el mínimo exacto y
  etiqueta de barra en notificaciones.
- Navegador (`http://localhost:8080`), sin errores de consola:
  - Admin: opciones de tipo de barra, campos de límites y casilla de conteo de
    insumos.
  - Caja: cierre con 18 conteos y dinero final; `turno.cierre` persistido con
    diferencias contra apertura; apertura con columnas de cierre anterior.
  - Barra: botón y modal de relleno con productos de tragos; solicitud creada
    con `destino: caja-tragos` y etiqueta "Barra · Barra de tragos".
