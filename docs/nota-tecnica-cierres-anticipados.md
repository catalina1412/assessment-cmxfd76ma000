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

Los países incluidos pasan a cerrar a la hora local configurada. España queda excluida. Para un plazo de las 23:59:

| País | Antes del parche cerraba a las | Efecto del parche | ¿Avisar al cliente? |
|---|---|---|---|
| México | 17:59 | Gana 6 horas | No por el cambio de horario |
| Colombia y Perú | 18:59 | Gana 5 horas | No |
| Argentina y Brasil | 20:59 | Gana 3 horas | No |
| Chile | 20:59 (19:59 en invierno) | Gana 3 horas (4 en invierno) | No por el cambio de horario |
| **España** | 00:59 (01:59 en verano) del día siguiente | **Excluida: sigue igual** | **Por revisar (riesgo 4)** |
| **Reino Unido** | 23:59 (00:59 en verano) | Sin cambio en invierno; **pierde 1 hora en verano** | **Por revisar antes del 29 de marzo (riesgo 4)** |
| Fuera de la lista y sin zona propia | 23:59 UTC | Sin cambio; sigue usando UTC | No |

Horas de México, Colombia, Perú, Argentina, Brasil y Chile según la zona principal de cada país.

## Definiciones de producto y operación acordadas

1. **Encuestas que no pudieron enviarse:** Operaciones se hace cargo. Quedan fuera del alcance del parche, que no reabre ciclos.
2. **Clientes cuyo cierre era más tarde que el configurado:** España queda excluida del parche hasta revisarlo con Operaciones (riesgo 4).

## Tipos de clientes corporativos

| Tipo de cliente | Definición |
|---|---|
| Hora local detrás de UTC (América) | Ganan tiempo; sus encuestas pendientes las gestiona Operaciones |
| Hora local delante de UTC | España: excluida por ahora. Reino Unido: cambia en verano (riesgo 4) |
| Con zona horaria propia configurada | Manda su zona, salvo en cuentas de España, excluidas por ahora |
| Con personas en varias zonas | Por confirmar. Propuesta: un solo plazo, el de la zona de la organización |
| País fuera de la lista y sin zona propia | Por confirmar. Propuesta: configurar su zona propia |

## Riesgos identificados

| # | Nivel | Riesgo | Qué hacer | Cuándo |
|---|---|---|---|---|
| 1 | Alto | El parche no se publica antes del primer cierre erróneo y América cierra antes de tiempo | Publicar a tiempo; si no, extender a mano esos plazos | Antes de publicar |
| 2 | Alto | Producción difiere del repositorio (otro servicio o fechas guardadas con `Z`) y la falla sigue | Tecnología confirma el servicio y revisa registros reales | Antes de publicar |
| 3 | Alto | Las interfaces de envío y cierre aceptan una hora enviada por quien llama (`referenceTime`): permite saltarse el plazo o forzar cierres | Usar siempre el reloj del servidor | Siguiente cambio |
| 4 | Medio | España queda excluida y sigue cerrando 1 hora después del plazo (2 en verano). Reino Unido sí cambia: 1 hora antes desde el 29 de marzo | Revisar con Operaciones cuándo incluir España y si se avisa a los clientes | Después |
| 5 | Medio | No hay interruptor para apagar el cambio | Tener lista la reversión del Pull Request | Al publicar |
| 6 | Medio | GitHub no corre pruebas automáticas; 3 de 7 fallaban antes del parche | Correr las pruebas antes de aprobar e impedir publicar con fallas | Antes de publicar |
| 7 | Medio | País fuera de la lista, varias zonas sin zona propia o zona mal configurada: cierre a destiempo | Validar país y zona al registrar organizaciones | Prevención |
| 8 | Bajo | Reglas horarias desactualizadas en el servidor | Usar una versión reciente de Node (probado con 22) | Antes de publicar |
| 9 | Bajo | Una fecha límite mal escrita deja el ciclo abierto sin avisar | Validar el formato y alertar | Prevención |
| 10 | Bajo | La pantalla de ciclos se genera al compilar y mostraría estados desactualizados | Generarla en cada visita | Prevención |

## Publicación y medición

- Publicar antes de las 23:59 UTC del día de vencimiento: ese día vencen 23 procesos en Bogotá, Lima, Buenos Aires y Madrid (cerca de 19.400 colaboradores).
- Éxito: cero cierres o rechazos antes de las 23:59 locales.
