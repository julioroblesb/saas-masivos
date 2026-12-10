# Revisión funcional de Renova CRM

Fecha: 10 de diciembre de 2026. Base revisada: `main`, a partir de `209253fb61066d8da8edd926289f747859a645db`.

## Alcance y método

La revisión combina navegación real con Chromium, operaciones de propietario, empleado, superadmin y visitante anónimo, PostgreSQL local con las migraciones del repositorio y pruebas de regresión. Los registros son sintéticos y pertenecen exclusivamente al entorno local. No se editaron empresas, pagos, cuentas ni archivos de producción.

Supabase Auth, PostgreSQL, la API REST, Storage y el correo capturado por Mailpit se ejecutan realmente. Únicamente el proveedor externo de WhatsApp se sustituye por un servidor local: las rutas de Renova, sus autorizaciones, las transacciones y el procesador de mensajes siguen siendo reales. El simulador no se conecta a WhatsApp y no envía mensajes a teléfonos.

No se asigna un porcentaje de perfección: una batería local no certifica todas las combinaciones de datos ni el comportamiento de servicios externos en producción.

## Recorridos comprobados

| Área                  | Operaciones y correlaciones                                                                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Acceso                | Inicio de sesión de propietario, empleado y superadmin; redirección por rol; protección de rutas; recuperación con correo local; contraseña nueva; cierre de sesión.                                                                 |
| Navegación            | Todas las secciones habilitadas; buscador de secciones y teclado; navegación móvil; cambio de tema; recuperación de conexión. Productos conserva su redirección intencional.                                                         |
| Clientes              | Crear, editar, cambiar celular sin reemplazar la identidad, consultar ficha, limpiar valores opcionales y archivar conservando historial. Búsqueda, segmentos y paginación.                                                          |
| Servicios             | Crear, editar precio y descripción, subir y visualizar imagen de cuidados en Storage y archivar.                                                                                                                                     |
| Equipo                | Crear personal, asignar servicios, generar siete horarios iniciales, modificar horario semanal, editar y archivar. Un error no borra asignaciones ni horarios anteriores.                                                            |
| Agenda                | Cliente nuevo y cita en una misma transacción; especialista y servicio correctos; hora guardada en Perú aun con navegador en UTC; rechazo de cruces; reprogramación y fechas sincronizadas.                                          |
| Atenciones            | Estados válidos, atención agendada, cierre con abono parcial, deuda, pago completo, validación de operaciones electrónicas, rechazo de sobrepagos, cancelación y no asistencia.                                                      |
| Cobranza              | La deuda coincide con el precio menos los pagos; liquidar actualiza el estado y elimina el vencimiento; el historial y el total del cliente reflejan el mismo movimiento.                                                            |
| Campañas              | Selección de destinatarios, secuencia, creación de cola y cancelación; rechazo de destinatarios ajenos y secuencias vacías.                                                                                                          |
| Mensajería            | Cliente asociado visible, edición y cancelación de pendientes; protección de mensajes terminales y del estado de entrega controlado por el servidor.                                                                                 |
| Automatizaciones      | Mensajes desactivados por defecto; activación explícita; agradecimiento y seguimiento sin duplicación al repetir el cierre. Métodos de pago coherentes entre configuración y formularios.                                            |
| WhatsApp simulado     | Vincular, mostrar QR de prueba, actualizar conexión, procesar una cola, guardar recibo, evitar un segundo envío, autenticar webhooks, deduplicar eventos y desvincular.                                                              |
| Superadmin            | Alta de empresa y dueño, acceso del usuario creado, suspensión y reactivación, cancelación conservando registros, edición de mensajes demo, calificación del lead y purga del sandbox con limpieza de Auth.                          |
| Demo pública          | Sesión anónima, empresa aislada, perfil y lead asociados, bloqueo de administración de empresa y vinculación real de WhatsApp.                                                                                                       |
| Permisos y relaciones | Dos empresas separadas; rechazo de relaciones cruzadas, escritura anónima, acceso de empleado a superadmin y cambios de configuración reservados al propietario. Una suscripción suspendida también bloquea RPC y escritura directa. |

## Problemas corregidos

1. **Una base limpia no podía reconstruirse.** Una migración usaba una firma antigua de campañas y políticas que no existían en el historial. El bucket de archivos dependía de configuración manual y el enriquecimiento de la demo exigía una empresa de producción. Se corrigió el arranque sin importar registros reales.
2. **Las cuentas de prueba no podían autenticar correctamente.** Se corrigieron campos de tokens incompatibles con GoTrue y un celular inválido en la semilla. Los permisos de tablas ahora son explícitos para instalaciones nuevas.
3. **El inicio de sesión podía interrumpir la navegación.** Se eliminó la recarga simultánea y se dirige al superadmin a su panel después de resolver el rol; el servidor mantiene sus propias comprobaciones de permisos.
4. **Una recarga de clientes podía cerrar otro formulario recién abierto.** La lista se actualiza sin remontar todo el componente. La ficha recibe el foco, contiene el teclado y devuelve el foco al cerrarse.
5. **La identidad del cliente dependía del celular durante la edición.** La actualización por ID conserva citas y pagos cuando se corrige el celular, permite borrar campos opcionales y rechaza registros ajenos.
6. **La creación de cliente y cita no era atómica.** El registro ahora se realiza mediante una RPC de negocio; una cita rechazada no deja un cliente creado a medias. También se aplican las validaciones de precio y empresa del servidor.
7. **El calendario podía destruirse al actualizar otros datos.** Se mantiene una instancia estable de Flatpickr. Los campos de fecha y hora permiten seleccionar ambas partes y guardan el horario de Perú de forma explícita.
8. **Personal y horarios se sobrescribían mediante varias operaciones.** Se reemplazaron por RPC transaccionales y se validan los siete días. Una respuesta antigua de carga ya no reemplaza una edición reciente del horario.
9. **Los reintentos de pagos tenían casos inconsistentes.** Se reconoce el pago existente antes de validar el saldo, se bloquea la reutilización de la clave para otro pago y se rechazan pagos de atenciones canceladas. La interfaz conserva una clave por intento de cobro.
10. **La configuración permitía métodos de pago no admitidos.** Se ofrecen los cinco métodos soportados y la selección guardada se utiliza en atenciones y cobranza.
11. **Los mensajes automáticos se encolaban aunque la configuración inicial los mostraba apagados.** El servidor respeta la activación explícita y conserva las claves que impiden duplicarlos.
12. **Había errores de hidratación y de relaciones en campañas/mensajería.** Se estabilizó la carga del selector y se interpreta correctamente el objeto del cliente devuelto por Supabase.
13. **El navegador podía modificar directamente estados de la cola.** La edición y cancelación pasan por una RPC limitada al tenant y al estado pendiente; los estados de entrega quedan a cargo del procesador.
14. **La suspensión dependía de controles de interfaz en algunas escrituras.** Un guardado de base de datos aplica el estado de la empresa también a las operaciones transaccionales.
15. **La clonación demo utilizaba tablas temporales que colisionaban al repetirse.** Se sustituyeron por mapas locales de la función; se comprueban relaciones y eliminación selectiva. También se eliminó un índice duplicado.

## Evidencia y repetición

| Comprobación final              | Resultado                                                           |
| ------------------------------- | ------------------------------------------------------------------- |
| Reconstrucción de base vacía    | 55 migraciones y semilla sintética aplicadas                        |
| Pruebas unitarias               | 148 aprobadas en 25 archivos                                        |
| PostgreSQL / pgTAP              | 111 aprobadas en 7 archivos                                         |
| Navegador con base real local   | 23 aprobadas, 0 fallidas                                            |
| UX en escritorio y móvil        | 17 aprobadas; 1 omitida porque el menú móvil no aplica a escritorio |
| Compilación, tipos y ESLint     | Aprobados                                                           |
| SQL y asesores de base de datos | Sin errores ni advertencias en los diagnósticos ejecutados          |
| Cobertura de esquema            | Sin columnas ni funciones faltantes en el inventario comprobado     |

Las 9 pruebas del comando de integración están incluidas en las 148 unitarias; no se suman dos veces. La comprobación automatizada de accesibilidad del dashboard no detectó infracciones WCAG A/AA en los temas claro y oscuro.

- Capturas de la aplicación con datos sintéticos: [superadmin](docs/refactor/17-functional-audit/verified-superadmin.png), [ficha y total del cliente](docs/refactor/17-functional-audit/verified-client-history.png) y [agenda](docs/refactor/17-functional-audit/verified-booking.png).
- Navegador y flujos: [business.spec.ts](apps/web/e2e/business.spec.ts), [access.spec.ts](apps/web/e2e/access.spec.ts) y [mobile.spec.ts](apps/web/e2e/mobile.spec.ts).
- Experiencia de usuario: [workspace.ux.spec.ts](apps/web/e2e/workspace.ux.spec.ts).
- Transacciones reales: [business_journey.sql](supabase/tests/business_journey.sql) y [admin_campaign_journey.sql](supabase/tests/admin_campaign_journey.sql), además de las pruebas existentes de roles, aislamiento y concurrencia de cola.
- Diagnóstico de relaciones y permisos: [database-checks.json](docs/refactor/17-functional-audit/database-checks.json).
- SQL y asesores: [database-lint.json](docs/refactor/17-functional-audit/database-lint.json) y [database-advisors.json](docs/refactor/17-functional-audit/database-advisors.json).
- Resultados finales: [verification-results.json](docs/refactor/17-functional-audit/verification-results.json).

La instalación local usa Supabase CLI 2.110.0 y Node 24. Las variables de Supabase deben proceder de `supabase status` y apuntar a `127.0.0.1:54321`. La batería de negocio rechaza una URL alojada para evitar escrituras accidentales. Playwright levanta Renova en el puerto 3102 y el simulador externo en el 3199; no reutiliza otra aplicación abierta en el puerto 3000.

```text
supabase start -x studio,imgproxy,realtime,edge-runtime,logflare,vector,postgres-meta
supabase test db
supabase db lint --local --level error --fail-on error
supabase db advisors --local --type all --level warn --fail-on error
npm run check
npm run test:e2e
npm run test:ux
```

## Publicación y límites

La nueva migración `20261210175215_business_journey_integrity.sql` es requisito para publicar el frontend que llama a las nuevas RPC. Las correcciones de migraciones anteriores permiten reconstruir desde cero; no deben volver a ejecutarse manualmente sobre una base de producción ya migrada.

El envío real de WhatsApp, el escaneo con un teléfono, la entrega de correo externo y la configuración desplegada no se certifican con el simulador local. Tampoco se realizó una prueba de carga masiva ni una auditoría de cada registro histórico de producción.

La publicación mantiene el requisito del repositorio de una CI aprobada. El bloqueo de facturación de GitHub observado durante el trabajo impide tratar las comprobaciones remotas como aprobadas. El estado de `main` y el del despliegue deben distinguirse.
