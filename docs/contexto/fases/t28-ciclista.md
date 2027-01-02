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

## Hecho (2027-01-02, en la rama `feat/t28-rider`, pendiente del visto bueno)

- Los tres `.glb`:

  | Nivel | Tamaño  | Triángulos (cuerpo + equipo) | Texturas               |
  | ----- | ------- | ---------------------------- | ---------------------- |
  | Alta  | 1,2 MB  | 22,8k + 15,6k                | 2048 (rugosidad, 1024) |
  | Media | 0,43 MB | 9k + 5,2k                    | 1024                   |
  | Baja  | 0,17 MB | 3,2k + 1,8k                  | 512                    |

  El generador es reproducible: da los mismos bytes.

- Un test con un esqueleto de prueba comprueba que:
  - el eje del pedal queda bajo la planta en 24 ángulos de manivela (menos de 2 mm), con la bici movida y girada;
  - las piernas mantienen su largo y la rodilla va por delante;
  - las manos no se mueven de las manetas, también en subida.
- La CSP dejaba sin texturas cualquier `.glb`: `connect-src` gana `blob:` (ver decisiones).
- Medición (demo de la Sierra Imaginaria, SwiftShader; fps sin valor):

  | Nivel | Draw calls | Triángulos      | Texturas   | CPU media / p95          |
  | ----- | ---------- | --------------- | ---------- | ------------------------ |
  | Alta  | 132 → 91   | 0,49 M → 0,55 M | 34 → 66 MB | 1,6 / 2,4 → 1,8 / 2,5 ms |
  | Media | 127 → 86   | 0,41 M → 0,43 M | 10 → 18 MB | 1,6 / 2,2 → 1,7 / 2,2 ms |
  | Baja  | 68 → 49    | 0,33 M → 0,33 M | 2 → 4 MB   | 0,9 / 1,2 → 1,1 / 1,5 ms |

  Hay menos draw calls porque el muñeco eran unas veinte piezas y el modelo son dos mallas. La CPU sube un poco por la IK y el _skinning_.

## Falta

- El visto bueno del coordinador con las capturas.
- Después: el manual (capturas nuevas del ciclista), estado, registro y sesión, y el PR con `Closes #238`.
- No verificable desde la nube: los fps reales y el aspecto con una tarjeta gráfica de verdad.
