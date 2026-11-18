# Diseño del sistema — Kokobombo Tarapoto

> Guía visual y de experiencia. Complementa a `planificacion-sistema-pedidos.md` (funciones y reglas). Aquí solo está **cómo se ve y cómo se siente**.
> Los valores de color son una **propuesta inicial** tomada del logo y de los fondos; deben afinarse con cuentagotas sobre los PNG reales y validarse en contraste.

---

## 1. Identidad

- **Marca:** Kokobombo Tarapoto (gorila de la selva, neón, noche).
- **Personalidad:** selva nocturna, vibrante, divertida, pero **clara y rápida** de usar en plena operación.
- **Regla de oro:** el estilo "selva" vive en el **login, cabeceras y detalles**. Las pantallas de trabajo (mozo, caja, barra, administración, almacén) son **limpias y sobrias** para leerse rápido y no cansar.

---

## 2. Modos: Día y Noche

| | **Claro (día)** | **Oscuro (noche)** |
|---|---|---|
| Para qué | Uso con luz, reportes, administración | Uso nocturno en el local, cuida la vista |
| Ambiente | Verde selva suave, papel claro | Azul-morado profundo, neón controlado |
| Fondo de login | `claro.png` | `oscuro.png` |
| Fondo móvil de login | `celular.png` (único, se oscurece con una capa en modo noche) | igual |

**Reglas**
- **Todo** cambia con el modo: pantallas, tablas, tarjetas, gráficos y **reportes**.
- Interruptor **siempre visible** (icono sol/luna) en cabecera y en login.
- Primera carga: sigue la preferencia del dispositivo. Luego se **recuerda** la elección.
- Cambio con transición suave (≈200 ms), sin parpadeo blanco al cargar.
- Nada de blanco puro sobre negro puro: en noche se usa texto suave, no `#FFF`.

---

## 3. Paleta (tokens)

### 3.1 Fondos y texto

| Token | Claro | Oscuro |
|---|---|---|
| `bg` | `#F3F6EF` | `#0B0A1A` |
| `surface` (tarjetas) | `#FFFFFF` | `#14122B` |
| `surface-2` (secundaria) | `#E8EFE3` | `#1C1A3A` |
| `border` | `#C9D6C2` | `#2E2A5C` |
| `text` | `#1B1F2A` | `#ECEAFF` |
| `text-muted` | `#4F5D54` | `#A9A5D0` |
| `overlay` (sobre fondos de login) | `rgba(255,255,255,.72)` | `rgba(11,10,26,.72)` |

### 3.2 Marca

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `primary` (morado) | `#6D28D9` | `#8B5CF6` | Botón principal, selección |
| `secondary` (verde azulado) | `#0F8F85` | `#2DD4BF` | Acciones positivas, "por entregar" |
| `info` (azul eléctrico) | `#0369A1` | `#38BDF8` | Información, "en proceso" |
| `gold` (dorado) | `#9A6A12` | `#F5B73B` | Destacados, total, logo |
| `orange` (naranja) | `#C2410C` | `#FB923C` | Alertas suaves, acentos |
| `danger` | `#B91C1C` | `#F87171` | Cancelar, merma, errores |
| `success` | `#15803D` | `#4ADE80` | Confirmaciones |

### 3.3 Estados del pedido (color + icono + texto, nunca solo color)

| Estado | Color | Icono sugerido |
|---|---|---|
| Creado | `text-muted` | borrador |
| Pendiente de cobro | `orange` | moneda / reloj |
| Cobrado | `success` | check |
| Pendiente (en barra) | `gold` | reloj |
| En proceso | `info` | llama / engranaje |
| Por entregar | `secondary` | campana / bandeja |
| Entregado | `text-muted` | doble check |
| Cancelado | `danger` | equis |

---

## 4. Tipografía

- **Títulos y marca:** una fuente redondeada y con carácter (sugerida: *Poppins* o *Baloo 2*), pesos 600–700.
- **Texto e interfaz:** *Inter* (o la del sistema).
- **Cifras y montos:** números **tabulares** (alineados en columna), peso 700.
- Las fuentes se **guardan en local** (`assets/fonts/`, `.woff2`), sin depender de internet.

| Elemento | Tamaño base |
|---|---|
| Texto normal | 16 px |
| Texto de apoyo | 13–14 px |
| Título de pantalla | 22–28 px |
| **Total del pedido** | 32–44 px |
| Texto en barra (lectura a distancia) | 20–28 px |

---

## 5. Espaciado, formas y profundidad

- Escala de espacio de **4 px** (4, 8, 12, 16, 24, 32).
- Radio: botones y campos 12 px, tarjetas 16 px.
- **Modo claro:** sombras suaves. **Modo oscuro:** bordes finos y un leve brillo (*glow*) morado/verde azulado solo en elementos activos.
- Zonas táctiles mínimas: **48 px** (mozo, caja), **64 px** (barra).
- Máximo de **un botón principal** por pantalla.

---

## 6. Componentes base

1. **Botón** — primario, secundario, peligro, fantasma; con estado cargando y deshabilitado.
2. **Tarjeta** — contenedor estándar con título, cuerpo y acciones.
3. **Etiqueta de estado** — color + icono + texto.
4. **Tarjeta de mesa** — número grande, sector, estado (libre / ocupada / con pedido por entregar).
5. **Tarjeta de producto** — nombre, precio, botones + / −, etiqueta "Más pedido".
6. **Carrito / resumen** — líneas, montos por categoría, **total grande**.
7. **Tarjeta de ticket de barra** — mesa, sector, ítems, hora, cronómetro; **toda la tarjeta es el botón de avance**.
8. **Tabla** — cabecera fija, filas alternadas, cifras alineadas a la derecha.
9. **Modal y confirmación** — con dos botones claros (por ejemplo, **Editar** y **Volver a mi pantalla**).
10. **Aviso (toast)** — éxito, error, información.
11. **Interruptor de tema** — sol / luna.
12. **Selector** — semana / mes, sector, fecha.

---

## 7. Pantallas

### 7.1 Login (todos los roles)
- Fondo: **imagen de selva** según el modo (`claro.png` / `oscuro.png`; en celular `celular.png`).
- **Centro despejado**: la imagen tiene el centro calmado para la tarjeta.
- **Tarjeta de login** semitransparente (`overlay`) con desenfoque de fondo ligero.
- Logo Kokobombo arriba, campos de usuario y contraseña, botón principal, interruptor de tema en una esquina.
- Pequeña animación opcional (luciérnagas flotando), **desactivable** si el dispositivo pide menos movimiento.
- Tras entrar, cada rol va directo a su pantalla.

### 7.2 Estructura general de pantallas internas
- **Cabecera:** logo pequeño, nombre del usuario y rol, interruptor de tema, cerrar sesión.
- **Fondo plano** (`bg`), **sin imagen de selva**, para no distraer.
- Navegación: inferior en celular/tablet, lateral en escritorio.

### 7.3 Mozo (celular, una mano)
1. **Mesas:** tarjetas agrupadas por sector (pestañas o secciones), solo los sectores asignados.
2. **Catálogo:** buscador arriba, filtro **Semana \| Mes** de "Más pedidos", categorías en chips, productos en lista con + / −.
3. **Carrito flotante** abajo con total y botón "Continuar".
4. **Resumen de cobro:** montos **por categoría** en tarjetas pequeñas y **total grande al centro**; elegir POS o efectivo.
5. **Confirmación:** modal con **Editar** y **Volver a mi pantalla**.
6. **Pedidos del sector:** lista con etiqueta de estado, y acción "Editar" solo si el estado lo permite.

### 7.4 Cajero (tablet)
- Izquierda: **cola de cobros** de su caja. Derecha: **detalle** del subpedido con monto grande y botón "Confirmar cobro".
- Pestañas: Cobros · Mermas · Reporte · Turno.
- Muestra solo los productos de las categorías de su caja.

### 7.5 Barra: Bartender y Atención en barra (tablet / pantalla)
- **Una sola columna o cuadrícula de tarjetas grandes**, ordenadas por antigüedad.
- **Un tap por tarjeta** avanza el estado; el color de la tarjeta cambia con el estado.
- Cronómetro por pedido; si pasa de un tiempo límite, resalta con `orange`.
- Al quedar **Entregado**, la tarjeta sale con animación breve.
- Sin menús, sin pestañas: solo la cola.

### 7.6 Administrador (escritorio)
- Menú lateral: Dashboard · Sectores y mesas · Usuarios · Cajas · Grupos y programación · Mermas · Reportes · Configuración (logo y negocio).
- **Dashboard:** tarjetas de cifras clave (ventas, pedidos, ticket promedio, mermas), gráficos de ventas por hora, por sector y por caja, y ranking de productos.
- **Programación:** vista de calendario con **solo viernes, sábado y domingo** activables, por fecha o por semana.

### 7.7 Almacén
- Tabs: Stock · Entregas a caja · Mermas · Conciliación.
- Tabla clara con **inicial → entregado → vendido → merma → sobrante**.

---

## 8. Reportes (lectura ante todo)

- Misma regla de modo claro/oscuro que el resto.
- Cabecera con **logo, caja/almacén, fecha y turno**.
- Tabla: columnas **Producto · Inicial · Vendido · Merma · Esperado · Contado · Diferencia**.
- **Diferencia** destacada con color y signo: faltante en `danger`, sobrante en `info`, cero en `text-muted`.
- Filas alternadas, cifras alineadas a la derecha, totales en negrita.
- Vista de impresión limpia (fondo claro siempre, aunque la app esté en modo noche).

---

## 9. Movimiento

- Sutil y útil: transición de tema, entrada de tarjetas nuevas en barra, salida al entregar, confirmación de cobro.
- Duración 150–250 ms.
- Respetar la preferencia del dispositivo de **reducir movimiento**.

---

## 10. Accesibilidad

- Contraste mínimo **AA** en texto y botones, en **ambos** modos (validar cada token).
- Estados **nunca solo con color**: siempre icono y texto.
- Foco visible al navegar con teclado.
- Etiquetas claras en botones con solo icono.
- Textos en español, tono directo y breve.

---

## 11. Responsive

| Rol | Dispositivo principal | Orientación |
|---|---|---|
| Mozo | Celular | Vertical |
| Cajero | Tablet | Horizontal |
| Barra | Tablet o pantalla | Horizontal |
| Administrador | Escritorio | Horizontal |
| Almacén | Escritorio o tablet | Horizontal |

Todo debe funcionar bien en los demás tamaños, aunque no sea el principal.

---

## 12. Recursos gráficos

| Archivo | Uso |
|---|---|
| `assets/img/login-claro.png` | Fondo de login, modo día (escritorio y tablet) |
| `assets/img/login-oscuro.png` | Fondo de login, modo noche (escritorio y tablet) |
| `assets/img/login-celular.png` | Fondo de login en celular (con capa oscura en modo noche) |
| `assets/img/logo.png` | Logo Kokobombo (idealmente con fondo transparente) |
| `assets/fonts/` | Fuentes en `.woff2` |

Los archivos actuales están en `/srv/http/KB/` como `claro.png`, `oscuro.png` y `celular.png` (renombrar `celular.png.webp` a `celular.png`). Los PNG pueden ser pesados: si el login carga lento, se pueden **comprimir sin cambiar de formato**.

---

## 13. Criterios de aceptación del diseño

- Login con el fondo correcto según modo y dispositivo, y tarjeta legible sobre el fondo.
- Mismo lenguaje visual en todos los roles.
- Todas las pantallas y reportes legibles en claro y oscuro.
- Barra utilizable a distancia con un solo tap.
- El mozo puede hacer un pedido completo con una mano.
- Ningún estado se distingue únicamente por color.