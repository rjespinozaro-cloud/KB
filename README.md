# Kokobombo Tarapoto — Sistema de Pedidos, Cobro y Atención

Prototipo front-end completo (HTML + CSS + JavaScript ES modules) para un local nocturno que opera **viernes, sábado y domingo**. Incluye flujos de mozo, cajero, barra (bartender y atención en barra), administrador y almacén.

## Características principales

- **Solo front-end**: sin backend, sin base de datos, sin dependencias externas.
- **Datos en JSON**: semilla en `/data`, persistencia simulada en `localStorage`.
- **Reglas de negocio en JS**: módulos puros en `/js/reglas`; las vistas solo llaman a las reglas.
- **Panel de administración completo**: dashboard con ventas/ranking/mermas por sector, alta y edición de sectores/mesas, usuarios, cajas con **varias barras disponibles**, barras con aforo (cajas máximas, atención y bartenders), productos con límites dobles, programación, mermas y configuración del local.
- **Apertura y cierre de caja con conteo**: el turno se abre con conteo físico, efectivo/POS inicial y comparación contra el cierre anterior; el cierre registra conteo final, efectivo/POS contado y sus diferencias. Reporte por producto (`esperado = inicial + entregado − vendido − merma − devuelto`).
- **Conteo opcional de insumos**: Admin → Configuración activa el conteo de frutas, hierbas y demás insumos de cóctel en apertura, cierre y reporte.
- **Pedidos de relleno**: la caja y la barra solicitan productos al almacén; almacén aprueba (entrega) o rechaza. Las solicitudes `tipo: "relleno"` nunca se confunden con compras y el stock de barra ingresa a su caja vinculada.
- **Notificaciones de stock**: campana en caja, administración, almacén y barra con alertas de mínimos/máximos y solicitudes pendientes según el rol; la barra ve la etiqueta de su propia barra.
- **Dos pares de mínimos/máximos**: `minStock`/`maxStock` para reposición de almacén y `minStockCaja`/`maxStockCaja` para caja/barra (incluye frutas y productos de cócteles).
- **Modo claro y oscuro**: en todas las pantallas y reportes, con interruptor visible y persistencia.
- **Sincronización entre pestañas**: `BroadcastChannel` + evento `storage` para demo mozo → caja → barra en tiempo real. Los datos guardados con esquemas anteriores se descartan automáticamente (`ESQUEMA_DATOS = 5`).
- **Responsive**: móvil (mozo), tablet horizontal (caja, barra), escritorio (admin, almacén).
- **Accesibilidad**: contraste AA, foco visible, etiquetas ARIA, reducción de movimiento, skip link.
- **Fuentes e imágenes locales**: Inter, Poppins, fondos de login, logo.

## Estructura del proyecto

```
KB/
├── index.html                    # Entrada única, router por hash
├── css/
│   ├── tokens.css               # Tokens de diseño (colores, tipografía, espaciado)
│   ├── base.css                 # Reset, tipografía, utilidades, skip link
│   ├── componentes.css          # Botones, tarjetas, etiquetas, campos, modales, toasts, tablas
│   ├── vistas.css               # Estructura de pantallas, catálogo, login, Caja/Barra/Admin/Almacén
│   ├── mozo.css                 # Estilos específicos del mozo (mesas, carrito, modales)
│   └── kokobombo-skin.css       # Skin "Selva Neón" (apariencia final sobre marcado existente)
├── js/
│   ├── app.js                   # Punto de entrada, rutas dinámicas, arranque
│   ├── core/
│   │   ├── datos.js             # Capa de datos (localStorage + BroadcastChannel)
│   │   ├── sesion.js            # Sesión por pestaña (sessionStorage)
│   │   ├── permisos.js          # Rutas y acciones por rol
│   │   ├── tema.js              # Tema claro/oscuro + sincronización
│   │   ├── router.js            # Router por hash con protección de rutas
│   │   ├── componentes.js       # Fragmentos HTML reutilizables (cabecera, aviso, modal)
│   │   ├── iconos.js            # Sprite SVG local
│   │   ├── formatos.js          # Moneda (PEN), fechas, capitalización
│   │   └── operacion.js         # Contexto de fecha de operación (real vs simulada)
│   ├── reglas/
│   │   ├── estados.js           # Máquina de estados de pedido/subpedido
│   │   ├── enrutamiento.js      # División de pedido en subpedidos por caja y barras disponibles
│   │   ├── alertas.js           # Límites dobles, alertas de stock y notificaciones por rol
│   │   ├── montos.js            # Cálculo de montos por categoría y total
│   │   ├── edicion.js           # Permisos y planificación de edición de pedidos
│   │   ├── ranking.js           # Ranking semanal/mensual de productos
│   │   ├── programacion.js      # Sectorización y programación por fecha/semana
│   │   ├── inventario.js        # Stock, mermas, ubicación, validación
│   │   ├── conciliacion.js      # Conciliación por producto (almacén → caja → vendido → merma)
│   │   ├── fechas.js            # Fecha de operación, modo demostración, timestamps
│   │   └── pruebas.js           # Suite de pruebas automáticas (45 casos)
│   └── vistas/
│       ├── login.js             # Pantalla de login (todos los roles)
│       ├── mozo.js              # Mesas, catálogo, carrito, confirmación, pedidos del sector
│       ├── caja.js              # Cola de cobros, apertura/conteo, relleno, mermas, reporte
│       ├── barra.js             # Cola de tarjetas, tap para avanzar, cronómetro, mermas
│       ├── admin.js             # 10 secciones: Dashboard, Sectores, Usuarios, Cajas, Barras, Productos, Programación, Mermas, Reportes, Config
│       ├── almacen.js           # 4 tabs: Stock, Entregas, Mermas, Conciliación
│       ├── ui.js                # Catálogo de componentes (claro/oscuro simultáneo)
│       ├── test.js              # Ejecutor de pruebas de reglas
│       └── pendiente.js         # Vista provisional para fases no implementadas
├── data/                        # 17 archivos JSON de semilla
└── assets/
    ├── fonts/                   # Inter variable, Poppins 600/700 (.woff2)
    └── img/                     # login-claro.png, login-oscuro.png, login-celular.png, logo.png
```

## Cómo ejecutar

```bash
cd /srv/http/KB
python3 -m http.server 8080
```

Abrir en el navegador: **http://localhost:8080**

> **Importante**: Servir por HTTP. No abrir `index.html` con `file://` (los módulos ES y `fetch` de los JSON requieren origen HTTP).

## Usuarios de demostración

Todos usan la contraseña **`1234`**.

| Usuario | Nombre | Rol | Pantalla |
|---------|--------|-----|----------|
| `admin` | Ana Torres | administrador | `#/admin` |
| `caja1` | Carlos Ruiz | cajero (Cerveza) | `#/caja` |
| `caja2` | María Díaz | cajero (Tragos) | `#/caja` |
| `mozo1` | Lucía Ramírez | mozo (Segundo piso) | `#/mozo` |
| `mozo2` | Diego Salazar | mozo (Zona entrada pagada) | `#/mozo` |
| `mozo3` | Camila Paredes | mozo (Zona promociones) | `#/mozo` |
| `mozo4` | Renzo Vargas | mozo (Segundo piso) | `#/mozo` |
| `bart1` | Luis Guerra | bartender (tragos) | `#/barra` |
| `bart2` | Jorge Ríos | bartender (tragos) | `#/barra` |
| `atencion1` | Rosa Flores | atención en barra (cerveza/bebidas) | `#/barra` |
| `atencion2` | Pedro Chávez | atención en barra (cerveza/bebidas) | `#/barra` |
| `almacen` | Elena Mori | almacén | `#/almacen` |

Los datos de demostración tienen **4 sectores** (Segundo piso, Zona entrada pagada, Zona promociones y Barra) y **20 mesas**. La fecha de operación simulada es el **sábado 14 de noviembre de 2026** (configurable por el administrador).

En la pantalla de login hay una lista desplegable "Usuarios de demostración" que rellena usuario y clave automáticamente.

## Probar el flujo completo (4 ventanas)

1. Abre **4 pestañas/ventanas** del navegador en `http://localhost:8080`.
2. Inicia sesión en cada una con un rol distinto:
   - Ventana 1: `mozo1` / `1234` → **Mesas / Carta / Pedidos**
   - Ventana 2: `caja1` / `1234` → **Cola de cobros de Cerveza**
   - Ventana 3: `bart1` / `1234` → **Cola de barra (tragos)** o `atencion1` para cerveza/bebidas
   - Ventana 4: `admin` / `1234` → **Dashboard / Reportes**
3. **Mozo**: elige una mesa, agrega productos (ej. 2 cervezas + 1 daiquiri), elige POS/efectivo, confirma.
4. **Caja**: verás el subpedido en la cola. Detalle → Confirmar cobro (POS).
5. **Barra**: la tarjeta aparece automáticamente. Toca para avanzar: Pendiente → En proceso → Por entregar → Entregado (desaparece).
6. **Admin**: en Reportes verás la conciliación actualizada. En Mermas puedes confirmar las de barra.

> Los cambios se sincronizan entre pestañas al instante gracias a `BroadcastChannel`.

## Páginas adicionales

- `#/ui` — Catálogo de componentes en modo claro y oscuro simultáneo (demo del skin).
- `#/test` — Suite de 45 pruebas automáticas de las reglas de negocio (solo administrador).
- `#/almacen` — Stock, entregas a caja, mermas de almacén, conciliación.
- Botón "Restablecer datos de demostración" en `#/ui` (solo admin) vuelve al JSON original.

## Decisiones documentadas

Ver [`DECISIONES.md`](DECISIONES.md) para el registro completo de decisiones tomadas en cada fase (tema, sesión por pestaña, modo demostración, skin, títulos/fechas, correcciones, etc.).

## Reglas de negocio (resumen)

- **Estados**: `pendiente-cobro → cobrado → pendiente → en-proceso → por-entregar → entregado`. Cancelable solo antes de preparar.
- **División por caja y barra**: los ítems se agrupan por la caja de su categoría y por la barra configurada en `categoria.barraId`; dos categorías de la misma caja que van a barras distintas generan subpedidos separados. Cada subpedido conserva todas las `barraIds` disponibles de la caja.
- **Montos**: por categoría y total, redondeo a 2 decimales. Ajustes si se modifica tras cobro.
- **Edición**: solo mozo del mismo sector y mientras ningún subpedido esté `en-proceso` o posterior.
- **Mermas**: descuentan stock, no cuentan como venta. Barra = pendiente hasta confirmar. Motivos validados.
- **Conciliación**: `esperado caja = inicial + entregado − vendido − merma caja − devuelto`; `esperado almacén = inicial − entregado + devuelto − merma almacén`.
- **Programación**: fecha exacta > semana (lunes). Solo días de operación (vie/sáb/dom por defecto). No hay "grupos de atención": se asignan mozos, barras y sectores.
- **Stock doble**: límites de almacén (`minStock`/`maxStock`) y de caja/barra (`minStockCaja`/`maxStockCaja`). La alerta se dispara al llegar al mínimo (`cantidad <= min`) y se deduplica por `stock + producto`; administración/caja ven la etiqueta de caja y el personal de barra la de su barra.
- **Notificaciones**: caja ve alertas de su caja y sus barras; admin/almacén las de todas las ubicaciones y solicitudes pendientes; barra ve su barra (con su etiqueta) y la caja vinculada; la campana entrega avisos de stock y de pedidos.
- **Fecha de operación**: si hoy no es día de operación, usa fecha simulada (configurable por admin). Franja visible en modo demo.

## Accesibilidad y diseño

- **Contraste AA** validado en claro y oscuro (tokens `--on-*`, `--secondary-accion`, `--*-fuerte`).
- **Estados**: siempre color + icono + texto (nunca solo color).
- **Foco visible** en todos los elementos interactivos (`:focus-visible`).
- **Reducción de movimiento**: `@media (prefers-reduced-motion: reduce)` anula transiciones/animaciones.
- **Skip link** ("Saltar al contenido") en `index.html`.
- **Etiquetas ARIA** en botones solo-icono, modales, tablas, toasts.
- **Tipografía tabular** para montos y cifras (`font-variant-numeric: tabular-nums`).

## Licencia

Prototipo educativo / demostración. Sin licencia definida.