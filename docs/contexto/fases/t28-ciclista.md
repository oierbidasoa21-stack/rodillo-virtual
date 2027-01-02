# T28 — Ciclista que parezca una persona

Pedida por el usuario el 2027-01-01 (issue #238). Los requisitos están en `pendientes/PENDIENTES.md` (T28). El orden de prioridades y las condiciones de la revisión las fijó el coordinador el 2027-01-02:

1. postura y pedaleo;
2. maillot y culotte vistos de espaldas;
3. casco, zapatillas, guantes y gafas;
4. la bici, al nivel del ciclista;
5. luz del entorno y sombra de contacto;
6. la cara.

El visto bueno se da con capturas dentro de la app, siempre con el ciclista vestido.

## Plan

1. **Generador en Blender** (`scripts/rider/`, con procedencia y licencias en su README):
   - cuerpo de MPFB (MakeHuman, CC0) con el esqueleto `game_engine`;
   - la postura de montar como pose de reposo;
   - la equipación pintada sobre la piel (color, normal y rugosidad);
   - casco, gafas y zapatillas hechos con números;
   - tres niveles de detalle;
   - un `.glb` por nivel.
2. **En la app** (`ui/world/rider/human.ts`):
   - carga diferida del nivel de la calidad elegida (el fantasma, siempre el ligero);
   - IK a partir de `riderPose`: pies en los pedales, rodillas y codos de dos huesos, manos en las manetas;
   - la espalda se yergue en subida y la cabeza y los hombros tienen vida (`riderLife`, en el dominio y con tests);
   - mientras no carga, el muñeco anterior.
3. **Bici**: sillín y manillar a la medida de una persona de 1,78 m, y un plato con brazos (el disco macizo parecía un tapacubos).
4. **Luz**: mapa de entorno con el cielo del día solo para el ciclista, y sombra de contacto también en Baja.
5. **Capturas en la app** con un build aparte (`vite build --mode capture`, `ui/world/capture.ts`). Vistas:
   - de lado y de tres cuartos;
   - de espaldas de cerca y desde la cámara de la salida;
   - de la cara;
   - una vuelta de pedal en ocho fases.
6. **Medición** antes y después, con la misma ruta y nivel: draw calls, triángulos, texturas y CPU.

## Hecho (2027-01-02, aprobado por el coordinador tras dos rondas de capturas)

- **Tres `.glb`**. El generador es reproducible: da los mismos bytes.

  | Nivel | Tamaño  | Triángulos (cuerpo + equipo) | Texturas del cuerpo         |
  | ----- | ------- | ---------------------------- | --------------------------- |
  | Alta  | 1,1 MB  | 22,8k + 15,6k                | 1536 px (rugosidad, 768 px) |
  | Media | 0,48 MB | 9k + 5,2k                    | 1024 px                     |
  | Baja  | 0,18 MB | 3,2k + 1,8k                  | 512 px                      |

- **Primera ronda**:
  - postura, pedaleo, equipación, casco, gafas y zapatillas;
  - reflejos del cielo y sombra de contacto;
  - el sillín y el manillar ajustados a la persona;
  - un plato con brazos.
- **Segunda ronda**:
  - cámara cercana (seguida respecto al ciclista), con «Lejos» en Ajustes;
  - casco de carretera con canales largos y punta;
  - gomas y palancas de freno;
  - plato con dientes, bielas con volumen, cables, bidón y cinta;
  - piel morena con relieve de gemelos y cuádriceps;
  - lente de espejo;
  - guantes cortados por los huesos de la mano.
- **Test con un esqueleto de prueba**:
  - el eje del pedal queda bajo la planta en 24 ángulos de manivela (menos de 2 mm), con la bici movida y girada;
  - las piernas mantienen su largo y la rodilla va por delante;
  - las manos no se mueven de las manetas, también en subida.
- **Medición en Alta**, `main` y la rama alternadas dos veces en la misma máquina (demo de la Sierra Imaginaria, SwiftShader; los fps no cuentan):

  | Medida          | `main`               | Rama             |
  | --------------- | -------------------- | ---------------- |
  | Draw calls      | 132                  | 94               |
  | Triángulos      | 0,49 M               | 0,57 M           |
  | Texturas        | 34 MB                | 52 MB            |
  | CPU media / p95 | 2,2–2,3 / 3,2–3,5 ms | 2,5 / 3,4–3,5 ms |

  En Media y Baja, las texturas dan 18 y 4 MB, frente a 10 y 2 MB en `main`. Hay menos draw calls porque el muñeco eran unas veinte piezas y el modelo son dos mallas.

## Falta

- Verlo en el portátil del usuario: los fps y el aspecto con una tarjeta gráfica de verdad.
