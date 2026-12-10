# Experiencia de usuario de Renova

Fecha: 10 de diciembre de 2026.

Punto de partida: `2ff664361766e0e67a99aaa753658a575f5cad28` en `main`.

## Cambios

- Espacio de trabajo compartido con navegación agrupada, sección actual,
  contexto del negocio, búsqueda de secciones y atajo Ctrl/Cmd + K.
- Navegación inferior en teléfonos y menú lateral con cierre por Escape,
  contención del foco, retorno al botón de apertura y bloqueo del desplazamiento.
- Resumen con indicadores legibles, accesos a tareas habituales, actividad reciente
  y una guía de inicio para negocios sin clientes.
- Gráfico semanal nativo, sin descargar una librería de gráficos para abrir el
  resumen. Las etiquetas mantienen su tamaño en móviles y la tabla de cifras está
  disponible como alternativa accesible.
- Clientes con búsqueda por nombre, celular, documento, correo y origen;
  coincidencias sin tildes, filtros por segmento, ordenación y páginas de diez filas.
- Formularios de clientes con validación visible, campos identificados, teclado
  adecuado para celulares y cierre accesible.
- Agenda con lista inicial, calendario y tablero, búsqueda transversal, filtro por
  especialista y navegación con teclado. Las agrupaciones usan la fecha de Lima.
- Eliminación de la segunda consulta de citas que repetía la carga del servidor.
- Servicios con búsqueda y un siguiente paso útil cuando no hay resultados.
- Cobranza con búsqueda sin tildes, estados vacíos diferenciados y foco controlado
  al registrar un pago.
- Campañas con pestañas operables mediante flechas, Home y End, y estado de error
  recuperable.
- Inicio de sesión con mostrar/ocultar contraseña, autocompletado, aviso de
  mayúsculas, errores junto al formulario y protección contra envíos repetidos.
- Aviso de pérdida de conexión, errores recuperables, página 404 en español,
  títulos de pestaña, contraste en temas claro/oscuro y movimiento reducido.
- Página de automatizaciones con acciones que corresponden a los flujos
  implementados.

El catálogo de productos conserva su estado anterior: su ruta redirige al resumen
y no se ofrece un enlace de navegación hacia una sección deshabilitada.

## Validación

Se utiliza Node.js 24 para la validación local. El requisito declarado es
Node.js 22.13 o superior, compatible con las herramientas de comprobación.

```bash
npm ci
npm run check
npm run db:coverage
npm run format:check
npx playwright install chromium
npm run test:ux
```

La suite de UX ejecuta la aplicación real con una API local de datos ficticios en
los puertos 3101 y 54330. No necesita credenciales de producción, no crea clientes
reales y no envía WhatsApp. Comprueba escritorio y teléfono, formularios,
navegación, filtros, paginación, foco y recuperación de conexión.

La evaluación automatizada de accesibilidad cubre el resumen en ambos tamaños y
en ambos temas con reglas WCAG 2 A/AA y 2.1 AA. También se comprueba que no haya
errores de ejecución o hidratación en esa pantalla. Esta comprobación describe
su alcance concreto y no sustituye una evaluación manual de todo el producto.

Las migraciones y las reglas de la base de datos no cambian en esta entrega.

Resultados de la revisión final:

- `npm run check`: aprobado, incluido el build de producción y TypeScript.
- Vitest: 25 archivos y 148 pruebas aprobadas.
- Suite de integración del proyecto: 2 archivos y 9 pruebas aprobadas.
- UX en navegador: 17 escenarios aprobados; el caso de menú móvil no aplica al
  proyecto de escritorio y se omite únicamente en ese tamaño.
- Accesibilidad del resumen: sin hallazgos en las reglas automatizadas indicadas,
  en ambos temas y tamaños. Sin errores de ejecución o hidratación.
- Cobertura del esquema: sin columnas o funciones faltantes.
- Formato, contrato tipográfico y detección de secretos: aprobados.

## Capturas

Las imágenes comparan la aplicación antes y después con datos ficticios del mismo
negocio de ejemplo. Las capturas de partida se tomaron antes de modificar el
código. No son maquetas ni imágenes generadas.

- [Resumen](comparacion-resumen.png)
- [Clientes](comparacion-clientes.png)
- [Agenda en teléfono](comparacion-agenda-movil.png)
- [Inicio de sesión](comparacion-acceso.png)
