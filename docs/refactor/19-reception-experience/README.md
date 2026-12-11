# Recepción, atenciones y cobros

El cambio organiza el trabajo alrededor de la llegada real del cliente. Una reserva queda **Por recibir** hasta pulsar **El cliente llegó**; entonces pasa a **En atención** y permite **Finalizar y cobrar**. La fecha por sí sola nunca acredita asistencia.

- **No asistió** y **Cancelar cita** conservan el registro en el historial.
- **Reprogramar** conserva cliente, servicio y atención, actualiza las dos fechas y devuelve la cita a recepción. La base verifica cruces del especialista.
- **Otro servicio** abre una atención nueva para el mismo cliente. Se conserva un servicio por cita.
- El selector busca nombre, DNI y celular. Muestra DNI y, si no hay documento, celular.
- Finalizar con pago parcial o cobrar después exige fecha de cobro. Los pagos, saldos, perfil del cliente, resumen, agenda e historial se actualizan desde el mismo movimiento persistido.
- El registro de atención histórica y su primer pago es una transacción: un pago inválido no deja una atención incompleta creada.
- El precio no puede reducirse por debajo de los pagos registrados.

## Interfaz

La recepción, las próximas citas y el historial usan tarjetas con acciones explícitas. Cobranza filtra deudas vencidas y las que corresponden a hoy. Servicios tiene una jerarquía de colores más tranquila y distingue la imagen de cuidados configurada.

Los métodos de pago y campos de fecha/hora usan controles del sistema también en móvil. Confirmaciones de acciones usan diálogos de la aplicación. Escape cierra primero el calendario o menú abierto y conserva el formulario.

Campañas separa destinatarios, mensajes y cadencia en tres tarjetas; la ejecución viene al final. La grabadora utiliza MediaRecorder real, permite escuchar y descartar el audio y libera el micrófono al cerrar. Se puede adjuntar un audio existente. Los enlaces temporales de reproducción se revocan al terminar. El adaptador de WhatsApp distingue imagen, video, audio y documento.

El almacenamiento compartido admite los tipos que anuncia campañas hasta 16 MB. Las imágenes de cuidados mantienen el límite de 5 MB y JPG, PNG o WebP.

## Remitente de demos

Superadmin → Cuentas demo → WhatsApp de las demostraciones permite elegir negocio/número y activar o desactivar mensajes de nuevas demos. Esta configuración solo es accesible desde el servidor con autorización de superadmin; los usuarios ordinarios no tienen permisos sobre su tabla.

La cuenta que aporta los datos de ejemplo y la que envía los mensajes son independientes. Las nuevas solicitudes solo se encolan si el remitente está activo, vigente y conectado. La interfaz distingue mensaje en cola de mensaje no disponible; nunca afirma que fue entregado solo por crear la demo.

Guardar la configuración no envía pruebas ni vuelve a enviar mensajes anteriores. En la revisión de producción, Centro de Belleza Bella estaba desconectado y sin instancia de WhatsApp. La entrega real requiere vincular el teléfono del remitente; esa sesión externa no se puede reemplazar con una prueba simulada.

## Verificación y alcance

Las pruebas de escritura usan exclusivamente Supabase local con datos sintéticos; el proveedor de WhatsApp es simulado. La publicación se comprueba aparte contra el dominio real. Resultados de validación local:

- 156 pruebas unitarias: correctas.
- 145 pruebas de base de datos, 8 archivos: correctas.
- 31 escenarios únicos de navegación, persistencia y permisos: recorridos con propietario, trabajador, superadmin y demo anónima. Los escenarios afectados se repiten después de cada corrección.
- 17 pruebas de experiencia y accesibilidad: correctas; una prueba de menú móvil se omite intencionalmente en el proyecto de escritorio.
- Compilación de producción y TypeScript: correctos.
- ESLint, contrato tipográfico, orden de migraciones y cobertura del esquema: correctos.

En la pasada completa, una prueba detectó que el optimizador de Next rechaza imágenes del Storage local por ser una IP privada. Se desactiva la optimización de imágenes únicamente al usar el Supabase de loopback; el dominio público conserva la optimización y la protección frente a IP privadas. La repetición del caso de imagen de cuidados pasó después de esta corrección.

Los calendarios también se verifican visualmente: ancho de los siete días, contraste de hora, reloj del equipo y pago móvil. El selector de fecha cambia correctamente entre atención inmediata y cita futura. Escape cierra el calendario antes del formulario.

La integración continua de GitHub estaba bloqueada por la facturación de la cuenta en la revisión anterior. Se usa la batería local autorizada para esta publicación y se comprueba el despliegue en Vercel por separado. No se cambió ningún plan ni presupuesto.

La base local se reconstruyó desde cero con las 56 migraciones y el seed. Las 145 comprobaciones de base de datos cubren aislamiento, recepción, reprogramación, pagos, saldos, transacciones y selección de remitente demo. Las 156 pruebas unitarias cubren también identidad de clientes, colas y el formato enviado al proveedor para cada tipo de archivo.

Las alertas generales de Supabase sobre usuarios anónimos y funciones SECURITY DEFINER corresponden al diseño de demos aisladas y operaciones autenticadas: se comprueban permisos por empresa y estado de suscripción en las pruebas. La [protección contra contraseñas filtradas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) continúa deshabilitada; no se activaron servicios de pago.

## Capturas reales

Capturas del mismo entorno local, con datos de demostración. El antes corresponde a la compilación publicada previamente; el después corresponde a esta entrega. Recepción se filtra por el cliente de demostración para mostrar sus acciones con claridad.

| Pantalla  | Antes                           | Después                          |
| --------- | ------------------------------- | -------------------------------- |
| Recepción | [Antes](before-reception.png)   | [Después](after-reception.png)   |
| Historial | [Antes](before-history.png)     | [Después](after-history.png)     |
| Cobranza  | [Antes](before-collections.png) | [Después](after-collections.png) |
| Servicios | [Antes](before-services.png)    | [Después](after-services.png)    |
| Campañas  | [Antes](before-campaigns.png)   | [Después](after-campaigns.png)   |

Controles: [Método de pago](after-payment-method.png), [Calendario de pago](after-payment-calendar.png), [Pago en móvil](after-mobile-payment.png).
