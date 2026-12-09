# Nota técnica: cierres anticipados de ciclos de evaluación

**Estado:** parche probado localmente; falta aprobarlo y publicarlo.

## Causa raíz

**El sistema leía la fecha límite local de cada organización como si fuera hora UTC.** El código agregaba una `Z` (UTC) a la fecha e ignoraba la zona horaria de la organización. La misma línea estaba en el cierre automático, la validación de envíos y el contador.

## Cuándo y por qué comenzó

Según el equipo, empezó el martes 24 de febrero, al apagar el proceso en Ruby y pasar toda la ejecución al servicio en Node.js. No se notó esa semana porque solo vencieron lotes en Londres, donde la hora local coincidía con UTC.

No está verificado que el proceso en Ruby convirtiera según la zona horaria.

## Evaluaciones afectadas

| Cuenta | Plazo local | Cerró o rechazó | Impacto reportado |
|---|---|---|---|
| Grupo Textil Bajío (México) | 3 de marzo, 23:59 | 17:59 | 312 cuestionarios incompletos |
| Minera Andina Sur (Chile) | 4 de marzo, 23:59 | 20:59 | 184 revisiones de jefatura sin enviar |
| Dos cuentas mexicanas (#42) | Día de vencimiento, 23:59 | Rechazo a las 19:15 | Sin cifra reportada |

- **#42:** el envío devolvía `409 CYCLE_EXPIRED` con el panel en `OPEN`, porque la validación rechaza por fecha antes de que cambie el estado.
- **#45:** RR.HH. de Minera Andina Sur vio 0 horas cerca de las 21:00. Además, el contador mostraba 0 durante la última hora; ambas cosas quedan corregidas.

## Efecto del parche por país

Todos pasan a cerrar a la hora local configurada. Para un plazo de las 23:59:

| País | Antes del parche cerraba a las | Efecto del parche | ¿Avisar al cliente? |
|---|---|---|---|
| México | 17:59 | Gana 6 horas | No por el cambio de horario |
| Colombia y Perú | 18:59 | Gana 5 horas | No |
| Argentina y Brasil | 20:59 | Gana 3 horas | No |
| Chile | 20:59 (19:59 en invierno) | Gana 3 horas (4 en invierno) | No por el cambio de horario |
| **España** | 00:59 (01:59 en verano) del día siguiente | **Pierde 1 hora (2 en verano)** | **Sí** |
| **Reino Unido** | 23:59 (00:59 en verano) | Sin cambio en invierno; **pierde 1 hora en verano** | **Sí, antes del 29 de marzo** |
| Fuera de la lista y sin zona propia | 23:59 UTC | Sin cambio; sigue usando UTC | No |

Horas de México, Colombia, Perú, Argentina, Brasil y Chile según la zona principal de cada país.

## Definiciones de producto y operación acordadas

1. **Encuestas que no pudieron enviarse:** Operaciones se hace cargo. Quedan fuera del alcance del parche, que no reabre ciclos.
2. **Clientes cuyo cierre era más tarde que el configurado:** se les avisa para que se ajusten al horario correcto. España debe avisarse antes de publicar.

## Tipos de clientes corporativos

| Tipo de cliente | Definición |
|---|---|
| Hora local detrás de UTC (América) | Ganan tiempo; sus encuestas pendientes las gestiona Operaciones |
| Hora local delante de UTC (España; Reino Unido en verano) | Se les avisa del horario correcto |
| Con zona horaria propia configurada | Manda su zona; se avisa si queda delante de UTC |
| Con personas en varias zonas | Por confirmar. Propuesta: un solo plazo, el de la zona de la organización |
| País fuera de la lista y sin zona propia | Por confirmar. Propuesta: configurar su zona propia |

## Antes y después de publicar

- Publicar antes de las 23:59 UTC del día de vencimiento: ese día vencen 23 procesos en Bogotá, Lima, Buenos Aires y Madrid (cerca de 19.400 colaboradores).
- Confirmar que este es el servicio que corre en producción y que las fechas reales se guardan sin `Z`.
- Éxito: cero cierres o rechazos antes de las 23:59 locales.
- No hay interruptor para apagar el cambio; se revierte el Pull Request.

## Pendientes

- Usar siempre el reloj del servidor: las interfaces de envío y cierre aceptan una hora enviada por quien llama (`referenceTime`).
- Validar país y zona al registrar organizaciones, y avisar si una fecha límite está mal escrita.
- La pantalla de ciclos se genera al compilar; con datos reales mostraría estados desactualizados.
- Impedir publicaciones con pruebas fallando: 3 de 7 fallaban por este error antes del parche.
