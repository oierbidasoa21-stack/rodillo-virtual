# Fase 8 — Rodillo inteligente (FTMS), adelantada con rodillo simulado

Issues #10, #11 y #12 (milestone «Fase 8 — Rodillo inteligente»), más los cambios virtuales.

**Decisión del usuario (2026-12-09):** la fase se adelanta sin esperar al hardware, con un **rodillo FTMS simulado**. El rodillo previsto es un **Van Rysel D500** (Bluetooth FTMS; la versión actual trae un solo piñón, el «Zwift Cog»), que llegará probablemente en Navidad. La prueba real se hace cuando llegue. Lo más útil va primero, porque el crédito del usuario caduca el 16-12.

## Qué entra

1. **FTMS (0x1826) por Web Bluetooth**:
   - lectura de _Indoor Bike Data_ (potencia, cadencia y velocidad);
   - control por el _Fitness Machine Control Point_: _Request Control_, _Start_, _Set Target Power_ (ERG) y _Set Indoor Bike Simulation Parameters_ (pendiente, viento, Crr y CdA), con sus respuestas;
   - errores y desconexión.
2. **Rodillo FTMS simulado** en `sensors/simulated/`, que responde a la pendiente y al ERG, para desarrollar y probar sin hardware.
3. **Modo simulación** en rutas: la pendiente de la ruta ajusta la resistencia.
4. **Modo ERG** en las sesiones por potencia: el rodillo fija la potencia del bloque.
5. **Cambios virtuales**: marchas en la app (teclado y botones en pantalla) que cambian la resistencia, pensadas para el D500 con un solo piñón.
6. Lo que solo se puede comprobar con el rodillo real se apunta como **prueba con hardware pendiente**.

## Diseño

### Protocolo (lógica pura en `domain/ftms/`, con tests)

Todo en _little endian_, según la especificación FTMS 1.0 del Bluetooth SIG.

- **Indoor Bike Data (0x2AD2)**: campos opcionales según los bits de _flags_ (16 bits). Ojo con el bit 0 («More Data»): **si vale 0, la velocidad instantánea sí viene**. Se leen velocidad (0,01 km/h), cadencia (0,5 rpm) y potencia (W, con signo); el resto de los campos se salta según su tamaño.
- **Fitness Machine Feature (0x2ACC)**: qué sabe hacer el rodillo (_power target_, _indoor bike simulation_) y los rangos (_Supported Power Range_, 0x2AD8).
- **Control Point (0x2AD9)**, escritura con respuesta (indicación 0x80, código, resultado):

  | Orden                                 | Código | Parámetros                                                                                      |
  | ------------------------------------- | ------ | ----------------------------------------------------------------------------------------------- |
  | Request Control                       | 0x00   | —                                                                                               |
  | Reset                                 | 0x01   | —                                                                                               |
  | Set Target Power                      | 0x05   | sint16, W                                                                                       |
  | Start or Resume                       | 0x07   | —                                                                                               |
  | Stop or Pause                         | 0x08   | uint8 (1 parar, 2 pausa)                                                                        |
  | Set Indoor Bike Simulation Parameters | 0x11   | viento sint16 (0,001 m/s), pendiente sint16 (0,01 %), Crr uint8 (0,0001), CwA uint8 (0,01 kg/m) |

- Funciones puras: `parseIndoorBikeData`, `parseFeatures`, `encode…` para cada orden y `parseControlResponse`. Tests con paquetes calculados a mano.

### Sensor (`sensors/`)

- Tipo nuevo `trainer`, con la misma interfaz que los demás (`connect`, `disconnect`, lecturas con marca de tiempo y estado). Además lleva **control**: `setTargetPower(w)`, `setSimulation({ gradePct, windMs, crr, cwa })` y `release()`.
- **BLE** (`ble/ftmsSensor.ts`):
  - al conectar, suscribe _Indoor Bike Data_ y las indicaciones del _Control Point_, lee las funciones y pide control con _Request Control_ y _Start_;
  - las órdenes van en cola, una a la vez, esperando su respuesta (con tiempo límite);
  - la pendiente se manda como mucho una vez por segundo y solo si cambia;
  - si se pierde la conexión, la reconexión de siempre y, al volver, se pide control otra vez y se repite la última orden.
- **Simulado** (`simulated/simulatedTrainer.ts`): con la cadencia de un ciclista simulado, la potencia sale de la resistencia. En ERG va hacia el objetivo con una pequeña inercia; en simulación, de la física de `domain/physics` con la pendiente recibida. Se activa en Ajustes → Desarrollo, como los otros simulados.
- **La app nunca inventa datos**: con rodillo conectado, la potencia, la cadencia y la velocidad son las **medidas** (sin «estimada»). La potencia estimada por curva de rodillo tonto sigue para quien no tenga rodillo inteligente.

### Modos

- **Simulación** (rutas): la pendiente del punto actual de la ruta (la misma del perfil), suavizada, más Crr 0,005 y CdA 0,32 por defecto.
- **ERG** (sesiones por potencia): el objetivo de cada bloque (% del FTP) en vatios, al empezar el bloque y al cambiar. Sin FTP no hay ERG: la app lo dice y usa el modo simulación con pendiente 0.
- En pausa y al terminar, la app suelta el control (resistencia mínima).

### Cambios virtuales (`domain/gears/`, con tests)

Con un solo piñón, el rodillo no sabe qué «marcha» lleva el ciclista. La app las simula:

- **Desarrollo virtual**: una tabla de marchas (por defecto 2 × 12, de 34×34 a 50×11, configurable), con la marcha actual en el estado. Se sube y baja con el teclado (flechas arriba y abajo, o `+` y `−`) y con dos botones grandes en pantalla.
- **Cómo cambia la resistencia**: la velocidad virtual sale de la cadencia medida × el desarrollo de la marcha × la circunferencia de rueda. La potencia que costaría ir a esa velocidad en la pendiente actual (la misma física que la velocidad virtual) se manda como **objetivo de ERG**, como mucho una vez por segundo. Con el mismo pedaleo, una marcha más dura pide más vatios y una más blanda menos, como en una bici de verdad.
- **Por qué ERG y no la pendiente**: funciona con cualquier rodillo FTMS que acepte _Set Target Power_, y la relación marcha → esfuerzo es directa y comprobable en tests. Mandar una pendiente «corregida» depende de cómo cada rodillo calcula su resistencia, que no se puede probar sin el aparato.
- Con cambios virtuales **apagados** (rodillo con cassette de verdad), en rutas se manda la pendiente con _Set Indoor Bike Simulation Parameters_.
- Límites: el objetivo se recorta al rango del rodillo; a cadencia 0 no se pide nada.

## Plan

Un PR por paso, cada uno desde `main` (refs #10, #11 y #12; el último cierra los tres):

| Orden | Qué                                                                                                                         |
| ----- | --------------------------------------------------------------------------------------------------------------------------- |
| 1     | Este plan, `ROADMAP` y `CLAUDE.md`                                                                                          |
| 2     | `domain/ftms/`: parseo de Indoor Bike Data, funciones del rodillo, órdenes del Control Point y respuestas, con tests        |
| 3     | `domain/gears/`: marchas virtuales y potencia objetivo por cadencia, marcha y pendiente, con tests                          |
| 4     | Sensor `trainer`: FTMS por Web Bluetooth y rodillo simulado, conexión en Ajustes, lecturas medidas en el player y las rutas |
| 5     | Control: modo simulación en rutas, ERG en sesiones por potencia, cambios virtuales con teclado y botones; manual y capturas |
| 6     | Cierre: prueba contra GitHub Pages con el rodillo simulado, contexto y pruebas con hardware pendientes                      |

## Hecho

- **1** (#179): este plan.
- **2** (#181): protocolo FTMS en `domain/ftms/`.
- **3** (#182): marchas virtuales en `domain/gears/`, sin saltos al arrancar ni a cadencia baja.
- **4** (#183): sensor `trainer` (FTMS por Web Bluetooth y simulado) y `liveRide`, con la potencia medida por delante de la estimada.
- **5** (#184): control. `planTrainerOrder` decide cada segundo qué pedir y `useTrainerControl` lo manda solo si cambia, y suelta el rodillo en pausa y al terminar. ERG en las sesiones por potencia; marchas virtuales (por defecto) o pendiente en las rutas. `GearControl` con ↑/↓, +/− y dos botones, y el ajuste «Cambios virtuales». Si se deja de pedalear, el rodillo se suelta para que al volver a arrancar no haya pared. Probado con `fase8-control.mjs`.
- **6** (2026-12-09): cierre. `fase8-rodillo.mjs`, `fase8-control.mjs` y `fase14-csp.mjs` contra GitHub Pages, en verde y sin violaciones de la CSP. La lista para probar el rodillo real está en `pendientes/PENDIENTES.md` (pruebas con hardware real).

## Pruebas con hardware pendientes (cuando llegue el D500)

- Que Chrome en Windows lo encuentre y conecte por Web Bluetooth, y qué funciones anuncia.
- Lectura de potencia, cadencia y velocidad frente a lo que marque su app.
- _Request Control_ aceptado; ERG que sigue el objetivo y cuánto tarda; simulación que endurece en las subidas.
- Cambios virtuales: que el cambio de marcha se note y no sea brusco ni lento (ajustar el ritmo de envío si hace falta).
- Desconexión y reconexión en mitad de una sesión.

## Criterios

- Lint, tests y build en verde en cada PR.
- Con el rodillo simulado: lecturas en el player y en las rutas, el ERG sigue el objetivo, la pendiente cambia la potencia y las marchas cambian el esfuerzo.
- Nada inventado: sin rodillo no hay potencia medida; las métricas estimadas siguen marcadas como estimadas.
- Manual al día, con capturas hechas con el rodillo simulado.
