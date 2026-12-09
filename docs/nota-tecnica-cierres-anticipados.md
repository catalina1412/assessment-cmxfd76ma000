# Nota técnica: cierres anticipados de ciclos de evaluación

## Causa raíz

La fecha límite se guarda en hora local de la organización (`2026-03-03T23:59:00`), pero el código le agregaba una `Z` y la leía como UTC. La zona horaria de la organización no se usaba. La misma línea estaba repetida en el cierre automático, la validación de envíos y el contador del resumen.

| Zona (marzo) | Efecto con plazo 23:59 local |
|---|---|
| México (UTC-6) | Cerraba a las 17:59 |
| Colombia y Perú (UTC-5) | Cerraba a las 18:59 |
| Chile y Argentina (UTC-3) | Cerraba a las 20:59 |
| Reino Unido (UTC+0) | Correcto |
| España (UTC+1) | Cerraba a las 00:59 del día siguiente |

En el #42 el panel seguía en `OPEN` porque la validación de envíos rechaza por fecha, sin esperar a que el cierre automático cambie el estado.

## Cuándo y por qué comenzó

Según el equipo, el martes 24 de febrero se apagó el worker en Ruby y toda la ejecución pasó al servicio en Node.js. No se notó esa semana porque solo vencieron lotes en Londres, donde la hora local coincidía con UTC.

No se pudo verificar en este repositorio (no contiene el worker anterior ni el historial de la migración) que el worker en Ruby sí convertía por zona horaria.

## Qué cambia

- Una sola función (`getDeadlineInstant`) calcula el plazo para el cierre, los envíos y el contador.
- Usa la zona propia de la organización; si falta o es inválida, la del país.
- Considera horario de verano. Si una hora local se repite o no existe, toma el momento más tardío.
- El contador redondea hacia arriba: ya no muestra 0 durante la última hora.
- No modifica fechas guardadas, envíos ni ciclos ya cerrados.

**Atención:** España (y Reino Unido en verano) pasa a cerrar antes que con el código actual, que es la hora que la organización configuró.

## Definiciones de producto y operación

Propuestas, **pendientes de aprobación**.

| Situación | Definición propuesta |
|---|---|
| Regla general | Un solo plazo por ciclo, en la zona configurada por la organización |
| Organización con personas en varias zonas | Mismo plazo para todas, según la zona de la organización |
| Ciclos cerrados antes de tiempo | Reabrir solo para quienes no enviaron, con plazo acordado con cada cliente y sin tocar lo enviado |
| Organizaciones que recibieron envíos después del plazo | Conservar los envíos e informar al cliente |
| Si el parche no se publica antes del primer cierre erróneo | Extender a mano los plazos de los ciclos en América |

## Publicación y medición

- Publicar antes de las 23:59 UTC del día de vencimiento (18:59 en Bogotá y Lima).
- Éxito: cero cierres o rechazos antes de las 23:59 locales.
- Después de los cierres, revisar estado y envíos rechazados por organización.

## Supuestos

- Las organizaciones tienen bien configurados su país y zona horaria. El repositorio no incluye datos reales para comprobarlo.

## Pendientes (no incluidos en el parche)

1. **Seguridad:** `/api/submissions` y `/api/cycles/sweep` aceptan `referenceTime` desde quien llama. Permite enviar fuera de plazo en un ciclo aún abierto o forzar cierres. Debe usarse siempre el reloj del servidor.
2. Un país fuera de la lista sigue usando UTC. Validar país y zona al registrar la organización.
3. En países con varias zonas, una organización sin zona propia usa la principal del país.
4. Una fecha límite mal escrita deja el ciclo abierto sin avisar.
5. La pantalla `/cycles` se genera al compilar; con datos reales mostraría estados desactualizados.
6. No hay un proceso para reabrir ciclos.
7. Antes de futuras migraciones, comparar resultados del sistema antiguo y el nuevo en varias zonas horarias.
