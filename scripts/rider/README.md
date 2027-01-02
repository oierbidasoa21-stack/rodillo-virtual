# Ciclista 3D (T28)

Genera `public/rider/rider-{high,medium,low}.glb`: el ciclista de la vista 3D, uno por calidad
gráfica (Alta, Media y Baja; el fantasma usa siempre el de Baja). La app los carga en segundo
plano y, mientras tanto o si no puede, dibuja el ciclista sencillo de formas.

```
BLENDER=/ruta/a/blender scripts/rider/generate.sh        # todas las etapas
BLENDER=/ruta/a/blender scripts/rider/generate.sh 4 5 6 7 # solo de la equipación en adelante
```

Necesita Blender 4.2 LTS con la extensión **MPFB 2** y sus paquetes de activos
`makehuman_system_assets` y `skins02`, Python 3 con numpy y Pillow, y Node (para `npx`).

## Etapas

1. `stage1.py`: cuerpo de MPFB (hombre de 1,78 m), esqueleto `game_engine` de 53 huesos con sus
   pesos, piel y ojos.
2. `stage2.py`: postura sobre la bici con las mismas cifras que `src/domain/world/rider.ts`
   (cadera, manivela, sillín, manetas) y la manivela en `RIDER_BIND_CRANK_RAD`. Piernas y brazos
   por cinemática inversa de dos huesos, la espalda redondeada y la cabeza mirando a la carretera.
3. `stage3.py`: esa postura pasa a ser la de reposo del modelo, con un suavizado correctivo que
   quita la pérdida de volumen del _skinning_ en caderas y hombros.
4. `kit_textures.py`: la equipación pintada sobre la propia piel (el mismo mapa UV): maillot con
   costuras, tres bolsillos, cremallera y cuello; culotte con banda de silicona; calcetines;
   guantes sin dedos; pelo corto en la nuca, cejas y barba de un día. Sale el color, un mapa de
   normales (costuras, bolsillos, bajos y arrugas en la cintura y detrás de la rodilla) y la
   rugosidad. Diseño propio y sobrio, sin marcas.
5. `stage5.py` y `accessories.py`: casco con ventilaciones y correas, gafas envolventes y
   zapatillas con suela, cala y rueda de cierre, modelados aquí con números (sin activos de
   fuera), cada uno rígido en su hueso (cabeza o pie). El pie que queda dentro de la zapatilla se
   quita.
6. `stage6.py`: todo el equipo en un material de paleta (una textura de 32 × 32), versiones de
   menos triángulos para Media y Baja y un `.glb` por nivel con texturas WebP.
7. Cuantización con `@gltf-transform/cli` (`KHR_mesh_quantization`: three.js la lee sin
   decodificador, así que la CSP no cambia por ello).

`render.py` hace vistas de prueba en Blender con una bici de palos (no entra en la app).

## Procedencia y licencias

| Pieza                                                    | De dónde sale                             | Licencia                                 |
| -------------------------------------------------------- | ----------------------------------------- | ---------------------------------------- |
| Malla base y _targets_ del cuerpo                        | MakeHuman, a través de MPFB 2             | CC0 (liberados por MakeHuman en 2020)    |
| Piel `young_caucasian_male`                              | paquete `makehuman_system_assets` de MPFB | CC0 (lo dice su `.mhmat`)                |
| Ojos `low-poly`                                          | paquete `makehuman_system_assets`         | CC0 (lo dice su `.mhclo`)                |
| Esqueleto `game_engine` y sus pesos                      | datos de MPFB 2                           | CC0 (lo dice `weights.game_engine.json`) |
| Equipación, casco, gafas, zapatillas, pelo, cejas, barba | hechos en estos scripts                   | del proyecto                             |

El código de MPFB es GPL 3, pero solo se usa para generar: nada de su código entra en la app ni
en los `.glb`. Nada sale de Sketchfab ni de otras tiendas de modelos.
