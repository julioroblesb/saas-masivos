# Espacio de trabajo compacto y legible

Revisión del 11 de diciembre de 2026. La referencia anterior es `8df82b251b2fee7e8755aa95fb071d5d6a960010`.

## Problemas corregidos

- En celular, «Volver arriba» se superponía al acceso «Más». Ahora queda por encima de la barra, por debajo de los menús abiertos y con espacio reservado en el pie de página.
- Los botones secundarios de Atenciones tenían texto casi negro sobre fondo oscuro: se llegó a medir un contraste de 1,09:1. Se corrigieron los estilos compartidos, las etiquetas de estado y los controles que aparecen en diálogos y menús.
- La distribución repetía rellenos, tarjetas grandes y ayudas permanentes. Se redujeron la cabecera de escritorio de 72 a 56 px, el menú lateral de 256 a 232 px y los márgenes interiores. Los controles principales conservan al menos 44 px de alto en celular.
- Recepción agrupa cliente, servicio, fecha e importe; prioriza las atenciones en curso, luego las reservas de hoy y finalmente las anteriores sin resolver. La ayuda se puede desplegar. La búsqueda tiene una acción para limpiarla y distingue entre ausencia de resultados y ausencia de citas.
- Servicios, Clientes, Campañas, Configuración y Superadmin usan espacios más contenidos y controles legibles en ambos temas.
- Se asociaron etiquetas a los campos de recepción, se identificaron botones de cierre y casillas de selección, y se habilitó el acceso con teclado a la tabla de sesiones de WhatsApp.
- Las plantillas de mensajes desactivadas usan controles realmente deshabilitados. Las instrucciones permanecen legibles y los interruptores muestran el foco del teclado.
- Se corrigió el registro y la limpieza del evento de desplazamiento del botón de regreso al inicio.

## Evidencia visual

Son capturas reales de la aplicación con datos de demostración en Supabase local. Las pruebas funcionales pueden añadir registros de prueba; los importes y contadores de las imágenes son datos sintéticos.

| Antes                                                                       | Después                                                                      |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Recepción en escritorio oscuro antes](before-desktop-dark-atenciones.png) | ![Recepción en escritorio oscuro después](after-desktop-dark-atenciones.png) |
| ![Más tapado y acciones poco legibles antes](before-mobile-more.png)        | ![Más accesible y acciones legibles después](after-mobile-more.png)          |
| ![Resumen de escritorio antes](before-desktop-light-dashboard.png)          | ![Resumen de escritorio después](after-desktop-light-dashboard.png)          |
| ![Campañas en celular antes](before-mobile-light-campanas.png)              | ![Campañas en celular después](after-mobile-light-campanas.png)              |

## Verificación

- Compilación optimizada de Next.js y comprobación de TypeScript: correctas, con Node 24.
- Análisis de código: correcto.
- Pruebas de lógica: 158 correctas, en 27 archivos.
- Matriz de las diez secciones principales: 40 estados, con escritorio a 1440 px y celular a 390 px, en claro y oscuro. Sin incidencias automáticas WCAG 2 A/AA ni desbordamientos horizontales en los estados revisados. [Antes](before-audit.json), [después](after-audit.json), [última comprobación de colores](recheck-audit.json).
- Los tres modos de pago, edición y nueva atención se revisaron también en oscuro a 1440 y 390 px.
- Se verifica a 320 px que «Más» reciba el clic, abra el menú, responda a Escape y no quede tapado por «Volver arriba». También se comprueba el espacio del pie de página.
- Recorridos completos con persistencia local: 42 casos verificados. La ejecución general terminó con 41 correctos y un acceso inicial que superó la espera de arranque local. Se ajustó la espera de ese test de 15 a 45 segundos, se repitió y pasó.
- Suite específica de teclado, foco y navegación: 17 pruebas correctas y una omitida en escritorio porque corresponde exclusivamente al menú móvil.

Las pruebas de los flujos usan la base local, almacenamiento local y un proveedor de WhatsApp simulado. La matriz automática corresponde a Chromium y a pantallas móviles emuladas; su alcance son los estados y recorridos documentados.

## Operación pendiente para el lanzamiento

La conexión real de WhatsApp requiere recuperar y validar el servicio de la laptop personal elegida por el propietario. `servidor-julio` seguía fuera de línea durante esta revisión. Hace falta encenderla y revisar la ruta pública hacia el servicio correcto. Las pruebas con el proveedor simulado no acreditan entregas reales de WhatsApp.

Esta revisión conserva el esquema de datos y los contratos de los pagos. El orden de recepción se calcula en la interfaz y tiene pruebas de prioridad, fechas de Lima y conservación del arreglo original.
