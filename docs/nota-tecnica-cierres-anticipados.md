# Nota técnica: cierres anticipados de ciclos de evaluación

## Resumen

Los ciclos de evaluación cerraban, rechazaban envíos y mostraban 0 horas antes del plazo. La causa es que la fecha límite local se leía como hora UTC. El día de la corrección vencían 23 procesos en Bogotá, Lima, Buenos Aires y Madrid (cerca de 19.400 colaboradores).

## Causa raíz

La fecha límite se guarda en la hora local de la organización, pero el código le agregaba una `Z` y la leía como UTC. La zona horaria de la organización no se usaba. La misma línea estaba repetida en el cierre automático, la validación de envíos y el contador.

| Zona (marzo) | Efecto con plazo 23:59 local |
|---|---|
| México (UTC-6) | Cerraba a las 17:59 |
| Colombia y Perú (UTC-5) | Cerraba a las 18:59 |
| Chile y Argentina (UTC-3) | Cerraba a las 20:59 |
| Reino Unido (UTC+0) | Correcto |
| España (UTC+1) | Cerraba a las 00:59 del día siguiente |

En el #42 el panel seguía en `OPEN` porque la validación de envíos rechaza por fecha, sin esperar a que el cierre automático cambie el estado.

## Cuándo y por qué comenzó

Según el equipo, el martes 24 de febrero se apagó el proceso en Ruby y toda la ejecución pasó al servicio en Node.js. No se notó esa semana porque solo vencieron lotes en Londres, donde la hora local coincidía con UTC.

No se pudo verificar en el repositorio que el proceso en Ruby sí convertía según la zona horaria.

## Priorización

| Prioridad | Qué | Estado |
|---|---|---|
| 1. Hoy, antes del cierre | Calcular el plazo según la zona de cada organización | Listo y probado |
| 1. Hoy, antes del cierre | Que el contador no muestre 0 en la última hora | Listo y probado |
| 1. Hoy, antes del cierre | Aprobación y publicación del parche | Pendiente |
| 2. Siguiente cambio | Usar siempre el reloj del servidor al recibir envíos y cerrar ciclos | Pendiente |
| 3. Prevención | Validar país y zona al registrar organizaciones; comparar sistemas antes de migrar | Pendiente |
| Fuera de alcance | Reabrir ciclos cerrados antes de tiempo en México y Chile | A cargo de Operaciones |

## Qué cambia el parche

- Una sola función calcula el plazo para el cierre, los envíos y el contador.
- Usa la zona propia de la organización; si falta o es inválida, la del país.
- Considera el horario de verano.
- El contador ya no muestra 0 mientras el ciclo recibe envíos.
- No modifica fechas guardadas ni envíos, y no reabre ciclos cerrados (verificado con una prueba). Un ciclo que siga en `OPEN` vuelve a aceptar envíos hasta su plazo local.

**Atención:** España (y Reino Unido en verano) pasa a cerrar antes que con el código actual, a la hora que la organización configuró.

## Definiciones de producto y operación

Propuestas, **pendientes de aprobación** (la reapertura ya está asignada a Operaciones).

| Situación | Definición propuesta |
|---|---|
| Regla general | Un solo plazo por ciclo, en la zona configurada por la organización |
| Organización con personas en varias zonas | Mismo plazo para todas |
| Ciclos cerrados antes de tiempo | La reapertura la gestiona Operaciones, fuera del alcance de este parche, sin alterar lo ya enviado |
| Envíos recibidos después del plazo | Conservarlos e informar al cliente |
| El parche no se publica a tiempo | Extender a mano los plazos de los ciclos en América |

## Publicación y medición

- Publicar antes de las 23:59 UTC del día de vencimiento (18:59 en Bogotá y Lima).
- Éxito: cero cierres o rechazos antes de las 23:59 locales.
- Después de los cierres, revisar estado y envíos rechazados por organización.

## Supuestos y límites

- Se asume que las organizaciones tienen bien configurados su país y zona. No hay datos reales para comprobarlo.
- Un país fuera de la lista sigue usando UTC.
- En países con varias zonas, una organización sin zona propia usa la principal.
- Una fecha límite mal escrita deja el ciclo abierto sin avisar.
- La pantalla de ciclos se genera al compilar; con datos reales mostraría estados desactualizados.
- Las interfaces de envío y cierre aceptan una hora enviada por quien llama (`referenceTime`), lo que permite saltarse el plazo o forzar cierres.
