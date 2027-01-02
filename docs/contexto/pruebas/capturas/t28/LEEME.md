# T28 · Primera prueba de la figura (sin integrar)

Dos renders de una persona hecha con **MPFB 2.0.18** en **Blender 4.2.9 LTS**, sin ventana y en la nube, con Cycles en la CPU (64 muestras). Salen de `pruebas/scripts/t28-generar-prueba.py`.

- `t28-prueba-cara.jpg`: cara y torso de cerca.
- `t28-prueba-cuerpo.jpg`: cuerpo entero, de pie y sin ropa (todavía no hay ropa de ciclista, casco ni bici).

**Lo que es:**

- Un hombre atlético de unos 25 años, de unos 19.000 vértices, con piel, ojos, cejas, pestañas, dientes y pelo corto.
- No es un retrato de nadie, ni está hecho con fotos del usuario.

**Procedencia y licencia:**

- Malla base, targets y pesos: dentro de MPFB. Son CC0: lo dice cada archivo («This asset was explicitly released as CC0») y la [página de licencia](https://static.makehumancommunity.org/about/license.html).
- Piel (`young_caucasian_male`), ojos, cejas (`eyebrow001`), pestañas (`eyelashes01`), dientes y pelo (`short02`): paquetes «MakeHuman system assets» y «Skins 02», los dos CC0.
- El código de MPFB es GPL-3.0. Solo corre al generar el modelo: no va en la app ni en el repo.

**Lo que se ve y falta:**

- Se lee como una persona, pero parece un personaje de videojuego, no una foto.
- Hay una costura de color de la piel en el cuello.
- En la app, en tiempo real, se verá algo más plano que en este render.
- Falta el maillot y el culotte, el casco, las gafas, los guantes, las zapatillas, la postura sobre la bici y el pedaleo.
