# Nota técnica: cierres anticipados de ciclos de evaluación

## Diagnóstico

**El sistema leía la fecha límite local de cada organización como si fuera hora UTC.** Por eso, al oeste de UTC los ciclos cerraban antes del plazo y al este cerraban después.

| Pregunta | Respuesta |
|---|---|
| Qué pasaba | El ciclo se cerraba, rechazaba envíos y mostraba 0 horas fuera de la hora fijada |
| Causa técnica | El código agregaba una `Z` (UTC) a la fecha local e ignoraba la zona de la organización |
| Dónde estaba | La misma línea en tres lugares: cierre automático, validación de envíos y contador |
| Desde cuándo | Martes 24 de febrero, al apagar el proceso en Ruby y pasar todo al servicio en Node.js (según el equipo) |
| Por qué no se notó antes | Esa semana solo vencieron lotes en Londres, donde la hora local coincidía con UTC |
| A quién afectaba | Organizaciones cuya hora local difiere de UTC |
| Riesgo del día de la corrección | 23 procesos en Bogotá, Lima, Buenos Aires y Madrid (cerca de 19.400 colaboradores) |

| Zona (marzo) | Efecto con plazo 23:59 local |
|---|---|
| México (UTC-6) | Cerraba a las 17:59 |
| Colombia y Perú (UTC-5) | Cerraba a las 18:59 |
| Chile y Argentina (UTC-3) | Cerraba a las 20:59 |
| Reino Unido (UTC+0) | Correcto |
| España (UTC+1) | Cerraba a las 00:59 del día siguiente |

**Sin verificar:** que el proceso en Ruby sí convertía según la zona horaria, y si ambos sistemas se compararon antes del cambio. El repositorio no contiene esa información.

**Señal para prevenir:** 3 de las 7 pruebas del repositorio fallaban por este error antes del parche. Conviene impedir publicaciones con pruebas fallando.

## Casos afectados en México y Chile

Entre las dos cuentas con cifras quedaron 496 formularios pendientes.

| Cuenta | Plazo local | Cerró o rechazó | Impacto reportado |
|---|---|---|---|
| Grupo Textil Bajío (México) | 3 de marzo, 23:59 | 17:59 (6 horas antes) | 312 cuestionarios incompletos |
| Minera Andina Sur (Chile) | 4 de marzo, 23:59 | 20:59 (3 horas antes) | 184 revisiones de jefatura sin enviar |
| Dos cuentas mexicanas (#42) | Día de vencimiento, 23:59 | Rechazo a las 19:15 | Sin cifra reportada |

Las 18 organizaciones británicas que vencieron el 28 de febrero no tuvieron reclamos.

## Problemas reportados: #42 y #45

**#42, envíos rechazados:** el envío devolvía `409 CYCLE_EXPIRED` con el panel en `OPEN`. La validación de envíos rechaza por fecha, sin esperar a que el cierre automático cambie el estado.

**#45, contador en 0:** administradoras de RR.HH. de Minera Andina Sur vieron 0 horas restantes cerca de las 21:00, tres horas antes del plazo. Esto generó dudas sobre si el proceso seguía recibiendo respuestas.

- **Causa:** el contador leía el plazo local como UTC, igual que el cierre y los envíos.
- **Problema adicional encontrado:** redondeaba hacia abajo y mostraba 0 durante la última hora, con el ciclo todavía abierto.
- **Corrección:** usa el plazo en la zona de la organización y redondea hacia arriba.
- **Verificación:** pruebas automáticas para Chile, Colombia, Perú, Argentina y España.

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
