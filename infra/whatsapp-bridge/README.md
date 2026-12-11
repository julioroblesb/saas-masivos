# WhatsApp de CRM Renova en el VPS existente

Adaptador ligero para las rutas de Evolution que usa la aplicación. Node/Baileys
mantiene una conexión y credenciales distintas por negocio. No necesita Redis,
PostgreSQL ni Docker en el VPS; los datos del CRM siguen en Supabase y Vercel.

## Servicio y aislamiento

- Directorio de código: `/home/administrator/renova-whatsapp-release-20261211`.
- Estado privado: `/home/administrator/renova-whatsapp-state`, permisos 0700.
- Secretos: `.env` con permisos 0600, fuera de Git y de los logs.
- Unidad de usuario: `renova-whatsapp.service`, habilitada al arrancar.
- Escucha exclusivamente en `127.0.0.1:3003`, prefijo `/renova`.
- `API_KEY` es exclusiva de Renova; todas las rutas operativas exigen `apikey`.
- Cada webhook se vincula al UUID del negocio y a su secreto propio.
- Solo se descargan archivos de `spa-media` del mismo negocio en el Supabase
  configurado. Se rechazan redirecciones, rutas ajenas y archivos mayores de 16 MB.
- Los audios WebM del navegador se convierten a Ogg Opus con FFmpeg. El archivo
  temporal se elimina al terminar, incluso si el envío falla.

El servidor tiene 1 GB compartido con dos servicios de LR. El límite inicial es
**3 conexiones simultáneas de Renova**, con heap de 160 MB y límite de memoria de
260 MB. Es una protección para esta instalación, no una capacidad comercial
garantizada. Las vinculaciones sin escanear se suspenden tras 3 minutos. Las
sesiones registradas se recuperan al reiniciar; los cierres temporales reconectan
con espera progresiva. Cerrar sesión elimina solo las credenciales de ese negocio.

## Ruta pública

`https://wa-bot.sistemalr.com/renova` usa el túnel técnico existente. Su regla nueva
va **antes** de la regla raíz de LR:

```yaml
ingress:
  - hostname: wa-bot.sistemalr.com
    path: ^/renova(/.*)?$
    service: http://127.0.0.1:3003
  - hostname: wa-bot.sistemalr.com
    service: http://127.0.0.1:3001
  - service: http_status:404
```

El prefijo se conserva al pasar por Cloudflare. La copia anterior de la
configuración está en el directorio privado de estado. No modificar los
directorios de credenciales ni las unidades Node de LR.

## Publicación y comprobación

1. Copiar esta carpeta a un directorio de release; ejecutar `npm ci --omit=dev`.
2. Crear el archivo privado de entorno siguiendo `.env.example` y generar una
   clave aleatoria de al menos 32 bytes. Nunca reutilizar la clave de LR.
3. Instalar la unidad y ejecutar `systemctl --user daemon-reload`,
   `systemctl --user enable --now renova-whatsapp.service`.
4. Comprobar `GET /renova/healthz` (público, sin detalles) y
   `GET /renova/health` (con `apikey`, incluye capacidad y memoria).
5. Configurar en Vercel `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` y
   `APP_PUBLIC_URL`; desplegar de nuevo para que surtan efecto.
6. En Configuración de Renova, pulsar **Vincular WhatsApp** y escanear el QR
   desde WhatsApp > Dispositivos vinculados. Verificar estado conectado,
   número, envío autorizado, recepción y reconexión con un teléfono real.

Pruebas: `npm test`; en Linux con las dependencias instaladas,
`RUN_CODEC_TEST=1 npm test` incluye la conversión real de audio. Los tests
automatizados usan sockets simulados y no envían mensajes a personas. La prueba
pública del 11/12/2026 generó un QR real y eliminó después la sesión de prueba;
la vinculación física y la entrega real requieren el teléfono del propietario.

Los webhooks guardan una cola privada de eventos, reintentan tras un fallo y
usan el identificador del evento para la deduplicación en Supabase. No se
almacena el contenido de las conversaciones en esa cola. No registrar QRs,
tokens ni cuerpos de mensajes. Respaldar el estado privado cifrado antes de
cambiar de servidor y tratarlo como acceso a las cuentas de WhatsApp.

El procesamiento periódico de `/api/cron/process-queue` es un componente
independiente. No habilitar un temporizador nuevo sin revisar antes los envíos
pendientes: la base de producción contenía mensajes antiguos al migrar.
La integración usa Baileys; no es la API oficial de WhatsApp Business de Meta.
