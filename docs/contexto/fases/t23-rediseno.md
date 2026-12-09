# T23 — Rediseño: profesional, bonita y simple

Issue #186. Pedido por el usuario el 2026-12-09, antes que nada más (T22 y lo demás, en pausa).

## Qué se pide

Interfaz **profesional, bonita y simple**, con **colores minimalistas**. Condiciones:

- el player se sigue leyendo a 1 m;
- los colores de zona siguen siendo funcionales, integrados con la paleta;
- tema claro y oscuro; escritorio; sin dependencias pesadas; nada de Zwift.

## Paso 1 · Propuesta (esta rama, sin fusionar)

Sistema de diseño en variables CSS (`src/ui/styles/tokens.css`), aplicado de forma provisional a los componentes básicos (`app.css`: cabecera, pestañas, tarjetas, botones, campos, avisos, estadísticas y chips):

- **Neutros** sobrios: fondo, superficie, superficie 2, borde, texto y texto secundario, en claro y oscuro.
- **Un solo acento**, con dos propuestas para elegir (atributo `data-palette` en `<html>`):
  - **A · «slate»**: azul pizarra (#3461C9 en claro, #7EA2F2 en oscuro);
  - **B · «teal»**: verde azulado (#127A70 en claro, #4CC2B2 en oscuro).
- **Zonas Z1–Z6** algo menos saturadas, siempre distinguibles.
- **Tipografía**: Barlow para textos y títulos (ya estaba, sin dependencias nuevas), con Barlow Condensed solo para los números grandes; escala de 12 a 28 px.
- **Espaciado** en rejilla de 4 px, **radios** de 6, 8 y 12 px y **sombras** suaves.

Capturas (1280×900) en `docs/contexto/pruebas/capturas/`, con el script `pruebas/scripts/t23-capturas-propuesta.mjs`:

- `t23-slate-light-{inicio,sesiones,rutas,player,ajustes}.png` y `t23-teal-light-…` (las mismas);
- `t23-slate-dark-{inicio,player}.png` y `t23-teal-dark-{inicio,player}.png`.

## Después del visto bueno

Se aplica a toda la app por partes, un PR por grupo de pantallas (inicio y navegación; sesiones y editor; player; rutas y vista de carrera; historial y resumen; sensores y ajustes), con el manual y sus capturas al día. La paleta elegida queda como la única; el atributo `data-palette` se quita.
