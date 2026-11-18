# Prompt para OpenCode — Sistema Kokobombo (front-end por fases)

> Uso: pega primero el **Prompt maestro**. Luego pega **una fase a la vez**. No pases a la siguiente fase hasta revisar la anterior.

---

## PROMPT MAESTRO (pegar una sola vez al inicio)

```
Eres el desarrollador front-end de un sistema de pedidos, cobro y atención para un local nocturno llamado "Kokobombo Tarapoto".

DOCUMENTOS (léelos completos antes de escribir nada):
- planificacion-sistema-pedidos.md  → funciones, roles, flujos y reglas de negocio.
- diseno.md                         → diseño visual, tokens, pantallas y componentes.
Si algo contradice a esos documentos, los documentos mandan.

RESTRICCIONES TÉCNICAS
- SOLO FRONT-END. Prohibido crear backend, servidor de aplicación o base de datos.
- Stack: HTML + CSS + JavaScript con módulos ES. Sin frameworks ni bundlers.
- Los DATOS viven en archivos JSON dentro de /data.
- Las REGLAS DE NEGOCIO viven en JavaScript, en /js/reglas. Las vistas NUNCA deciden reglas: solo llaman a las reglas.
- Persistencia simulada en el navegador (localStorage) y sincronización entre pestañas/ventanas (BroadcastChannel con respaldo al evento "storage") para que se vea la interacción mozo → caja → barra en tiempo real.
- Un botón "Restablecer datos de demostración" debe volver al JSON original.
- El proyecto se sirve por HTTP desde /srv/http/KB/ (no abrir con file://). Usa rutas relativas.
- Sin dependencias externas ni CDN: fuentes e imágenes locales.
- Todo el texto de la interfaz en español.

DISEÑO
- Modo claro y modo oscuro en TODO el sistema, incluidos los reportes. Implementa el tema con variables CSS (tokens de diseno.md) y un atributo en el elemento raíz. Evita el parpadeo al cargar (aplica el tema antes de pintar).
- Fondos de login: assets/img/login-claro.png, login-oscuro.png y login-celular.png (todos PNG). Logo: assets/img/logo.png.
- Estados siempre con color + icono + texto.
- Responsive según diseno.md §11.

ESTRUCTURA DE CARPETAS
index.html
css/        tokens, base, componentes, vistas, mozo, kokobombo-skin
js/core/    datos, sesión, permisos, tema, router, componentes, formatos, iconos, operacion
js/reglas/  estados, enrutamiento, montos, edicion, ranking, programacion, inventario, conciliacion, fechas, pruebas
js/vistas/  login, mozo, caja, barra, admin, almacen, ui, test, pendiente
data/       archivos JSON (17 colecciones)
assets/     img, fonts

ROLES: administrador, cajero, mozo, bartender, atencion_barra, almacen.

SUPUESTOS DECIDIDOS (no preguntes por estos)
1. Bartender atiende la categoría Trago. Atención en barra atiende Cerveza y Bebida rápida / botella grande. Mismo flujo y misma pantalla, distinto filtro.
2. Almacén es un rol aparte y ligero (stock, entregas a caja, mermas de almacén, conciliación).
3. Si un pedido cobrado se modifica y cambia el monto, se genera un "ajuste" por la diferencia (cobrar o devolver) que el cajero confirma en su cola.
4. El bartender y atención en barra pueden registrar mermas de preparación; quedan "pendientes de confirmar" hasta que la caja o el administrador las confirme.
5. El tema es manual con interruptor; la primera vez sigue la preferencia del dispositivo y luego se recuerda.
6. Las credenciales son simuladas (sin seguridad real).
7. Fecha de operación simulada configurable por admin para demo en cualquier día.

REGLA DE TRABAJO (muy importante)
- NO hagas listas largas de preguntas. Si algo es ambiguo, toma la decisión más sensata, aplícala y anótala en DECISIONES.md. Solo detente a preguntar si algo bloquea de verdad, y haz UNA sola pregunta.
- Trabaja SOLO la fase que te indique. No adelantes fases ni inventes funciones fuera de los documentos.
- Al terminar cada fase: (1) lista lo que hiciste, (2) cómo probarlo paso a paso, (3) decisiones tomadas, (4) pendientes. Luego espera.
- No rompas lo hecho en fases anteriores. Si necesitas cambiar algo anterior, dilo.
- Código limpio, comentado donde haya reglas de negocio, sin duplicar lógica.

Confirma que leíste los dos documentos respondiendo solo: "Listo para la Fase 0".
```

---

## FASE 0 — Base y sistema de diseño

```
FASE 0. Crea la estructura de carpetas y el sistema de diseño.

Tareas:
1. Estructura de carpetas y index.html con un router simple por hash (#/login, #/mozo, etc.).
2. Tokens de color, tipografía, espaciado y radios de diseno.md como variables CSS, con valores para claro y oscuro.
3. Interruptor de tema (sol/luna) con persistencia y sin parpadeo inicial.
4. Componentes base: botón, tarjeta, etiqueta de estado, campo, modal, aviso (toast), tabla, interruptor de tema.
5. Una página interna "catálogo de componentes" (#/ui) que muestre todos los componentes en claro y oscuro.
6. Fuentes locales en assets/fonts.

Criterios de aceptación:
- Cambiar de tema cambia absolutamente todo, sin recargar.
- Ningún color escrito a mano fuera de los tokens.
- El catálogo se ve bien en celular y escritorio.
```

---

## FASE 1 — Datos, núcleo y login

```
FASE 1. Capa de datos, sesión, permisos y login.

Tareas:
1. Crea los JSON de /data con datos semilla: config, usuarios (1 admin, 2 cajeros, 4 mozos, 2 bartenders, 2 atención en barra, 1 almacén), sectores (4: segundo piso, zona entrada pagada, zona promociones, barra), mesas (20), categorías (3), productos (~30 entre cerveza, bebida rápida/botella grande y trago, con precios), cajas (2: una de tragos y una de cerveza + bebidas), grupos, programación, inventario, y pedidos de ejemplo en distintos estados.
2. Capa de datos: cargar JSON, guardar cambios en localStorage, restablecer demostración y sincronizar entre pestañas.
3. Sesión: login, cierre de sesión, redirección según rol, protección de rutas.
4. Permisos por rol (qué rutas y acciones ve cada uno).
5. Pantalla de login según diseno.md §7.1: fondo según modo y dispositivo, tarjeta semitransparente, logo, interruptor de tema, errores claros.

Criterios de aceptación:
- Cada rol entra y llega a su pantalla (aunque sea vacía).
- Un rol no puede abrir rutas de otro rol.
- Los cambios hechos en una pestaña aparecen en otra.
```

---

## FASE 2 — Reglas de negocio (núcleo lógico)

```
FASE 2. Solo reglas en JavaScript (/js/reglas), sin vistas nuevas.

Tareas:
1. Máquina de estados de pedido y subpedido: Creado → Pendiente de cobro → Cobrado → Pendiente (barra) → En proceso → Por entregar → Entregado; y Cancelado antes de preparar. Solo transiciones válidas.
2. Enrutamiento por categoría: pedido mixto → subpedidos por caja → grupo de barra destino. Si dos categorías están en la misma caja, forman un solo subpedido.
3. Cálculo de montos: por categoría y total.
4. Permisos de edición: se puede editar solo si NO está "En proceso" o posterior, y solo por mozos del MISMO sector. Recalcular montos y generar "ajuste" si ya estaba cobrado.
5. Ranking de "más pedidos" por semana y por mes.
6. Programación: qué mozos, cajas, grupos y sectores están activos en una fecha/semana (la empresa opera vie, sáb y dom).
7. Mermas e inventario: registrar mermas (con motivo), descontar stock, calcular sobrante esperado = inicial − vendido − merma, y diferencia contra sobrante contado.
8. Conciliación por producto: almacén → entregado a caja → vendido → merma de caja → sobrante devuelto → merma de almacén.
9. Fechas: fecha de operación real vs simulada, timestamps ligados a fecha de operación.
10. Pruebas: crea una página de pruebas (#/test) que verifique estas reglas con casos (incluye el caso 6 cervezas + 5 daiquiris de uva dividido en 2 cajas, 5 casos de fecha de operación).

Criterios de aceptación:
- Todas las reglas pasan las pruebas (39 casos).
- Ninguna regla está escrita dentro de una vista.
```

---

## FASE 3 — Mozo

```
FASE 3. Pantallas del mozo (celular, una mano) según diseno.md §7.3.

Tareas:
1. Selección de mesa: tarjetas agrupadas por sector, solo sectores asignados al mozo (según programación).
2. Catálogo: buscador, "Más pedidos" con filtro Semana | Mes, categorías en chips, + / −.
3. Carrito flotante y resumen de cobro: montos por categoría y TOTAL GRANDE al centro; elegir POS o efectivo.
4. Confirmación con dos botones: "Editar" y "Volver a mi pantalla".
5. "Pedidos de mi sector": lista de TODOS los pedidos del sector con estado; botón Editar solo cuando la regla lo permita; no puede ver ni editar otros sectores.
6. El mozo ve cambiar el estado de sus pedidos al instante cuando caja o barra actúan (sincronización).
7. Skin "Selva Neón": fondo con gradientes radiales, glassmorphism, dock navegación thumb-friendly, mesas como posavasos redondos.
8. Sin reportes ni dashboard.

Criterios de aceptación:
- Se puede crear, confirmar y editar un pedido completo desde un viewport de celular.
- Un mozo no puede tocar pedidos de otro sector.
- Los montos coinciden con la Fase 2.
- 39/39 pruebas pasan en #/test.
```

---

## FASE 4 — Caja

```
FASE 4. Pantallas del cajero (tablet horizontal) según diseno.md §7.4.

Tareas:
1. Apertura de turno con conteo inicial de productos de su caja.
2. Cola de cobros pendientes de SU caja, mostrando solo productos de sus categorías.
3. Detalle del subpedido con monto grande, método de pago (POS o efectivo) y botón "Confirmar cobro". Al confirmar, el subpedido pasa a la pantalla del grupo de barra vinculado.
4. Gestión de ajustes (diferencias por modificación posterior al cobro).
5. Registro de mermas de la caja (producto, cantidad, motivo, observación) y confirmación de mermas pendientes de barra.
6. Reporte de caja (producto · inicial · vendido · merma · esperado · contado · diferencia) con montos por método de pago y categoría, legible en claro y oscuro, con vista de impresión.
7. Cierre de turno con conteo final.
8. Skin "Selva Neón" aplicado via adaptador.

Criterios de aceptación:
- Un pedido mixto aparece dividido en las dos cajas.
- Ningún pedido llega a barra sin cobro confirmado.
- Las mermas modifican el reporte correctamente.
```

---

## FASE 5 — Barra (Bartender y Atención en barra)

```
FASE 5. Pantalla única para Bartender y Atención en barra (tablet horizontal) según diseno.md §7.5.

Tareas:
1. Cola de tarjetas grandes del grupo, filtrada por categoría y por caja vinculada, ordenada por antigüedad.
2. Un tap en la tarjeta avanza: Pendiente → En proceso → Por entregar → Entregado. Al llegar a Entregado desaparece con animación.
3. Cronómetro por pedido y resalte si excede un tiempo límite configurable (12 min por defecto).
4. Varias sesiones del mismo grupo ven exactamente la misma cola, sincronizada.
5. Botón para registrar merma de preparación (queda pendiente de confirmar).
6. Sin menús extra, sin dashboard, sin reportes.
7. Skin "Selva Neón" aplicado via adaptador.

Criterios de aceptación:
- Se puede operar a distancia con un solo tap por paso.
- Un ítem en "En proceso" ya no es editable desde el mozo.
- El mozo ve el estado actualizado al instante.
```

---

## FASE 6 — Administrador

```
FASE 6. Pantallas del administrador (escritorio) según diseno.md §7.6.

Tareas:
1. Sectores y mesas: crear sectores y definir cuántas mesas tiene cada uno.
2. Usuarios: crear, editar y desactivar usuarios de todos los roles, con asignación de sector, caja o grupo.
3. Cajas: definir cuántas existen, qué categorías atiende cada una (una o varias) y qué sectores.
4. Grupos de atención: agrupar personas de barra y vincularlos a una caja y categoría.
5. Programación: asignar grupos, mozos, cajas y sectores a una fecha específica o a una semana (solo vie, sáb, dom).
6. Configuración del negocio: subir/cambiar logo (se guarda en el navegador), nombre, días de operación, fecha simulada.
7. Dashboard: ventas, pedidos, ticket promedio, mermas, ventas por hora/sector/caja y ranking de productos.
8. Control de caja: monto total por caja según el sistema.
9. Revisión de mermas: ver, filtrar y aprobar u observar.
10. Reportes: conciliación por producto (inicial → entregado → vendido → merma caja/almacén → sobrante esperado).
11. Skin "Selva Neón" aplicado via adaptador.

Criterios de aceptación:
- Cambios de configuración se reflejan de inmediato en mozo, caja y barra.
- Un mozo solo ve sectores asignados para la fecha programada.
- El dashboard se ve bien en claro y oscuro.
```

---

## FASE 7 — Almacén, mermas y conciliación

```
FASE 7. Rol Almacén y cierre del módulo de mermas, según diseno.md §7.7.

Tareas:
1. Stock inicial por producto.
2. Entregas a caja al abrir turno (movimientos de almacén).
3. Registro de mermas de almacén con motivo y observación.
4. Recepción de sobrantes al cierre.
5. Conciliación por producto: inicial → entregado → vendido → merma → sobrante, con diferencias resaltadas.
6. Que todas las mermas (caja, barra, almacén) afecten reportes y dashboard de forma coherente.
7. Skin "Selva Neón" aplicado via adaptador.

Criterios de aceptación:
- Una merma registrada en cualquier lugar aparece en la conciliación.
- Las cifras de caja y de almacén cuadran con el flujo de movimientos.
```

---

## FASE 8 — Pulido y revisión final

```
FASE 8. Pulido, pruebas y entrega.

Tareas:
1. Recorrer el flujo completo con 4 ventanas: mozo, caja, barra y admin, y corregir errores.
2. Revisar contraste (AA) y legibilidad en modo claro y oscuro en TODAS las pantallas y reportes.
3. Revisar responsive según diseno.md §11.
4. Revisar accesibilidad: foco visible, etiquetas, estados con icono y texto, reducción de movimiento.
5. Optimizar carga (imágenes PNG, sin dependencias externas).
6. Datos de demostración completos y botón de restablecer.
7. Escribir README.md: cómo ejecutar, usuarios de demostración por rol, cómo probar el flujo completo y estructura del proyecto.
8. Completar DECISIONES.md con todas las decisiones tomadas.

Criterios de aceptación:
- El flujo mozo → caja → barra → entregado funciona sin errores.
- No hay colores ni textos fuera de los tokens y del español.
- Todos los criterios de aceptación de las fases anteriores siguen cumpliéndose.
- 39/39 pruebas pasan en #/test.
- 0 errores de consola.
```

---

## Consejos para usarlo con OpenCode

- Copia al proyecto `planificacion-sistema-pedidos.md`, `diseno.md`, el logo y las tres imágenes **antes** de pegar el prompt maestro. Los fondos van como `assets/img/login-claro.png`, `login-oscuro.png` y `login-celular.png`.
- Si OpenCode se pasa de fase o inventa funciones, pega: *"Detente. Revierte lo que está fuera de la fase actual y continúa solo con la fase indicada."*
- Si empieza a hacer muchas preguntas: *"No hagas preguntas. Decide, aplica y anótalo en DECISIONES.md."*
- Al final de cada fase, prueba el flujo antes de continuar y pega aquí los errores que veas.