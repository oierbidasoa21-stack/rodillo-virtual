#!/bin/bash
# Genera el ciclista 3D (T28): public/rider/rider-{high,medium,low}.glb.
# Necesita Blender 4.2 LTS con la extensión MPFB 2 y sus paquetes de activos CC0
# (makehuman_system_assets y skins02), Python 3 con numpy y Pillow, y Node (npx).
# Variables: BLENDER (ruta del ejecutable), MPFB_DATA (carpeta data de los activos de MPFB),
#            OUT (carpeta de trabajo; por defecto, una temporal).
# Uso: scripts/rider/generate.sh [etapas...]   (por defecto, todas: 1 2 3 4 5 6 7)
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$D/../.." && pwd)
B=${BLENDER:-blender}
export MPFB_DATA=${MPFB_DATA:-$HOME/.config/blender/4.2/extensions/.user/user_default/mpfb/data}
O=${OUT:-$(mktemp -d)}
mkdir -p "$O"
SKIN=$MPFB_DATA/skins/young_caucasian_male/young_lightskinned_male_diffuse.png
stages=${*:-1 2 3 4 5 6 7}
for st in $stages; do
  echo "== etapa $st"
  case $st in
    1) "$B" -b --python "$D/stage1.py" -- "$O" ;;
    2) "$B" -b --python "$D/stage2.py" -- "$O" ;;
    3) "$B" -b --python "$D/stage3.py" -- "$O" ;;
    4) python3 "$D/kit_textures.py" "$O" "$SKIN" 2048 ;;
    5) "$B" -b --python "$D/stage5.py" -- "$O" ;;
    6) "$B" -b --python "$D/stage6.py" -- "$O" ;;
    7)
      # Quantized positions, normals, UVs and weights (KHR_mesh_quantization): three.js reads
      # them as they are, with no decoder.
      for l in high medium low; do
        npx -y @gltf-transform/cli@4 quantize "$O/glb/rider-$l-raw.glb" "$ROOT/public/rider/rider-$l.glb" \
          --quantize-position 14 --quantize-normal 10 --quantize-texcoord 12 --quantize-weight 8
      done ;;
  esac
done
echo "Carpeta de trabajo: $O"
