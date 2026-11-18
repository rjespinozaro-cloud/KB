# Planificación del Sistema de Pedidos, Cobro y Atención (Solo Front-end)

> Documento de planificación. **No incluye código.** Recopila todo lo dicho en los dos audios y en las indicaciones posteriores (modo claro/oscuro, mermas, sin backend, datos en JSON, reglas en JS).

---

## 1. Objetivo y alcance

Unificar en un solo sistema los procesos operativos de un local que atiende **viernes, sábado y domingo**: toma de pedidos por mozos, cobro en cajas, preparación en barra y entrega.

**Lo que se construye**
- Solo el **front-end**: prototipo funcional que muestre cómo se ve el sistema, sus etapas y sus flujos.
- **Datos en archivos JSON.**
- **Reglas de negocio dentro de JavaScript** (no hay servidor).
- **Modo claro (día) y modo oscuro (noche)** en todo el sistema, incluidos los reportes.
- Todas las funciones deben poder **demostrarse** con la data simulada.

**Lo que NO se construye**
- Backend, base de datos real ni API.
- Integración real con POS (el POS es externo: el voucher es físico).
- El **flujo de reporte entre cajeros y administrador** (ellos lo resuelven entre sí; el sistema solo les da la información).
- Planillas, facturación electrónica, correos o notificaciones externas.

**Stack recomendado:** HTML + CSS + JavaScript (módulos ES), sin frameworks. Es lo más simple de entregar y de mostrar. Si luego se prefiere React, la separación datos/reglas/vistas lo permite.

---

## 2. Roles del sistema

| # | Rol | Dispositivo típico | Dashboard | Reporte |
|---|-----|--------------------|-----------|---------|
| 1 | **Administrador** | PC / laptop | **Sí** | Sí (opcional, propios) |
| 2 | **Cajero** | Tablet / PC | No | **Sí**: productos inicial, vendido, merma, sobrante |
| 3 | **Mozo** | Celular o tablet de la empresa | No | No |
| 4 | **Bartender** | Pantalla / tablet en barra | No | No |
| 5 | **Atención en barra** | Pantalla / tablet en barra | No | No |
| 6 | **Almacén** | PC / tablet | No | Sí: movimientos y mermas |

**Diferencia entre Bartender y Atención en barra (supuesto):**
- **Bartender:** recibe solo pedidos de **tragos** (preparados: michelada, daiquiri, licores).
- **Atención en barra:** recibe pedidos de **cerveza y bebidas rápidas** (incluye botellas grandes).
- Ambos tienen **el mismo flujo y la misma pantalla**, con distinto filtro.
- Ambos operan como **grupo**: varias personas pueden entrar (varias sesiones o un usuario compartido) y ven **la misma cola**.

---

## 3. Conceptos de negocio

- **Sector:** zona del local con un grupo de mesas. Ejemplos del audio: segundo piso, zona de quienes pagaron solo entrada, zona de promociones, barra.
- **Mesa:** pertenece a un sector. **20 mesas** en la semilla actual.
- **Categoría de producto:** define a qué caja y a qué destino va. Base: **Cerveza**, **Bebida rápida / botella grande**, **Trago**. El administrador puede crear más.
- **Caja:** punto de cobro. Se le asignan **una o varias categorías** y **uno o varios sectores**. Hay **2 cajas** en el caso base (Cerveza y Tragos).
- **Grupo de atención:** conjunto de personas de barra (Bartender o Atención en barra) que comparten una cola. Se vincula a una caja y a una categoría.
- **Programación:** configuración de qué grupos, mozos, cajas y sectores operan en una **fecha específica o semana**.
- **Subpedido:** parte de un pedido que pertenece a una caja concreta. Un pedido mixto (cervezas + tragos) se divide en subpedidos.
- **Turno:** jornada de operación de un día, con apertura (conteo inicial) y cierre (conteo final).

---

## 4. Flujo principal del pedido

### 4.1 Pasos

1. El **mozo** inicia sesión, elige la mesa y arma el pedido.
2. Aparece un **mensaje de confirmación** con dos botones: **Editar** y **Volver a mi pantalla**.
3. El sistema **divide el pedido por categoría** y lo envía a la caja correspondiente (subpedidos).
4. Se le muestra al mozo el **monto por categoría y el total**.
5. El cliente paga por **POS** o **efectivo**.
   - **POS:** el mozo toma el POS, cobra al cliente y lleva el **voucher** a la caja correspondiente (cerveza o tragos).
   - **Efectivo:** el mozo cobra el monto de cada categoría y lo entrega en la caja correspondiente.
6. El **cajero confirma el cobro** de su subpedido.
7. Al confirmarse, los ítems **pasan a la pantalla del grupo de barra** vinculado a esa caja.
8. En barra, **un tap por estado**: *Pendiente → En proceso → Por entregar → Entregado*. Al llegar a **Entregado** el ítem **desaparece** de la pantalla.

> Un pedido **no llega a barra hasta que la caja confirma el cobro.**

### 4.2 Estados

```mermaid
stateDiagram-v2
    [*] --> Creado: Mozo confirma pedido
    Creado --> PendienteCobro: Enviado a caja(s)
    PendienteCobro --> Cobrado: Cajero confirma cobro
    Cobrado --> Pendiente: Llega a barra
    Pendiente --> EnProceso: Tap 1 (barra)
    EnProceso --> PorEntregar: Tap 2 (barra)
    PorEntregar --> Entregado: Tap 3 (barra)
    Entregado --> [*]: Desaparece de pantalla
    PendienteCobro --> Cancelado: Anulado antes de cobro
    Pendiente --> Cancelado: Anulado antes de preparar
```

### 4.3 Reglas de los estados
- Cada **subpedido** tiene su propio estado (cerveza puede estar *Por entregar* mientras tragos sigue *En proceso*).
- El **pedido general** muestra un estado resumido calculado desde sus subpedidos.
- El mozo ve el estado de sus pedidos en tiempo (simulado) real.

---

## 5. Modificación de pedidos

**Cuándo se puede modificar:** mientras la preparación **no haya comenzado**, es decir:
- el pedido está *Creado* o *Pendiente de cobro* (aún en caja), o
- ya está en la pantalla de barra pero **aún no se marcó "En proceso"**.

**Quién puede modificar:**
- El cliente llama a un mozo.
- **Todos los mozos del mismo sector** ven los pedidos de ese sector (por ejemplo, 3 mozos y 20 mesas en el sector) y **cualquiera de ellos** puede acercarse y modificar.
- **Un mozo NO puede modificar pedidos de otro sector.**

**Después de modificar:**
- Se recalculan los montos por categoría y el total.
- Si ya existía cobro y el monto cambió, el sistema marca la **diferencia por cobrar o por devolver** (ver §13, punto a confirmar).
- Si el ítem ya estaba en la pantalla de barra, se **actualiza o retira** allí.

**Cuando ya está "En proceso" o posterior:** el pedido **se bloquea**. Los cambios se tratan como un pedido nuevo o una merma (ver §9).

---

## 6. Pantallas por rol

### 6.1 Mozo (mobile-first)
1. **Inicio de sesión** con su propia cuenta.
2. **Selección de mesa:** tarjetas o botones **agrupados por sector**, mostrando solo los sectores asignados por el administrador. Indicador de mesa libre/ocupada.
3. **Catálogo:**
   - Buscador de productos.
   - **Más pedidos** con filtro **semana / mes**.
   - Categorías.
   - Carrito con cantidades.
4. **Resumen y montos:** monto de **Cerveza**, monto de **Tragos** (y otras categorías) y **Total grande al centro**.
5. **Método de pago:** POS o efectivo.
6. **Confirmación:** mensaje con botones **Editar** y **Volver a mi pantalla**.
7. **Pedidos de mi sector:** lista con estado de cada pedido, para atender cuando el cliente llame. Permite editar según §5.
- **Sin reportes.**

### 6.2 Cajero
1. **Apertura de turno:** conteo inicial de productos asignados a su caja.
2. **Cola de cobros pendientes** de su caja, **solo con productos de las categorías de esa caja**.
3. **Confirmar cobro** (POS con voucher o efectivo). Al confirmar, el subpedido pasa a barra.
4. **Registro de mermas** de la caja (ver §9).
5. **Reporte de caja** (ver §8).
6. **Cierre de turno:** conteo final.
- **Sin dashboard.**

### 6.3 Bartender y Atención en barra
- **Una sola pantalla** con la cola de ítems del grupo.
- Tarjeta por pedido: mesa, sector, ítems, hora, tiempo transcurrido.
- **Un tap** avanza el estado; el último tap lo elimina de la vista.
- Varias sesiones simultáneas ven la misma cola.
- **Sin dashboard ni reportes.**
- Puede **solicitar o registrar una merma** de preparación (derrame, error), que no cobra nuevamente al cliente (ver §9).

### 6.4 Administrador
- **Sectores y mesas:** crear sectores y definir **cuántas mesas** tiene cada uno.
- **Usuarios:** crear y configurar usuarios de todos los roles (mozos, cajeros, bartenders, atención en barra, almacén).
- **Asignaciones:** mozos → sectores; cajas → sectores y categorías; grupos de atención → caja.
- **Cajas:** definir cuántas hay y qué categorías atienden (una o varias).
- **Grupos de atención:** agrupar personas de barra.
- **Programación:** aplicar grupos y asignaciones a una **fecha específica o a una semana** (la empresa solo opera vie, sáb y dom).
- **Configuración del negocio:** **logo**, nombre, días de operación.
- **Dashboard** (ventas, pedidos, rendimiento por sector/caja, mermas).
- **Control de caja:** ver el monto total por caja según el sistema, para que lo compare con lo que le entregan fuera del sistema.
- **Revisión de mermas** (ver §9).
- Reportes adicionales propios (opcional). **No reemplazan** el reporte del cajero.

### 6.5 Almacén
- Registrar **stock inicial** y **entrega a cajas** al abrir turno.
- Registrar **mermas de almacén**.
- Recibir **sobrantes** al cierre.
- Ver conciliación (ver §9.4).

---

## 7. Cálculo de montos y división por caja

- Cada ítem pertenece a una **categoría**; la categoría define la **caja destino**.
- Si dos categorías están en la **misma caja** (ejemplo: cerveza + bebidas en botella grande en el segundo piso), forman **un solo subpedido**.
- El sistema muestra siempre:
  - **Monto por categoría** (por ejemplo, Cerveza y Tragos por separado, porque la empresa los separa para su conteo).
  - **Monto total** destacado en el centro.
- Con POS, el mozo lleva el voucher a **la caja que corresponde** a cada parte.
- Caso ejemplo: 6 cervezas + 5 daiquiris de uva → un subpedido para la caja de cerveza y otro para la caja de tragos, cada uno con su monto.

---

## 8. Reporte de caja (cajero)

Por **producto** y por **turno**:

| Campo | Descripción |
|-------|-------------|
| Producto | Nombre y categoría |
| Inicial | Cantidad con la que abrió la caja |
| Vendido | Cantidad cobrada y confirmada |
| **Merma** | Cantidad registrada como pérdida |
| Sobrante esperado | Inicial − Vendido − Merma |
| Sobrante contado | Conteo final del cajero |
| Diferencia | Contado − Esperado |

- Además, **monto vendido** por método de pago (POS / efectivo) y por categoría.
- Este reporte **se entrega fuera del sistema** al administrador. Las diferencias son responsabilidad de ellos; el sistema solo da la información clara.
- Debe ser **muy legible en modo claro y en modo oscuro**.

---

## 9. Mermas (cajero, barra y almacén)

Las mermas ocurren durante la operación y **alteran los reportes** si no se registran.

### 9.1 Quién las registra
- **Cajero:** mermas ocurridas en su caja (botella rota, producto vencido, cortesía, devolución).
- **Almacén:** mermas ocurridas en almacén (rotura, vencimiento, pérdida).
- **Barra:** mermas de preparación (derrame, error), reportadas desde su pantalla y confirmadas por la caja o el administrador.

### 9.2 Datos de una merma
Producto, cantidad, **motivo**, quién la registró, caja o almacén, fecha y hora, turno, pedido relacionado (si aplica) y observación.

### 9.3 Motivos base
Rotura · Derrame · Error de preparación · Vencido · Devolución del cliente · Cortesía · Pérdida · Otro.

### 9.4 Reglas
- Una merma **descuenta stock** pero **no cuenta como venta**.
- Una **reposición** (rehacer un trago por error) **no vuelve a cobrar**, pero descuenta stock.
- El reporte de caja usa: *Sobrante esperado = Inicial − Vendido − Merma*.
- **Conciliación completa por producto:**
  *Stock en almacén → entregado a caja → vendido → merma de caja → sobrante devuelto → merma de almacén.*
- El administrador puede **ver y aprobar/observar** mermas; las mermas aparecen en su dashboard.
- Las mermas quedan registradas y **no se editan**; se corrigen con una merma inversa o ajuste.

---

## 10. Diseño y experiencia

### 10.1 Modo claro y oscuro
- **Modo claro** para el **día**, **modo oscuro** para la **noche**, para **no cansar la vista**.
- **Todo** el sistema responde al modo: pantallas operativas, administración y **reportes**.
- Interruptor visible en todas las pantallas.
- Por defecto sigue la preferencia del dispositivo; **opción de cambio automático por hora** (a definir) y **la elección se recuerda**.
- Los **reportes** deben priorizar lectura: buen contraste, tipografía clara, filas alternadas, cifras alineadas.
- Los colores de estado (pendiente, en proceso, por entregar, entregado, cancelado) deben verse bien en ambos modos y **no depender solo del color** (usar también ícono o texto).
- Contraste mínimo **WCAG AA**.

### 10.2 Principios por rol
- **Mozo:** botones grandes, pocas pulsaciones, uso con una mano.
- **Barra:** tarjetas grandes, lectura a distancia, **un tap = un cambio**.
- **Caja:** foco en monto, método de pago y confirmación.
- **Administrador:** configuración clara y dashboard.
- **Almacén:** tablas claras, registro rápido de movimientos.

### 10.3 Dispositivos
Mozo: celular. Barra y caja: tablet. Administrador y almacén: escritorio. Todo responsive.

---

## 11. Datos en JSON

| Archivo | Contenido principal |
|---------|--------------------|
| `config` | Negocio, logo, días de operación, tema por defecto, fecha simulada |
| `usuarios` | Id, nombre, rol, credencial simulada, sector/caja/grupo asignado |
| `sectores` | Id, nombre, cantidad de mesas |
| `mesas` | Id, número, sector, estado |
| `categorias` | Id, nombre, caja y destino por defecto |
| `productos` | Id, nombre, categoría, precio, activo |
| `cajas` | Id, nombre, categorías atendidas, sectores asignados, grupo de barra destino |
| `grupos` | Id, tipo (bartender / atención), miembros, caja vinculada |
| `programacion` | Fecha o semana, grupos, mozos, cajas y sectores activos |
| `turnos` | Apertura y cierre por caja, conteos inicial y final |
| `inventario` | Stock por producto y ubicación (almacén / caja) |
| `pedidos` | Cabecera: mesa, sector, mozo, estado, método de pago, totales |
| `subpedidos` | Pedido, caja, ítems, monto, estado, cobro |
| `cobros` | Subpedido, caja, método, monto, cajero, hora |
| `mermas` | Ver §9.2 |
| `movimientosAlmacen` | Entregas a caja, devoluciones, ajustes |
| `ajustes` | Diferencias por modificación tras cobro (cobrar/devolver) |

Se incluye **data de ejemplo (semilla)**: 4 sectores, 20 mesas, 2 cajas, 1 grupo de bartender, 1 de atención en barra, ~30 productos de cada categoría y pedidos en distintos estados.

---

## 12. Reglas dentro de JavaScript

Módulos de reglas previstos:

1. **Sesión y permisos:** qué ve y qué puede hacer cada rol.
2. **Máquina de estados** de pedidos y subpedidos (transiciones válidas).
3. **Enrutamiento por categoría:** subpedido → caja → grupo de barra.
4. **Permisos de edición:** estado permitido + mismo sector.
5. **Cálculo de montos:** por categoría y total.
6. **Más pedidos:** ranking por semana y por mes.
7. **Sectorización y programación:** qué mozos, cajas y grupos están activos por fecha.
8. **Inventario y mermas:** descuento de stock, sobrante esperado, diferencias.
9. **Reportes:** armado de reporte de caja, almacén y dashboard.
10. **Tema:** modo claro/oscuro y su persistencia.
11. **Fechas:** fecha de operación real vs simulada, timestamps.
12. **Conciliación:** fórmulas por producto (almacén ↔ caja).

**Persistencia y "tiempo real" simulados:** los datos se cargan desde JSON y los cambios se guardan en el navegador. Para demostrar la interacción entre roles (mozo → caja → barra), se sincronizan **varias pestañas o ventanas** del mismo navegador. Nota práctica: para leer los JSON hay que abrir el proyecto con un **servidor local simple**, no haciendo doble clic al HTML.

---

## 13. Supuestos que tomaré (sin preguntar) y puntos a confirmar

### Supuestos
- **Bartender = tragos**, **Atención en barra = cerveza y bebidas rápidas**.
- **Almacén** se incluye como rol propio ligero para registrar mermas, entregas a caja y sobrantes.
- Hay **2 cajas**: una de tragos y otra de cerveza y bebidas (configurable).
- Todos los mozos de un sector ven y editan **todas** las mesas de ese sector.
- Un pedido cancelado **antes del cobro** no genera movimiento de dinero.
- Los accesos son simulados (sin seguridad real).
- **Fecha de operación simulada** configurable por admin para demo en cualquier día.

### Puntos que sí conviene confirmar (solo 4)
1. **Almacén:** ¿lo quieres como rol aparte o que las mermas de almacén las registre el administrador?
2. **Cambios después del cobro** si el monto sube o baja: ¿se cobra la diferencia / se devuelve en caja, o se maneja como un pedido nuevo?
3. **Mermas de barra:** ¿las puede registrar el bartender directamente, o solo el cajero y el almacén?
4. **Modo automático:** ¿quieres que el cambio claro/oscuro sea **por hora** (por ejemplo, oscuro desde las 6 pm) o solo manual?

---

## 14. Etapas de construcción

| Etapa | Entregable |
|-------|-----------|
| **0. Base** | Estructura del proyecto, sistema de diseño con modo claro/oscuro, data semilla |
| **1. Núcleo** | Capa de datos, sesión, permisos y máquina de estados |
| **2. Mozo** | Mesas por sector, catálogo, más pedidos, montos, confirmación, pedidos del sector, edición |
| **3. Caja** | Cola de cobros, confirmación, apertura/cierre de turno |
| **4. Barra** | Pantalla única de tap-para-avanzar para Bartender y Atención en barra |
| **5. Administrador** | Sectores, usuarios, cajas, grupos, programación, logo, dashboard |
| **6. Mermas y reportes** | Mermas (caja, barra, almacén), reporte de caja, conciliación, rol almacén |
| **7. Pulido** | Revisión de contraste en ambos modos, responsive, datos de demostración completos |
| **8. Documentación** | README.md, DECISIONES.md completados |

**Criterios de aceptación globales**
- Un pedido recorre todo el flujo de punta a punta con la data simulada.
- Ninguna regla del §4 y §5 se puede saltar desde la interfaz.
- Todas las pantallas, incluidos los reportes, se ven bien en modo claro y oscuro.
- Las mermas modifican correctamente el reporte de caja y la conciliación de almacén.
- Cada rol ve únicamente lo que le corresponde.

---

## 15. Estructura de carpetas propuesta

```
proyecto/
├── index.html
├── css/        (tokens de tema, componentes, vistas, mozo, skin)
├── js/
│   ├── core/       (datos, sesión, permisos, tema, router, componentes, formatos, iconos, operacion)
│   ├── reglas/     (estados, enrutamiento, montos, edicion, ranking, programacion, inventario, conciliacion, fechas, pruebas)
│   └── vistas/     (login, mozo, caja, barra, admin, almacen, ui, test, pendiente)
├── data/       (17 archivos JSON)
└── assets/     (img, fonts)
```