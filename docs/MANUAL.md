# Manual de uso

Cómo se usa Rodillo Virtual, de principio a fin. Está escrito para alguien que abre la app por primera vez.

Las capturas están hechas con **sensores simulados** y el atleta de ejemplo (`config/athlete.example.json`): los números no son de nadie. Se rehacen con el script [`docs/contexto/pruebas/scripts/t11-capturas-manual.mjs`](contexto/pruebas/scripts/t11-capturas-manual.mjs), salvo las del paisaje real (16 a 18, y las del nivel 3, 30 a 32) y las de crear una ruta en el mapa (19 a 22), que necesitan conexión y salen de [`fase10-paisaje.mjs`](contexto/pruebas/scripts/fase10-paisaje.mjs), [`fase12-capturas-manual.mjs`](contexto/pruebas/scripts/fase12-capturas-manual.mjs), [`t14-mapa.mjs`](contexto/pruebas/scripts/t14-mapa.mjs) y [`t14-mapa-3d.mjs`](contexto/pruebas/scripts/t14-mapa-3d.mjs) con puntos inventados.

**Índice**

1. [Primeros pasos](#1-primeros-pasos) (con el [Inicio](#inicio) y [Rodar](#rodar))
2. [Sensores](#2-sensores)
3. [Rodillo y potencia](#3-rodillo-y-potencia)
4. [Biblioteca y editor de sesiones](#4-biblioteca-y-editor-de-sesiones)
5. [El player](#5-el-player)
6. [Rutas y vista 3D](#6-rutas-y-vista-3d) (con [crear una ruta en el mapa](#crear-una-ruta-en-el-mapa) y el [paisaje real](#paisaje-real))
7. [Al terminar: el resumen](#7-al-terminar-el-resumen)
8. [Historial y forma](#8-historial-y-forma)
9. [Plan del entrenador](#9-plan-del-entrenador)
10. [Datos y copia de seguridad](#10-datos-y-copia-de-seguridad)
11. [Cálculos explicados](#11-cálculos-explicados)
12. [Problemas frecuentes](#12-problemas-frecuentes)

Una regla que se repite en todo el manual: **la app nunca se inventa datos**. Si un sensor no está conectado, lo que depende de él no se muestra. Lo que es una estimación (la potencia en un rodillo «tonto», las kcal) lleva siempre la marca **est.** o «estimada», y lo que viene de sensores simulados, la marca **SIMULADO**.

---

## 1. Primeros pasos

### Abrir la app

Abre https://oierbidasoa21-stack.github.io/rodillo-virtual/ en **Chrome, en el ordenador**. Es la única forma probada: los sensores Bluetooth solo funcionan en Chrome (o Edge) de escritorio.

Arriba hay una **barra fija** con todo lo que se puede hacer:

- en el centro, las secciones: **Inicio**, **Rodar**, **Sesiones**, **Rutas** e **Historial**;
- a la derecha, tres iconos pequeños para los sensores (pulso, velocidad y rodillo) que se **encienden** cuando el sensor está conectado y mandando datos (con un punto naranja si son simulados). Pulsarlos lleva a Sensores;
- y dos botones con su icono y su nombre: **Sensores** (el símbolo de Bluetooth) y **Ajustes** (el engranaje).

La app se ve en **oscuro** la primera vez; en **Ajustes → Tema** se cambia a claro o a «sistema» (el que tenga Windows). Tus zonas de pulso, con sus colores, están en **Ajustes → Zonas de pulso**.

### La primera vez

En una instalación nueva, Inicio empieza con un asistente corto de tres pasos:

1. **Tus datos**: tu peso y el de la bici. Las zonas de pulso empiezan con las de ejemplo; las pones a tu medida en **Ajustes → Zonas de pulso**.
2. **Sensores**: **Conectar mis sensores** te lleva a Sensores (al volver a Inicio sigues en el mismo paso), o **Usar sensores simulados** para probar la app sin nada.
3. **Primera ruta**: **Ver la demo 3D** o **Importar una ruta** tuya en GPX.

Puedes **Saltar** en cualquier momento. Al terminarlo o saltarlo no vuelve a salir. Si ya usabas la app antes, no sale.

![Asistente de la primera vez](manual/38-primera-vez.png)

### Inicio

La app se abre en **Inicio**, como el menú principal de un juego: una escena del propio mundo 3D de la app con **Empezar a rodar** (lleva a [Rodar](#rodar)) y **Sesión libre**, y debajo cuatro tarjetas que te llevan a cada parte:

- **Sesión libre**: ruedas por la primera ruta de ejemplo, sin bloques ni objetivos (necesita el sensor de velocidad o el rodillo inteligente; si falta, te lleva a Sensores y te dice qué conectar).
- **Workout**: la próxima sesión del plan del entrenador ([apartado 9](#9-plan-del-entrenador)), con **Empezar**; sin plan, te lleva a la biblioteca de Sesiones.
- **Ruta**: la última ruta que importaste (o la de ejemplo), con su distancia. Lleva a Rutas.
- **Mi semana**: las sesiones, el tiempo y la carga de esta semana. Lleva al Historial, donde están la forma y la fatiga ([apartado 8](#forma)). Como en el historial, las sesiones con sensores simulados no cuentan.

![Inicio](manual/15-inicio.png)

### Rodar

**Rodar** reúne las tres formas de empezar: una **sesión libre**, **con un workout** (te lleva a Sesiones para elegirlo) o **en una ruta** (te lleva a Rutas).

![Rodar](manual/37-rodar.png)

![Sesiones](manual/01-sesiones.png)

### Instalar como app

La app se puede instalar y después funciona **sin conexión**.

Al abrirla solo se carga lo de **Inicio**; el resto de secciones se trae por detrás en cuanto la app está quieta, y el 3D (la parte más pesada) empieza a bajarse al entrar en **Rodar**, para que esté listo al empezar. Si una sección aún no ha llegado, verás **«Cargando…»** un momento en vez de una pantalla en blanco.

**Si algo falla**, la app lo dice en vez de quedarse en blanco, y solo en la parte que ha fallado:

- **Una sección** que da error muestra qué ha pasado, con **Reintentar** y **Recargar la app**. Tus datos guardados no se tocan.
- Si una parte de la app **no se ha podido descargar** (sin conexión antes de que quedara guardada, o justo después de una versión nueva), solo sirve **Recargar la app**, y el mensaje lo dice.
- Si falla el **player** o la **vista de una ruta** durante una sesión, lo grabado hasta unos segundos antes está guardado: al recargar, la app te ofrece seguir. **Cerrar** vuelve a las secciones.
- Si falla el **3D**, la salida no se para: **Seguir en 2D** cambia a la vista plana.
- Si la tarjeta gráfica **pierde la vista 3D** (se reinicia su controlador, el portátil cambia de gráfica), sale «La tarjeta gráfica ha reiniciado la vista 3D. Recuperándola…» y el 3D vuelve solo en unos segundos. Si pasa tres veces en cinco minutos, deja de intentarlo y ofrece **Seguir en 2D**.
- Si el navegador **no deja guardar datos** (ventana privada, o el sitio tiene bloqueado el almacenamiento), lo dice al abrir, con qué revisar en Chrome y **Reintentar**.

1. Con la app abierta y conexión a internet, pulsa el icono de instalar en la barra de direcciones de Chrome (o menú ⋮ → **Transmitir, guardar y compartir → Instalar página como aplicación**).
2. Se abre en su propia ventana y aparece en el menú Inicio de Windows.
3. Cuando hay una versión nueva sale el aviso **«Nueva versión disponible»** con el botón **Actualizar**. La app nunca se recarga sola, y el aviso no sale mientras haces una sesión o editas una.

### Usarla con Docker (opcional)

Lo normal es la web publicada. Si prefieres tenerla en tu ordenador sin depender de GitHub, con [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado:

1. Descarga el repositorio y, en su carpeta, ejecuta `docker compose up -d`.
2. Abre **http://localhost:8080** en Chrome. Solo se abre desde ese ordenador. El Bluetooth funciona, porque Chrome trata `localhost` como seguro.
3. Para pararla: `docker compose down`. Para actualizarla: `git pull` y `docker compose up -d --build`.

En un **servidor propio con dominio**, `docker compose --profile prod up -d` la sirve con HTTPS (certificado de Let's Encrypt), que hace falta para el Bluetooth y para instalarla fuera de `localhost`. Los pasos están en [`docs/despliegue/`](despliegue/README.md).

Cada dirección (la web publicada, `localhost:8080` o tu dominio) guarda **sus propios datos**: para pasarlos, usa la copia de seguridad ([apartado 10](#10-datos-y-copia-de-seguridad)).

### Tus datos

**Ajustes** (el engranaje de la barra) reúne tus datos y zonas, el rodillo, el aspecto de la app y tus copias, por apartados. En **Ajustes → Tus datos** pon tu **peso**, el **peso de la bici** y la **circunferencia de rueda** (2155 mm para 700×32, 2105 mm para 700×25). El peso sirve para las kcal y la velocidad virtual en las rutas; la rueda, para pasar vueltas de rueda a velocidad.

En el mismo sitio eliges si quieres **avisos por voz**, **pitidos**, el **tema** (claro, oscuro o como el sistema), si se **descarga el archivo al guardar** ([apartado 7](#llevarte-el-archivo)) y la **calidad del 3D** ([apartado 6](#vista-3d)).

![Ajustes: tus datos](manual/02-ajustes-datos.png)

### Zonas de pulso Z1…Z6

La app entrena **por zonas de pulso**, contadas en **10 segundos** (como cuando te tomas el pulso con el dedo). Las ppm salen de multiplicar por 6.

| Zona | Qué es                        | Sensación                            |
| ---- | ----------------------------- | ------------------------------------ |
| Z1   | Muy suave                     | Puedes hablar sin problema           |
| Z2   | Aeróbico, cómodo              | Hablas con frases largas             |
| Z3   | Moderado (tempo)              | Frases cortas                        |
| Z4   | **Umbral**                    | Pocas palabras, duro pero sostenible |
| Z5   | Por encima del umbral         | Hablar cuesta mucho                  |
| Z6   | Máximo (sin límite de arriba) | Sin hablar, esfuerzos cortos         |

En **Ajustes → Zonas de pulso** escribe, para cada zona, desde y hasta qué valor en 10″ llega. Al cambiar el final de una zona se mueve el inicio de la siguiente, para que no queden huecos. **Valores de ejemplo** vuelve a los del archivo de ejemplo.

![Ajustes: zonas de pulso](manual/03-ajustes-zonas.png)

#### Revisar las zonas: test y sugerencias

La app puede **proponerte** zonas nuevas, pero **nunca las cambia sola**: si tiene algo que decir, sale una tarjeta **Sugerencia de zonas** encima de la tabla, con el porqué, y tú eliges **Aplicar** o **Descartar**. Lo que apliques o descartes no vuelve a salir. Solo cuenta el pulso medido con una banda real (nunca el de los bloques ni el simulado).

![Tarjeta «Sugerencia de zonas» con las zonas de ahora y las propuestas tras un test](manual/27-sugerencia-zonas.png)

De dónde sale, en este orden:

1. **El «Test de umbral 30′»** de la biblioteca (Sesiones): 15′ de calentamiento, 30′ a lo más fuerte que puedas mantener de forma constante y 10′ suaves. Tu umbral es el **pulso medio de los últimos 20′** del bloque de 30′. Si saltas un bloque o añades minutos, se toman los 20′ más duros de la sesión. Un test cuenta durante 90 días.
2. **Tu historial** (si no hay test reciente): si en alguna sesión de los últimos 60 días mantuviste 20′ un pulso claramente por encima de donde empieza tu Z4, la app sugiere subir el umbral. Nunca sugiere bajarlo por el historial, porque una salida suave no dice nada de tu umbral.
3. **Tus sensaciones**: si en 3 de tus 5 últimas sesiones suaves (sobre todo Z1–Z2) marcaste un esfuerzo de 7 o más (ver [«¿Cómo de duro ha sido?»](#cómo-de-duro-ha-sido)), te sugiere hacer el test. Aquí no propone números.

**Cómo se calculan las zonas propuestas:** se mueven **tus** zonas al umbral nuevo, multiplicando cada límite por _umbral nuevo / inicio de tu Z4 actual_ y redondeando a pulsaciones enteras en 10″. Así conservan la forma que tenían (por ejemplo, las que te dio tu entrenador) y solo cambia dónde está el umbral. Ejemplo con las zonas de ejemplo: un test de 165 ppm (27,5 en 10″) mueve Z4 de 26–27 a 27–29.

**Archivo del atleta:** si tienes tus datos en un archivo `athlete.json` (peso, bici, rueda y zonas), **Importar athlete.json** los carga de una vez, y **Exportar** los guarda. Si vienes de una versión anterior, la app acepta también los nombres viejos de zona (L1, L2, L3, UA, UA+, VO2).

---

## 2. Sensores

La app lee por Bluetooth:

- una **banda de pulso** (servicio estándar Heart Rate);
- un **sensor de velocidad** en la rueda trasera, con o sin cadencia (servicio estándar CSC);
- un **rodillo inteligente** con Bluetooth FTMS (servicio estándar Fitness Machine), ver más abajo.

### Emparejar

1. **Sensores** (el botón de la barra con el símbolo de Bluetooth) → **Conectar** en el sensor que quieras.
2. Chrome abre una lista: elige tu sensor. **No lo emparejes antes** en la configuración Bluetooth de Windows.
3. Cuando conecta, la tarjeta pasa a **Conectado**: su borde y su icono se ponen en verde y enseña lo que marca.

Las tres tarjetas (pulso, velocidad y rodillo) están en fila, cada una con su icono, el mismo que se enciende en la barra de arriba cuando llegan datos.

Chrome pide elegir el sensor **una vez cada vez que abres la app**. Para evitarlo hay una opción experimental de Chrome:

1. Escribe `chrome://flags/#enable-web-bluetooth-new-permissions-backend` en la barra de direcciones.
2. Pon la opción en **Enabled** y pulsa **Relaunch** para reiniciar Chrome.
3. Conecta tus sensores una vez, como siempre.

Desde entonces la app **recuerda** los sensores y, al abrirla, los conecta sola si están encendidos y cerca (espera hasta 30 segundos a que aparezcan). Si no los encuentra, lo dice y pulsas **Conectar** como antes. Si desconectas un sensor a mano, la app lo olvida. Al ser experimental, puede cambiar con las versiones de Chrome.

### Si se cae un sensor

Si un sensor deja de mandar datos durante una sesión, la app avisa en pantalla y **reintenta conectarlo sola**. Mientras está caído, lo que depende de él desaparece (no se congela el último valor ni se rellena con nada). La grabación sigue con lo demás.

Sin sensor de velocidad no hay rutas ni potencia; sin banda, el tiempo en zona sale de los bloques planificados y no de tu pulso real. Si tu sensor solo mide la rueda, no se muestra cadencia.

### Rodillo inteligente (FTMS)

Si tienes un rodillo inteligente con Bluetooth FTMS (por ejemplo, el Van Rysel D500), conéctalo en **Sensores → Rodillo inteligente (FTMS) → Conectar**. La tarjeta enseña lo que mide: potencia, cadencia y velocidad.

![Tarjeta del rodillo inteligente conectado (simulado)](manual/35-rodillo-tarjeta.png)

- Con el rodillo conectado, la **potencia es la medida**, no la estimada: en el player, en la vista de carrera y en la grabación sale sin «est.». No hace falta elegir curva de rodillo ni conectar el sensor de velocidad, y las rutas ya se pueden rodar en modo potencia.
- La cadencia y la velocidad también salen del rodillo; si no las manda, se usan las del sensor de velocidad.
- **La app pone la resistencia** mientras ruedas (en pausa y al terminar, la suelta):
  - en una **sesión por potencia** (con FTP), el rodillo lleva la potencia de cada bloque (modo ERG): da igual la cadencia o la marcha;
  - en una **ruta** o una sesión por pulso, con **cambios virtuales** (por defecto), la resistencia sale de la marcha que llevas, tu cadencia y la pendiente, como en una bici de verdad;
  - con los cambios virtuales **apagados**, el rodillo recibe la pendiente de la ruta y cambias con la bici (para un rodillo con cassette).

#### Cambios virtuales

Pensados para un rodillo de **un solo piñón** (como el Van Rysel D500): la app lleva las marchas de un compacto 50/34 con cassette 11–34. Debajo de los números ves la marcha y dos botones grandes:

![Vista de carrera con el rodillo simulado y el control de marchas](manual/36-rodillo-marchas.png)

- **↑** o **+** (o el botón **+**): marcha más dura. **↓** o **−** (o el botón **−**): más suave.
- Cada sesión empieza en una marcha media. El cambio se nota en uno o dos segundos, sin golpes, y por debajo de 30 rpm (al arrancar) la resistencia se queda en lo mínimo.
- En un bloque por potencia no salen: ahí manda el bloque.
- Se apagan en **Ajustes → Cambios virtuales**.
- Se ha probado con un rodillo simulado; con un rodillo de verdad está pendiente de probar (el usuario lo tendrá en Navidad).

### Sensores simulados (sin hardware)

Para probar la app sin nada conectado: **Ajustes → Desarrollo → Sensores simulados**. En Sensores aparecen un pulsómetro, un sensor de velocidad y un rodillo inteligente de mentira, con un panel para moverlos (el rodillo simulado usa la cadencia del panel):

- **Pulso: seguir la zona del bloque**: durante una sesión, el pulso simulado va hacia el centro de la zona de cada bloque;
- deslizadores de pulso, velocidad y cadencia;
- botones para **simular la caída** de cada sensor (unos 5 segundos).

Todo lo simulado va marcado como **SIMULADO**, también en el historial, y no cuenta para la forma.

![Sensores simulados conectados](manual/05-sensores.png)

---

## 3. Rodillo y potencia

Un rodillo «tonto» no mide vatios. La app los **estima** con la velocidad de la rueda y la **curva velocidad → potencia** de tu modelo de rodillo. Por eso toda cifra de potencia lleva **est.** o «estimada».

### Elegir el rodillo

**Ajustes → Rodillo y potencia → Rodillo**:

- una de las curvas de la lista (rodillos de fluido con curva publicada, cada una con su fuente);
- **Personalizada**: escribe tu curva como `P = a·v + b·v³` (v en km/h);
- **Ninguno**: la app no muestra potencia.

Los rodillos magnéticos no están en la lista porque su curva cambia con el nivel de resistencia.

![Ajustes: rodillo y potencia](manual/04-ajustes-rodillo.png)

### FTP y ramp test

El **FTP** es la potencia que puedes aguantar más o menos una hora. Hace falta para las sesiones por potencia (vatios objetivo), el IF, el TSS y las zonas de potencia.

- **Escríbelo** en Ajustes → FTP si lo conoces, o
- haz el **ramp test** (Sesiones → Pruebas → **Hacer ramp test**): 5′ suaves y después +20 W cada minuto desde 100 W. La voz dice «Sube a … vatios» en cada escalón. Pulsa **No puedo más** cuando no puedas mantenerlo (un solo toque). Tu FTP estimado es el **75 % de tu mejor minuto**. Pulsa **Guardar como mi FTP**. Si lo hiciste con sensores simulados, la app avisa de que el FTP no es real.

Cambiar el FTP no recalcula las sesiones antiguas: cada una guarda el IF y el TSS con el FTP de ese día.

### Zonas de potencia

Son siete (Z1…Z7, según Coggan) y **no son las mismas que las de pulso**. Salen del FTP y solo aparecen en el resumen y el historial de sesiones con potencia.

---

## 4. Biblioteca y editor de sesiones

La sección **Sesiones** tiene arriba **Nueva sesión** e **Importar .zwo**, y debajo, de arriba abajo: el plan del entrenador (ver [apartado 9](#9-plan-del-entrenador)), **Mis sesiones**, **Pruebas** (ramp test) y la **Biblioteca**. Las sesiones salen como tarjetas, en dos columnas, con su duración, su perfil por zonas y los botones **Empezar**, **Editar** (o **Duplicar y editar**) y **Exportar .zwo**.

La biblioteca trae 11 sesiones: 8 por pulso (Fondo Z2, Tempo 3×12′ Z3, Umbral 3×10′, Umbral 2×20′, Over-unders, VO2máx 5×3′, 30/30 y Pirámide), 2 por potencia (Sweet spot 3×12′ y Umbral 2×20′ potencia) y el **Test de umbral 30′**, que sirve para revisar tus zonas (ver [«Revisar las zonas»](#revisar-las-zonas-test-y-sugerencias)). Su bloque de 30′ va marcado en Z4, pero la idea es ir a lo más fuerte que aguantes de forma constante, aunque el pulso suba por encima. Cada tarjeta enseña el perfil con los colores de las zonas y tres botones:

- **Empezar**: abre el player;
- **Duplicar y editar**: hace una copia en «Mis sesiones» para cambiarla;
- **Exportar .zwo**: la guarda en el formato que usan muchas apps de rodillo.

### El editor

**Nueva sesión** (o **Duplicar y editar**) abre el editor. Cada fila es un **bloque**:

- duración en minutos y segundos;
- **objetivo por pulso** (una zona Z1…Z6) **o por potencia** (% del FTP);
- tipo: calentamiento, bloque, recuperación o vuelta a la calma;
- una nota opcional, que se ve en el player.

Con las flechas cambias el orden y con ✕ quitas el bloque. **Añadir repetición** crea un grupo de bloques que se repite las veces que digas (por ejemplo, 5 × [3′ Z5 + 3′ Z1]). Arriba se ve el perfil y la duración total mientras editas. **Guardar sesión** la deja en «Mis sesiones».

**Pulso máximo** (opcional): un tope que no quieres pasar. Puede ser **«No pasar de Zn»** (el final de esa zona) o un número **en ppm**. Se pone para toda la sesión, arriba, y cada bloque puede tener el suyo, que manda sobre el de la sesión (por ejemplo, máximo 165 ppm en la sesión, pero «No pasar de Z1» en las recuperaciones). Qué pasa en el player está en el [apartado 5](#avisos-de-voz-y-pitidos).

![Editor de sesiones](manual/06-editor.png)

### Importar y exportar `.zwo`

- **Importar .zwo** añade una sesión de otra app a «Mis sesiones». Las rampas se convierten en escalones de 1 minuto.
- Los bloques por pulso no existen en `.zwo`: al exportar se guardan como rodaje libre con la zona en un mensaje. Otras apps no los siguen, pero esta app los recupera al importarlos.

---

## 5. El player

Al pulsar **Empezar** se abre el player. Está pensado para leerse **a un metro**: números grandes y el color de la zona de fondo.

![Player en una sesión por pulso](manual/07-player.png)

De arriba abajo:

- **nombre de la sesión**, bloque actual y tiempo que queda de sesión;
- el **perfil** de la sesión, con una línea en el punto donde vas;
- la **tarjeta del bloque**, con el color de su zona (al empezar un bloque nuevo entra con una animación corta, para que el cambio se vea desde la bici): tipo de bloque, zona, rango en /10″ y en ppm, y la sensación que debería dar. En bloques por potencia, los vatios objetivo con una banda de ±5 % (o el % si no hay FTP);
- el **reloj** del bloque, que se pone en aviso en los últimos 10 segundos y, en los **últimos 5**, se convierte en un solo dígito grande (5, 4, 3, 2, 1) que late cada segundo;
- las **métricas en directo**: pulso en ppm y /10″ con **En zona / Por encima / Por debajo**, potencia estimada, velocidad y cadencia (solo lo que tenga sensor);
- **Siguiente**: el próximo bloque y su duración.

### Botones

| Botón                 | Qué hace                                                                         |
| --------------------- | -------------------------------------------------------------------------------- |
| **Empezar / Pausa**   | Arranca o para el reloj                                                          |
| **Contar pulso**      | Contador guiado de 10″ (solo en bloques por pulso)                               |
| **+1′**               | Alarga el bloque actual un minuto                                                |
| **Saltar**            | Pasa al siguiente bloque                                                         |
| **Terminar**          | Acaba la sesión; hay que pulsarlo dos veces para no hacerlo sin querer           |
| **Pantalla completa** | Toda la pantalla para la sesión. También con la tecla **F**; se sale con F o Esc |

Mientras corre una sesión, la pantalla del ordenador no se apaga sola.

### Atajos de teclado

En el player y al rodar una ruta, sin quitar las manos del manillar más de lo justo:

| Tecla       | Qué hace                                          |
| ----------- | ------------------------------------------------- |
| **Espacio** | Empezar, pausar o reanudar                        |
| **↑ / +**   | Marcha más dura (cambios virtuales)               |
| **↓ / −**   | Marcha más suave                                  |
| **C**       | Contar el pulso (en el player, bloques por pulso) |
| **V**       | Cambiar entre la vista 2D y la 3D (en una ruta)   |
| **F**       | Pantalla completa                                 |
| **?**       | La lista de atajos (también el botón **?**)       |
| **Esc**     | Cerrar la lista o el contador                     |

**Terminar** no tiene tecla a propósito, para que no se acabe una sesión sin querer. Las teclas no hacen nada mientras escribes en un campo.

![Atajos de teclado](manual/39-atajos.png)

### Contador de pulso de 10″

Para quien entrena sin banda. **Contar pulso → Empezar**: cuenta atrás 3-2-1, un pitido para empezar a contar, 10 segundos, doble pitido para parar, y después un teclado para meter el número. El resumen enseña cada conteo y si estaba en zona. Los pitidos del contador suenan siempre, aunque estén apagados en Ajustes, porque el conteo depende de ellos.

![Contador de pulso de 10 segundos](manual/08-contador.png)

### Avisos de voz y pitidos

Con **Avisos por voz** y **Pitidos** activados en Ajustes:

- **al empezar la sesión** (y al saltar de bloque), la voz dice el tipo de bloque, la zona y la duración (por ejemplo, «Calentamiento, zona uno, 10 minutos»);
- **10 segundos antes** de acabar un bloque avisa del siguiente («En diez segundos: recuperación, zona uno»), con pitidos de cuenta atrás y otro al cambiar;
- en bloques de 4 minutos o más dice **«Mitad del bloque»**, y en los de 5 minutos o más, **«Último minuto»**;
- **pulso máximo** (si la sesión o el bloque tiene uno y hay banda conectada): **en cuanto el pulso lo pasa**, tres pitidos y la voz «Pulso por encima del máximo: baja ya», y se repite **cada 10 segundos** mientras siga por encima, sin las esperas de los avisos de zona. En la tarjeta del bloque se ve el máximo («máx. 165 ppm» o «máx. Z4 (≤ 164 ppm)»), que se pone en rojo mientras lo pasas. Mientras suena este aviso, los de zona se callan para no pisarse;
- **pulso fuera de zona** (con banda conectada): después del primer minuto del bloque, si el pulso lleva 25 segundos seguidos fuera de la zona, avisa «Pulso por encima de la zona, afloja un poco» o «Pulso por debajo de la zona, aprieta un poco». No repite antes de 90 segundos. Cuando vuelves y aguantas 10 segundos dentro, dice «Pulso en zona, así». En recuperaciones y vuelta a la calma no avisa por ir por debajo, solo por ir alto;
- **en rutas**, avisa de las subidas: 300 m antes («Subida en 300 metros: 1,2 kilómetros al 6 por ciento»), a 500 m de la cima en las subidas largas, y en la cima;
- **al terminar**, un resumen hablado: minutos, carga y pulso medio.

### Sesión sin terminar

La sesión en curso se guarda cada 10 segundos, al pausar y al cambiar de pestaña. Si se cierra la app a medias, al volver aparece **«Sesión sin terminar»** con tres opciones: **Retomar** (sigue en pausa donde estaba), **Guardar** (la guarda con lo hecho) y **Descartar**.

---

## 6. Rutas y vista 3D

En **Rutas** hay, arriba, **Crear en el mapa** e **Importar ruta**; debajo, la **Demo 3D**, tus rutas y tres rutas de ejemplo **inventadas** (un llano de 20 km, un puerto de 8 km al 6 % y un rompepiernas). Cada ruta sale como una tarjeta, en dos columnas, con su distancia, su desnivel y su pendiente máxima, el perfil y **Rodar** o **Con una sesión…**.

![Rutas](manual/10-rutas.png)

### Importar una ruta (GPX, KML o TCX)

**Importar ruta** carga una ruta de una salida tuya o hecha en gpx.studio, Strava, Komoot, RideWithGPS, Google Earth o My Maps. Sirven tres formatos:

- **GPX**, el más común;
- **KML**, el de Google Earth y My Maps (la primera línea del archivo);
- **TCX**, el de los cursos y salidas de Garmin. Una salida en rodillo no lleva posición, así que no sirve como ruta.

Se guarda **solo en este navegador**. La app la remuestrea cada 10 m y suaviza la altitud, para que el ruido del GPS no dé pendientes falsas.

Si el archivo **no trae altitud** (pasa a menudo con los KML), la app avisa antes de hacer nada: puede sacarla del **relieve**, pidiendo a AWS Terrain Tiles las teselas de relieve de la zona (solo la zona, nada de tus datos), como al descargar el paisaje. Con **Pedir la altitud** se importa y su tarjeta dice «Altitud del relieve: el archivo no la traía»; con **Cancelar** no se importa nada.

### Crear una ruta en el mapa

Si no tienes el GPX, puedes dibujar la ruta: **Rutas → Crear en el mapa** (arriba a la derecha).

1. El mapa se abre en tu última ruta importada (o en la península). Arrástralo para moverte y acércate con la rueda o con **+** y **−**.
2. **Pulsa** para marcar la salida (**S**), los puntos de paso (1, 2…) y la llegada (**L**, el último). Arrastra un punto para moverlo; **Quitar el último** y **Borrar todos** corrigen. Hasta 30 puntos.

   ![Puntos marcados en el mapa](manual/19-mapa-puntos.png)

3. Pulsa **Calcular recorrido**. La primera vez sale un aviso: los **puntos que has marcado** se mandan a **BRouter** (brouter.de), un servicio público y gratuito de rutas en bici, para que busque el camino por carreteras. Solo esos puntos; nada de tus datos ni de tus entrenamientos. Después se bajan las teselas de relieve de la zona para la altitud.

   ![Aviso antes de calcular](manual/20-mapa-aviso.png)

4. Sale el recorrido sobre el mapa, con distancia, desnivel y perfil. Ponle nombre y pulsa **Guardar ruta**: queda en **Mis rutas** como una importada (puedes rodarla, hacer una sesión encima o descargar su paisaje real).

![Recorrido calculado, listo para guardar](manual/21-mapa-ruta.png)

Con su **paisaje real** descargado, una ruta creada en el mapa se ve así en la vista 3D:

![Ruta creada en el mapa, en 3D con el paisaje real](manual/22-mapa-3d.png)

Lo que conviene saber:

- **El recorrido va por carreteras.** BRouter usa su perfil de bici de carretera; si marcas un punto lejos de cualquier carretera (en mitad del monte), el camino pasa por la más cercana, no por el punto exacto. Si un punto no tiene ninguna carretera cerca, BRouter lo dice y no se calcula nada.
- **Una petición por cálculo.** Solo se pregunta a BRouter al pulsar **Calcular** (no en cada clic); si mueves un punto después, vuelve a pulsarlo. BRouter es un servidor público para uso ligero: no abuses.
- **La altitud** sale de las mismas teselas de relieve que el paisaje real (no de BRouter), así que la carretera y el terreno coinciden. Si faltara alguna tesela, esos trozos se completan con la altura de los puntos vecinos, y la app lo dice.
- **Atribución**: mapa con datos © colaboradores de OpenStreetMap y otros, estilo © [EOX::Maps](https://maps.eox.at/); recorrido calculado con [BRouter](https://brouter.de/); altitud de AWS Terrain Tiles.

### Rodar o hacer una sesión sobre la ruta

- **Rodar**: salida libre por la ruta.
- **Con una sesión…**: eliges una sesión de la biblioteca o tuya y la haces sobre la ruta. La ruta da vueltas hasta que acaba la sesión, y el resumen dice cuántas.

Las rutas necesitan el **sensor de velocidad**.

### Modo potencia y modo rueda

Siempre se ve con qué modo estás rodando, arriba a la derecha:

- **Modo potencia** (hay un rodillo elegido en Ajustes): la velocidad es **virtual**. Sale de tu potencia estimada, tu peso más el de la bici y la pendiente. En las subidas vas más despacio y en las bajadas ruedas aunque no pedalees.
- **Modo velocidad de rueda · sin potencia** (sin rodillo): avanzas a la velocidad real de tu rueda y la pendiente solo se muestra.

### Vista 3D

Al rodar, la ruta se ve en 3D si el navegador tiene WebGL (Chrome lo tiene):

- la carretera sale de la altimetría y sigue las curvas de forma suave;
- hay paisaje (bosque, montañas, cielo con nubes; los árboles, con detalle y sombra cerca del ciclista y como siluetas ligeras más lejos, para que el 3D vaya fluido), público que anima, quitamiedos y **un ciclista con aspecto de persona** seguido por la cámara, sobre una bici de carretera detallada (cuadro, manillar con manetas y cinta, plato con dientes, cables, bidón, transmisión y ruedas de 700×32);
- el ciclista es un hombre de 1,78 m (no es un retrato tuyo) con maillot y culote propios, sin marcas, casco de carretera, gafas, guantes sin dedos, calcetines y zapatillas. Pedalea con tu cadencia, con los pies siempre sobre los pedales y el tobillo acompañando la pedalada (sin sensor de cadencia, las piernas giran a un ritmo natural, solo en el dibujo); las manos van en las manetas, se inclina en las curvas, se yergue en las subidas y de vez en cuando mira a un lado;
- el ciclista se descarga al abrir la vista 3D, en la versión de la calidad elegida (1,2 MB en alta, 0,5 MB en media, 0,2 MB en baja). Mientras llega, se ve uno más sencillo hecho de formas;
- encima va el **HUD**, en recuadros de cristal oscuro sobre la escena, con pendiente, velocidad, potencia, pulso, cadencia, distancia, lo que queda, desnivel y tiempo;
- debajo, el **perfil** con los próximos 500 m resaltados y el **recorrido** (minimapa sin mapa de fondo, funciona sin conexión).

El selector de **hora del día** cambia entre mañana, mediodía y atardecer. **Vista 2D** vuelve a la vista plana. **Pantalla completa** (o **F**) funciona igual que en el player. La parte 3D se descarga la primera vez y después funciona sin conexión.

**Cámara** (Ajustes → Tus datos): **Cerca del ciclista**, la de entrada, con el ciclista grande en la imagen y la carretera por encima del casco, o **Lejos**, más alta y atrás, para ver más carretera.

![El ciclista desde la cámara cercana, al rodar](manual/42-ciclista.jpg)

**Calidad del 3D** (Ajustes → Tus datos): **Alta** (la de siempre), **Media**, **Baja** o **Muy baja**. «Muy baja» es para el portátil que no llega ni en baja: dibuja con menos píxeles que la pantalla (los datos de encima se siguen leyendo nítidos), con el horizonte más cerca, un tercio de los árboles, rocas y público de «Baja», fotos más pequeñas y menos edificios. El ciclista tiene menos detalle y texturas más pequeñas en media y en baja, y el fantasma usa siempre el de baja. En baja no hay sombras (una sombra suave bajo la bici lo sigue apoyando en la carretera), se dibujan algo más de un tercio de los árboles, matorrales y rocas y menos de un tercio del público, y el horizonte queda más cerca. Con paisaje real, las fotos aéreas se guardan a la mitad de tamaño en baja y a la cuarta parte en muy baja: se ven algo más borrosas y ocupan mucha menos memoria de la gráfica. La bici se dibuja con menos detalle en media y en baja. Los matorrales, las rocas y los postes se dibujan hasta 1,5 km de la cámara en alta, 1 km en media y 600 m en baja, y el público hasta 800, 500 o 300 m por delante en la carretera: más lejos no llegan a un píxel. Úsala si el 3D va a tirones en tu portátil; la carretera, el ciclista y los datos son los mismos.

**Límite de fps** (Ajustes → Tus datos): **Automático** (las que dé la pantalla, lo de siempre), **60** o **30** imágenes por segundo. Con 30, un portátil que no llega a 60 va estable en vez de a saltos, y gasta menos batería. La calidad automática mide contra el límite: con 30, no baja nada mientras vaya por encima de 15, y vuelve a subir desde 25.

**Calidad automática** (Ajustes → Tus datos, activada de entrada): la vista 3D mide cuántas imágenes por segundo dibuja. Si se queda por debajo de unas 30 (la mitad de 60, o del límite de fps si has puesto uno) durante unos segundos, primero dibuja menos píxeles (la imagen se ve un poco más suave, los datos de encima no cambian) y, si no basta, baja un nivel de calidad: quita las sombras y dibuja menos lejos, menos público y menos suelo fino y ortofoto alrededor. El paisaje ya cargado no se vuelve a cargar: el detalle del terreno, la foto y los edificios se quedan como en la calidad que hayas elegido. Si va sobrada durante un rato, vuelve a subir, como mucho hasta la calidad que hayas elegido. Si ha tenido que dejar un nivel, tarda más en volver a probarlo y, si lo deja dos veces, ya no vuelve a él en esa salida. La siguiente salida empieza donde terminó la anterior mientras no cierres la app. Apágala si prefieres que se quede siempre en la calidad elegida.

**Mostrar fps** (Ajustes → Tus datos, apagado de entrada): abajo a la izquierda de la vista 3D sale un recuadro pequeño con las **imágenes por segundo**, que se actualiza cada segundo. Cuando la calidad automática ha cambiado algo, debajo dice lo que está dibujando ahora, por ejemplo «Auto: Media · 80 %» (el nivel y la resolución, en tanto por ciento de la de tu pantalla). Sirve para ver cómo va tu portátil; no estorba al HUD ni a los créditos.

**Medir rendimiento** (Ajustes → Tus datos → Rendimiento del 3D): pone en marcha una medición de unos 30 s por el **Puerto de la Sierra Imaginaria** (inventada), siempre la misma para que las medidas se puedan comparar. Si tienes rutas con el **paisaje real** descargado, al lado sale una lista para medir en una de ellas, que es donde más pesa el 3D. Va como la demo, a 200 W simulados, sin sensores y sin guardar nada. Usa la **calidad del 3D** que tengas elegida, con la calidad automática apagada mientras mide, y no deja pasar a 2D. Arriba dice lo que queda; déjala así, sin cambiar de pestaña. Al terminar sale el **informe**, con **Copiar informe** para pegarlo donde te lo pidan:

- la **gráfica** que usa el navegador y si el 3D se dibuja con ella o **por software**;
- las **imágenes por segundo**: la media y el **1 % peor**, que es lo que se nota como tirones;
- los **fotogramas lentos** (de más de 50 y de más de 100 ms) y las **paradas** de más de medio segundo, con la más larga. Si cambias de pestaña o minimizas la ventana mientras mide, esas pausas no cuentan como paradas: el informe dice cuántas veces pasó;
- el tiempo de **CPU** de cada fotograma, separado en **dibujo y escena** y **trabajo del paisaje** (el suelo fino y la ortofoto que se van preparando al avanzar), con cuánto trabajo del paisaje quedaba pendiente al terminar; y las **tareas largas** del navegador (de más de 50 ms), que cuentan también los tirones entre fotogramas. Con dos informes de la misma ruta y la misma versión se ve si algo ha mejorado;
- los **draw calls** (cuántas veces se le pide algo a la gráfica), los **triángulos** y lo que ocupa en la gráfica (geometrías, texturas y programas);
- lo que ocupan las **texturas** en la gráfica, estimado en MB (fotos, ortofoto y sombras): con paisaje real es lo que puede llenar una gráfica integrada;
- con paisaje real, **cuánto dibuja**: edificios, árboles y bloques de ortofoto y de suelo fino;
- la memoria de JavaScript, el tamaño del lienzo y la calidad usada.

No lleva datos tuyos: ni peso, ni zonas, ni sesiones. De una ruta tuya solo dice «ruta propia con paisaje real», sin su nombre ni dónde está. Del navegador solo dice cuál es, su versión y el sistema.

**El paisaje se prepara sin frenar el dibujo:** la foto de cada bloque de ortofoto se compone aparte, en un segundo plano del navegador, y el trabajo del suelo fino se aplaza un poco tras un fotograma pesado, nunca más de cuatro fotogramas ni un cuarto de segundo. Así el paisaje sigue llegando aunque el ordenador vaya justo.

Si el 3D va **por software** (Chrome sin la aceleración por hardware), el informe lo dice primero en rojo, con los pasos para activarla: la opción de Chrome `chrome://settings/system`, la comprobación en `chrome://gpu` y, en un portátil con dos gráficas, la de alto rendimiento en la configuración de gráficos de Windows. Así no puede ir fluido, y sus fps no dicen cómo iría con la gráfica.

![Informe de rendimiento de una medición dibujada por software](manual/40-medir-rendimiento.png)

![Vista 3D al rodar una ruta](manual/11-ruta-3d.png)

### Fantasma

Al repetir una ruta, rueda contigo tu **salida más rápida en ella** (sale de su grabación), y se ve cuántos segundos le sacas o te saca.

- En 3D es el mismo ciclista (en su versión ligera) con su bici, **azul claro y semitransparente**, con un **contorno blanco** que se ensancha con la distancia para que no se pierda contra el paisaje, y una etiqueta encima (por ejemplo, «Tú · 23 nov», el día de esa salida) que se lee igual de cerca que de lejos.
- En el **perfil de la ruta** sale como una raya discontinua, con la diferencia escrita al lado («Fantasma +8 s» si te saca 8 segundos, en rojo; «−8 s» si se los sacas tú, en verde), y una barra une su posición con la tuya: verde si vas por delante, roja si vas por detrás.

### Demo 3D

**Rutas → Demo 3D**: elige una ruta y pulsa **Ver demo 3D** para ver el mundo sin ningún sensor. El ciclista avanza solo a 200 W **simulados**. Va marcada como DEMO y no se graba nada.

Si tienes rutas con el **paisaje real** descargado, salen primero en la lista («Con paisaje real») y la demo elige por defecto la última que descargaste; si no, el puerto de ejemplo.

En la vista 3D, junto al nombre de la ruta, una etiqueta dice qué estás viendo: **Paisaje real** (relieve, fotos y edificios de verdad) o **Mundo inventado** (el de siempre). Si al paisaje le falta algo (edificios oficiales en parte de la ruta, los datos de OpenStreetMap o algunas teselas), lo dice debajo del título. En la demo, **Completar en Rutas** te lleva a la tarjeta de esa ruta con el aviso de descarga abierto; en una salida de verdad solo lo dice, para no cortarla.

### Paisaje real

En las rutas **GPX importadas** puedes ver en 3D el paisaje de verdad: el **relieve real**, la **foto de satélite** de la zona y, en España y Francia, la **ortofoto** junto a la carretera (foto aérea mucho más nítida). La misma descarga trae también los **datos de OpenStreetMap** de alrededor (edificios, bosques, agua y carreteras). La vista 3D los dibuja encima del relieve. Las rutas de ejemplo son inventadas y no tienen paisaje real.

1. En **Rutas → Mis rutas**, la tarjeta de la ruta dice cuánto ocupa (unos pocos MB en una subida corta). Pulsa **Descargar paisaje real**.

   ![Tarjeta de una ruta GPX con el paisaje real por descargar](manual/16-paisaje-ruta.png)

2. Sale un aviso antes de descargar nada. Los datos se piden a **tres servicios externos**: AWS Terrain Tiles (relieve), EOX (foto de satélite Sentinel-2 cloudless) y Overpass API (datos de OpenStreetMap). Si la ruta pasa por España o por Francia se suman la ortofoto y el relieve fino de su instituto geográfico: el PNOA y el MDT de 5 m del Instituto Geográfico Nacional, y la BD ORTHO y el RGE ALTI del IGN francés (Géoplateforme); cerca de la frontera, los dos. También los **edificios oficiales** del territorio (el Catastro o el catastro foral en España, la BD TOPO en Francia). El aviso dice cuántos servicios son y cuánto ocupa. Los de imágenes **sabrán qué zona pides**. A Overpass se le envía el **trazado simplificado** de la ruta (unos 100 puntos, sin alturas ni horas) para pedir solo lo que hay cerca. **Tu archivo GPX no sale nunca del navegador.** Pulsa **Descargar** o **Cancelar**.

   ![Aviso antes de descargar el paisaje real](manual/17-paisaje-aviso.png)

   Si la ruta pasa por España o por Francia, el aviso dice también **qué tendrá cada tramo**, por kilómetros: los datos de España, los de Francia, los dos unidos donde el tramo cruza la frontera, o solo los de siempre fuera de los dos. Un tramo cerca de la raya que no la cruza (por ejemplo, en Bera) sale como de su país. Ojo con el tamaño: en una ruta larga la ortofoto y el relieve fino suman bastante (unos 95 MB en esta ruta inventada de 29 km).

   ![Aviso de una ruta inventada que cruza de España a Francia, con lo que tendrá cada tramo](manual/30-nivel3-aviso.png)

3. Se ve el progreso y se puede **Cancelar**. Primero bajan las imágenes y después se hace **una sola consulta** a OpenStreetMap. Al terminar, la tarjeta dice la fecha y qué hay de OpenStreetMap en la zona (cuántos edificios, bosques, zonas de agua, ríos, carreteras y árboles sueltos).

   ![Tarjeta con el paisaje real descargado y el resumen de OpenStreetMap](manual/23-paisaje-osm.png)

   Con edificios oficiales, la tarjeta dice cuántos hay y de qué servicios. Aquí, en la nube donde se hicieron las capturas, OpenStreetMap no respondía: por eso dice «Sin datos de OpenStreetMap todavía» y ofrece **Completar**.

   ![Tarjeta de una ruta inventada en Hendaya con el paisaje descargado y sus edificios oficiales](manual/31-nivel3-tarjeta.png)

   Si una tesela falla por un momento (el servidor está ocupado o se corta la conexión), la app la vuelve a pedir **dos veces como mucho**, al cabo de 1 y de 3 segundos, y al IGN español le pide como mucho tres a la vez. Si aun así no se pudo bajar, o si el servicio de OpenStreetMap estaba ocupado o no respondió, la tarjeta lo dice. **Completar** baja solo lo que falta; la app no lo repite sola, porque los servicios son públicos y compartidos. Cerca de la frontera se piden las teselas a los dos países, y el IGN francés no tiene foto fuera de Francia: esas no cuentan como falta.

4. Al **Rodar** o en la **Demo 3D** de esa ruta, el mundo usa el paisaje real sin que hagas nada más: la carretera sigue al GPX, el terreno de alrededor es el de verdad (hasta unos 4 km, y el horizonte hasta unos 25 km) y encima va la foto de satélite.

![Vista 3D con el paisaje real](manual/18-paisaje-3d.png)

En España y Francia, cerca de la carretera la foto de satélite se cambia por la **ortofoto**: unos 0,4 m por píxel hasta 250 m de la ruta y unos 1,7 m por píxel hasta 1,5 km. Se carga por trozos a medida que avanzas, primero el que tienes debajo, así que al empezar puede tardar unos segundos en verse nítida. En la frontera, cada lado lleva la foto de su país. Donde falta un trozo de ortofoto se ve la foto de satélite de siempre. La ortofoto es una foto desde arriba: los tejados y las cubiertas (por ejemplo, las chapas azul verdosas de las naves junto al río en Bera) se ven pintados en el suelo donde no hay edificio en 3D encima, y en las cuestas fuertes la foto se estira. Fuera de España y Francia sigue la foto de satélite.

![Vista 3D de una ruta inventada por el paseo de Hendaya: la playa en la ortofoto a un lado y los edificios oficiales con sus fachadas al otro](manual/32-nivel3-3d.png)

Hasta 1 km de la carretera, el **relieve** también es el fino de España o de Francia (unos 3,5 m por píxel, en vez de unos 30 m), y a partir de ahí se funde poco a poco con el de siempre. Cerca de la frontera manda el modelo español, que llega varios km dentro de Francia; más allá, el francés. Cerca del ciclista el suelo se dibuja con ese detalle, en trozos de unos 450 m con celdas de 7 a 14 m según la calidad, que aparecen a medida que avanzas; más lejos, con las celdas de siempre (de 15 a 85 m según el tamaño de la ruta). Edificios, árboles y agua se apoyan en el suelo fino donde lo hay.

5. Los **edificios** salen en 3D sobre el relieve: su planta real, con paredes y tejado plano. En España y Francia, hasta 300 m de la carretera, son los **oficiales** de cada territorio: el Catastro, los catastros forales de Navarra, Gipuzkoa, Bizkaia y Álava, o la BD TOPO del IGN francés; la tarjeta de la ruta dice cuántos son y de dónde. En el resto, y donde un servicio oficial no respondió, son los de OpenStreetMap. Un edificio que está en los dos se dibuja una sola vez, el oficial.

![Vista 3D con los edificios de OpenStreetMap a los lados de la carretera (pueblo inventado para la captura)](manual/24-edificios-3d.png)

- **Aspecto según el uso:** viviendas en blanco y crema con tejado de teja, naves industriales grises con chapa, comercios y oficinas en gris claro, iglesias de piedra, almacenes y casetas lisos… Las fachadas llevan una ventana por cada 3,5 m y por planta, cuadradas con las plantas del edificio cuando las da el catastro. Es solo el aspecto: la planta, la altura y las plantas son datos; el color y las ventanas, no. En calidad baja, colores lisos sin ventanas. Los edificios de **OpenStreetMap** siguen el mismo criterio: si su etiqueta no dice el uso (casi siempre pone solo «edificio»), se deduce de lo que tenga (un colegio, una tienda, una oficina, un taller, un hotel, una iglesia, un polideportivo…). Los paisajes descargados antes de esto no guardaron esas etiquetas: para verlos con color, borra el paisaje y descárgalo otra vez.
- **Altura:** la medida (la BD TOPO francesa y Álava la dan; la de Gipuzkoa es estimada) o la que diga OpenStreetMap (`height`); si no, el número de plantas × 3 m (el Catastro, Navarra y Bizkaia dan las plantas de cada edificio, o de cada parte; la «altura» de Navarra es justo eso, plantas × 3 m); y si no hay ninguna de las dos, una altura típica de su tipo (casa 6 m, nave 8 m, iglesia 14 m…), que es **aproximada**. Una nave industrial o agrícola de una sola planta, sin altura medida, también usa la típica (8 m o 6 m, aproximada): una planta de nave es mucho más alta que 3 m. Los edificios en ruina o derribados de Navarra no salen.
- **Descarga de los edificios oficiales:** se piden por trozos de algo menos de 1 km², dos a la vez. En el centro de una ciudad grande el Catastro es lento (más de un minuto por trozo): la descarga avisa. Si un trozo pasa de 12 MB o tarda más de 90 s, ahí se quedan los de OpenStreetMap, y **Completar** vuelve a pedir los edificios si alguno falló. Los tejados son planos porque OpenStreetMap casi nunca dice su forma.
- **Lo que no se dibuja:** un edificio sin relieve real debajo (no se inventa el suelo) o uno por el que pasa la carretera del GPX (suele ser un desfase del GPS o del mapa). Tampoco los de más de 600 m de la ruta.
- **Calidad del 3D:** como mucho 1500 edificios en baja, 4000 en media y 10 000 en alta, siempre los más cercanos a la carretera.

6. También salen los **bosques**, el **agua** y las **carreteras y caminos de alrededor** que tenga OpenStreetMap:

![Vista 3D con un lago, un camino de tierra y bosques de coníferas y de frondosas de OpenStreetMap (zona inventada para la captura)](manual/25-osm-naturaleza-3d.png)

- **Árboles solo donde hay bosque** en el mapa: coníferas si el bosque es de hoja de aguja, frondosas si es de hoja ancha, y mezclados si no lo dice. El bosque es un dato; la posición de cada árbol dentro de él es aproximada (el mapa no dice dónde está cada uno). Los árboles sueltos que tenga el mapa salen en su sitio. Nunca hay árboles en la carretera, en el agua ni dentro de un edificio, y fuera de los bosques no se pone ninguno, aunque la foto los muestre.
- **Agua:** los lagos salen planos a la altura de su orilla más baja; los ríos anchos siguen la pendiente. Los ríos y arroyos estrechos salen como una franja azul.
- **Carreteras y caminos** de alrededor, con su anchura (la del mapa, o una típica de su tipo); los de tierra, de color tierra. No se dibujan los túneles ni los puentes, porque el mapa no da su altura, ni el tramo que coincide con tu carretera.
- **Calidad del 3D:** como mucho 6000 árboles en baja, 15 000 en media y 30 000 en alta, los más cercanos a la carretera. Lejos de ella los bosques se aclaran.

Lo que conviene saber:

- **No se inventa nada.** Con paisaje real no hay árboles, rocas ni montañas inventados: lo que ves es la foto y, encima, lo que tiene OpenStreetMap (edificios, bosques, agua y carreteras). Donde falta una tesela, ese trozo usa el suelo de siempre (sin relieve) o un color neutro (sin foto).
- **Sin conexión.** Lo descargado se guarda en este navegador y sirve sin conexión.
- **Calidad del 3D** (Ajustes): también decide el detalle del terreno real, el tamaño de la foto, hasta dónde se ve (unos 9 km en baja, 16 en media y 27 en alta), cuántos edificios y árboles se dibujan, si las fachadas llevan ventanas (en media y alta), hasta dónde se ve la ortofoto (la más fina hasta 500, 800 o 1200 m del ciclista; la otra hasta 2, 3 o 4 km) y hasta dónde llega el suelo fino (400, 600 o 900 m, con celdas de unos 14, 9 o 7 m).
- **Borrar paisaje** quita lo descargado de esa ruta, también los datos de OpenStreetMap y los edificios oficiales. Al borrar la ruta también se borra su paisaje. Las teselas que comparte con otra ruta que también tiene paisaje se quedan.
- **Atribución.** Mientras se ve el paisaje real, abajo a la derecha sale de dónde vienen los datos, como piden sus licencias:
  - Relieve: AWS Terrain Tiles (Mapzen), con datos de SRTM, NED, ETOPO1 y otras fuentes públicas.
  - Imagen: Sentinel-2 cloudless 2024 de EOX IT Services GmbH (s2maps.eu), con datos modificados de Copernicus Sentinel (2024). Licencia **CC BY-NC-SA 4.0: solo uso no comercial**. Para uso personal vale; para cualquier uso comercial habría que cambiar de fuente.
  - Ortofoto de España: **PNOA © Instituto Geográfico Nacional de España** (licencia compatible con CC BY 4.0).
  - Ortofoto de Francia: **BD ORTHO © IGN (Géoplateforme)**, Licence Ouverte Etalab 2.0, con la fecha en que se descargó.
  - Relieve fino de España: **MDT05 © Instituto Geográfico Nacional de España**.
  - Relieve fino de Francia: **RGE ALTI © IGN (Géoplateforme)**, Licence Ouverte Etalab 2.0, con la fecha en que se descargó.
  - Edificios oficiales: «Dirección General del Catastro», «Fuente de los datos: SITNA – Gobierno de Navarra», «b5m Gipuzkoa» (CC BY 4.0), «Diputación Foral de Bizkaia» (CC BY), «Diputación Foral de Álava» (CC BY 4.0) y «Bâtiments BD TOPO © IGN (Géoplateforme)», Licence Ouverte Etalab 2.0, con la fecha de descarga. Los datos del Catastro son para uso propio: se quedan en tu navegador y no se comparten.
  - Las dos ortofotos solo salen en la atribución cuando se ha dibujado alguna de sus imágenes; los dos relieves y los edificios, cuando hay datos suyos en la ruta.
  - Edificios, bosques, agua y carreteras: **© colaboradores de OpenStreetMap**, con licencia ODbL ([openstreetmap.org/copyright](https://www.openstreetmap.org/copyright)), consultados con Overpass API. Sale en la tarjeta de la ruta y, en la vista 3D, al final de la atribución, con enlace.

El relieve fino y los edificios oficiales de España y Francia están planificados en la Fase 12 del [`ROADMAP`](ROADMAP.md).

---

### Paisaje de Google (en prueba)

Es una **prueba**: en la vista 3D, en vez del paisaje de la app, el de **Google Earth** (Photorealistic 3D Tiles), a través de tu cuenta de **Cesium ion**. Está apagado de entrada. Sin token, sin conexión o sin cupo, todo queda como siempre.

**Cómo se activa** (Ajustes → Paisaje de Google):

1. Crea una cuenta gratuita en Cesium ion (plan Community, para uso personal).
2. En Cesium ion, añade a tus recursos «Google Photorealistic 3D Tiles» y crea un **token** solo de lectura (`assets:read`) para ese recurso; si puedes, limítalo a la dirección de esta web.
   - Limitarlo a una dirección funciona en la **web publicada** (GitHub Pages), porque el navegador dice a Cesium desde qué web se pide (la cabecera `Referer`).
   - En la **imagen Docker** (`localhost:8080`) no: la app manda `Referrer-Policy: no-referrer` para no contar a nadie qué página tienes abierta, así que un token limitado por dirección fallaría. Ahí usa un token sin esa limitación, o la web publicada.
3. Pega el token en **Token de Cesium ion** y pulsa **Guardar**. Se guarda **solo en este navegador**: no va en la copia de seguridad, ni a Supabase, ni en el informe de rendimiento. **Borrar** lo quita.
4. Marca **Paisaje de Google**.

![Ajustes del paisaje de Google](manual/41-google-ajustes.png)

**Al rodar en 3D** (una salida o la demo), la etiqueta de la vista dice **Paisaje de Google**. Encima solo van **la carretera de tu ruta, el ciclista, el fantasma y los datos**:

- No se mezcla con otros mapas, como piden las condiciones de Google: no salen el relieve, la foto, la ortofoto ni los edificios de la app, ni el minimapa del recorrido. El perfil sí.
- Tampoco sale el público, que desentona con un paisaje fotográfico.
- La cámara va algo más alta: de cerca, a ras de carretera, esta malla hecha con fotos aéreas se ve «derretida».

**La altura de la carretera** sale de tu GPX y de la forma de la Tierra (el geoide), sin leer nada de las teselas de Google. Si la carretera flota o se hunde, ajústala con **Subir** y **Bajar** (medio metro cada vez): se guarda para esa ruta en este navegador.

**Abajo a la derecha** siempre están los créditos: «Google Maps», los datos de las teselas que ves y Cesium ion, y qué parte es de Google (el paisaje) y qué parte es de la app.

**El cupo:** el plan gratuito incluye 1000 aperturas al mes. Cada salida en 3D con el paisaje de Google abre una; volver de 2D a 3D abre otra.

- Ajustes muestra las que lleva **este navegador** este mes. La cifra buena es la del panel de tu cuenta de Cesium ion.
- Al 80 % avisa. Al 95 % deja de abrirlo hasta el mes siguiente y se ve el paisaje de la app: pasarse podría costar dinero.

**Si falla**, sale un aviso que dice qué pasa, sin direcciones ni claves: token rechazado, recurso no añadido a tu cuenta, límite de peticiones, sin conexión o el código que devolvió el servidor. Se ve el paisaje de la app y no se vuelve a intentar en esa salida.

Las teselas **no se guardan ni funcionan sin conexión**, porque las condiciones de Google lo prohíben. Con el modo activado, Cesium y Google reciben qué zona estás mirando, como cualquier mapa en la web.

## 7. Al terminar: el resumen

Al pulsar **Terminar** (dos veces) sale el resumen. Si la sesión ha durado **menos de 1 minuto**, no se guarda en el historial.

![Resumen de una sesión](manual/09-resumen.png)

Lo que puede salir, según los sensores que había:

- **siempre**: tiempo de sesión, **carga** y **kcal estimadas**;
- **con banda de pulso**: pulso medio y máximo, el **tiempo en cada zona de pulso** medido, con un **anillo** que muestra qué parte del total fue en cada zona (y el porcentaje al lado), y, si la sesión tenía pulso máximo, el **tiempo por encima del máximo**. Sin banda, el tiempo en zona sale de los bloques que has hecho;
- **con conteos de 10″**: la tabla de cada conteo y cuántos estaban en zona;
- **con potencia estimada**: media, **NP**, máxima, trabajo (kJ), y con FTP también **IF**, **TSS** y el tiempo en cada zona de potencia. Las kcal pasan a salir de los kJ;
- **en una ruta**: distancia, velocidad media, desnivel y vueltas.

Los cálculos se explican en el [apartado 11](#11-cálculos-explicados).

### ¿Cómo de duro ha sido?

Debajo de los números, si la sesión se ha guardado, la app pregunta **cómo de duro ha sido**, de 1 (muy suave) a 10 (máximo). Es **opcional** y es tu sensación, no un cálculo. Se guarda con la sesión y se puede cambiar o quitar (pulsando otra vez el número marcado) en el detalle de la sesión del **Historial**. Sirve como pista para revisar tus zonas: si en sesiones suaves marcas esfuerzos altos una y otra vez, la app te sugiere hacer el test (ver [«Revisar las zonas»](#revisar-las-zonas-test-y-sugerencias)).

![Tarjeta «¿Cómo de duro ha sido?» con el 7 marcado](manual/26-esfuerzo.png)

### Llevarte el archivo

**Al guardar una sesión**, la app descarga sola su archivo **FIT** y el resumen muestra una tarjeta para **subirla a Strava**:

1. Pulsa **Abrir Strava para subir**: se abre en otra pestaña la página de subida de Strava (con tu sesión de Strava iniciada).
2. Elige el archivo recién descargado (está en tu carpeta de Descargas, con un nombre como `rodillo-2026-11-28-1830-fondo-z2.fit`) y confirma en Strava.

Son unos 20 segundos y no hace falta conectar la app con Strava: no se guarda ninguna contraseña ni clave. Si cierras la tarjeta, en el detalle de la sesión del **Historial** tienes **Descargar FIT**, **Exportar TCX** y **Abrir Strava para subir**. El FIT es el archivo que suelen pedir los entrenadores; sirve también para Garmin Connect o intervals.icu.

- **FIT o TCX:** llevan los mismos datos (cada segundo: pulso, potencia, cadencia, velocidad, distancia, altitud y posición en rutas GPX; y los totales con las kcal). El TCX dice en sus notas que la potencia es **estimada** con la curva del rodillo; el FIT no tiene un campo de notas, así que esa aclaración no viaja con él. En las rutas de ejemplo, que son inventadas, ninguno de los dos lleva posición.
- La app genera el FIT con un codificador propio que sigue el protocolo FIT (comprobado con el decodificador oficial de Garmin).

- **Ajustes → Descargar el archivo al guardar** (activado de serie) lo desactiva si prefieres descargarlo solo cuando quieras.
- Las sesiones con **sensores simulados** no se descargan ni se ofrecen a Strava: no son datos tuyos.
- El archivo marca la potencia como **estimada** en sus notas. En las rutas de ejemplo, que son inventadas, va **sin posición GPS**; en tus GPX importados, con ella.

La exportación FIT para el entrenador está planificada en la Fase 15b del [`ROADMAP`](ROADMAP.md).

---

## 8. Historial y forma

La sección **Historial** tiene, arriba, las sesiones, el tiempo y la carga de los últimos 7 días, el panel **Forma** y, debajo, la lista de sesiones (fecha, nombre, duración, carga, kcal y TSS).

![Historial con el panel de forma](manual/12-historial.png)

### Forma

- **Condición**: la media de la carga de los últimos 42 días. Sube despacio cuando entrenas con constancia.
- **Fatiga**: la media de los últimos 7 días. Sube y baja rápido.
- **Frescura**: condición menos fatiga. Muy negativa = mucha fatiga acumulada; positiva = descansado.

Debajo están la curva de condición y fatiga de 90 días (pasa el ratón para ver cada día) y la carga por semana. Las sesiones con sensores simulados no cuentan.

### Detalle de una sesión

Pulsa una fila para abrir su detalle: el mismo resumen del final, **Descargar FIT**, **Exportar TCX**, **Abrir Strava para subir**, **Borrar sesión** y una **gráfica por cada dato grabado** (pulso sobre los colores de tus zonas, potencia, velocidad, cadencia y, en ruta, altitud). Pasa el ratón por encima para ver los valores de cada segundo. Las sesiones de antes de la grabación solo tienen resumen.

![Detalle de una sesión](manual/13-detalle.png)

![Gráficas del detalle](manual/14-graficas.png)

**Borrar historial** (arriba a la derecha) lo borra todo; pide confirmación.

---

## 9. Plan del entrenador

Si usas un agente de IA como entrenador, la app se entiende con él copiando y pegando (no hay servidor). Está en **Sesiones → Plan del entrenador**:

1. **Una vez:** **Instrucciones para el agente** descarga un archivo con el formato del plan. Dáselo a tu agente.
2. **Cada semana:** **Copiar informe** copia tus zonas, tu forma y las sesiones de las últimas 4 semanas. Pégaselo al agente y pídele el plan.
3. **Importar plan:** pega su respuesta tal cual. Si algo no encaja, la app dice qué y no importa nada.
4. El plan aparece en Sesiones día a día, y la próxima sesión que te queda, también en **Inicio**. **Empezar** abre la sesión del día y, al guardarla, queda como **✓ Hecha**.

El detalle está en [`docs/agente-entrenador.md`](agente-entrenador.md). El informe lleva tus datos: solo sale de la app cuando tú lo copias.

---

## 10. Datos y copia de seguridad

**Todo se guarda en el navegador** de ese ordenador (IndexedDB): sesiones, historial con grabaciones, rutas importadas y ajustes. El paisaje real descargado va aparte, en la caché del navegador. No hay servidor propio; la cuenta de Supabase es opcional y solo existe si la app se publica con un proyecto (ver [«Cuenta y sincronización»](#cuenta-y-sincronización-supabase)). Cada navegador y cada dirección (la web publicada, `localhost:5173`, `localhost:8080`) tiene **su propia base**: lo que guardas en una no aparece en otra.

La app pide al navegador **almacenamiento persistente** para que no borre tus datos si le falta espacio. En **Ajustes → Datos en este dispositivo** ves si lo ha concedido; con la app instalada suele concederlo.

### Exportar e importar la copia

- **Exportar copia** guarda todo en un archivo JSON.
- **Importar copia** enseña qué contiene el archivo y, si confirmas, **reemplaza** todo lo guardado en ese navegador.

#### Copia cifrada con contraseña

Si marcas **Cifrar con contraseña**, la copia se guarda cifrada: sin la contraseña nadie puede leer lo que lleva, y si alguien cambia un solo byte del archivo, la app lo nota y no lo abre. Escribe la contraseña dos veces (al menos 8 caracteres) y pulsa **Exportar copia cifrada**; el archivo acaba en `-cifrada.json`.

![Ajustes, copia de seguridad con «Cifrar con contraseña» marcado](manual/33-copia-cifrada.png)

- **Si olvidas la contraseña, la copia no se puede abrir.** No se guarda en ningún sitio, ni siquiera en el navegador, y nadie puede recuperarla.
- Al **importarla**, la app ve que está cifrada y te pide su contraseña. Si no es la correcta (o el archivo está dañado), te lo dice y no importa nada.
- Se cifra en tu navegador (AES-GCM de 256 bits, con la clave sacada de la contraseña con PBKDF2 y 600 000 vueltas). Puede tardar un momento en cifrar o abrir.
- Las copias sin cifrar siguen funcionando igual.

#### Recordatorio de copia

Si tienes sesiones en el historial y llevas **30 días sin exportar una copia** (ni sincronizar con tu cuenta de Supabase), la app te lo recuerda con un aviso en **Inicio** y en **Ajustes → Copia de seguridad**:

![Recordatorio de copia en Inicio](manual/34-recordatorio-copia.png)

- **Exportar ahora** (en Inicio) te lleva a la copia de seguridad, en Ajustes.
- **Ahora no** lo esconde **7 días**; si para entonces sigues sin copia, vuelve.
- Al exportar una copia (cifrada o no) desaparece, y no vuelve hasta que pasen otros 30 días. Si sincronizas con Supabase, también cuenta como copia.
- Con el historial vacío no sale: no hay nada que perder.

Sirve para pasar tus datos a otro ordenador o recuperarlos. **El paisaje real no va en la copia** (son imágenes que se pueden volver a bajar): en el otro ordenador, vuelve a pulsar **Descargar paisaje real** en cada ruta. La copia lleva datos personales (peso, zonas y entrenamientos): guárdala en un sitio tuyo, nunca en el repositorio.

### Tamaño máximo de lo que importas

Para que un archivo enorme o equivocado no cuelgue la app, cada importación tiene un tamaño máximo. Por encima, la app lo rechaza al momento, sin leerlo, y te dice cuánto pesa y cuál es el máximo:

| Qué importas                           | Máximo |
| -------------------------------------- | ------ |
| Copia de seguridad                     | 200 MB |
| Copia de seguridad cifrada             | 270 MB |
| Ruta GPX                               | 20 MB  |
| Sesión `.zwo`                          | 1 MB   |
| Plan del entrenador (archivo o pegado) | 1 MB   |
| `athlete.json`                         | 64 KB  |

Son muy holgados: una copia con 200 horas de rodillo grabadas o un GPX de 300 km quedan lejos del límite.

### Qué se pierde si borras los datos de Chrome

Si borras los datos del sitio («Borrar datos de navegación» con «Cookies y otros datos de sitios», o desinstalas la app y marcas borrar datos), **se pierde todo**: sesiones propias, historial, rutas, ajustes y el paisaje real descargado. Haz una copia antes.

---

### Cuenta y sincronización (Supabase)

Si la app está publicada con un **proyecto de Supabase** (el tuyo; lo configura quien la despliega, ver [`docs/contexto/pendientes/pasos-usuario-supabase.md`](contexto/pendientes/pasos-usuario-supabase.md)), en **Ajustes** aparece **Cuenta y sincronización**. Sin proyecto no sale nada y la app funciona como siempre, solo en el navegador.

1. Escribe tu correo y pulsa **Enviar enlace**.

   ![«Cuenta y sincronización» con el aviso de enlace enviado](manual/28-cuenta-enlace.png)

2. Abre el enlace del correo **en este mismo navegador**: vuelves a la app con la sesión iniciada. La sesión se mantiene aunque cierres la pestaña.

   ![Sesión iniciada y sincronizada](manual/29-cuenta-sesion.png)

Con la sesión iniciada, la app **sincroniza** con tu proyecto: sesiones propias, historial con sus grabaciones, rutas importadas, planes del entrenador y ajustes (con tus zonas).

- **Cuándo:** al entrar, al abrir la app, unos segundos después de cada cambio (guardar una sesión, cambiar un ajuste…), cada 5 minutos con la app abierta y al volver la conexión. **Sincronizar ahora** lo hace en el momento.
- **La primera vez** sube todo lo que ya tenías en este navegador.
- **En otro ordenador**, entra con el mismo correo y te llega todo.
- **Si cambias lo mismo en dos ordenadores**, se queda el cambio más reciente, entero. Lo borrado en uno se borra también en el otro.
- **Sin conexión** todo sigue funcionando: la tarjeta dice cuántos cambios quedan pendientes y se suben solos al volver.
- **Si sale el aviso de que no se puede contactar con Supabase**, o no hay conexión, o el proyecto está **en pausa** (en el plan gratuito se pausa tras una semana sin uso: se reactiva en supabase.com). **Ningún fallo borra tus datos del navegador.**
- **No se suben** el paisaje real descargado (se puede volver a bajar) ni la sesión que estás rodando en ese momento.
- **Cerrar sesión** no borra nada de este navegador; deja de sincronizar.
- La **copia de seguridad** en JSON sigue igual que antes.

## 11. Cálculos explicados

### Carga por pulso

Minutos en cada zona multiplicados por un peso: Z1 × 1, Z2 × 2, Z3 × 3, Z4 × 4, Z5 × 5, Z6 × 6. Por ejemplo, 30′ en Z2 y 20′ en Z4 dan 30 × 2 + 20 × 4 = **140**. Sirve para comparar sesiones entre sí (al estilo del TRIMP), no es una unidad física.

### kcal

- **Sin potencia**: MET de cada zona × peso × horas. Los MET van de 5 (Z1) a 14 (Z6). Es una estimación con un margen de **±20 %**.
- **Con potencia**: kcal ≈ kJ de trabajo. Funciona porque el cuerpo aprovecha más o menos un 24 % de la energía, y 1 kcal son 4,18 kJ: las dos cosas casi se anulan.

### NP, IF y TSS (solo con potencia)

- **NP** (potencia normalizada): la potencia «equivalente» de una sesión con cambios de ritmo. Se hace la media de cada 30 segundos, se eleva a la cuarta, se promedia y se saca la raíz cuarta. Pesa más los tramos duros, que cansan más de lo que dice la media.
- **IF** (factor de intensidad) = NP ÷ FTP. 1,0 es ir a tu FTP.
- **TSS** = horas × IF² × 100. Una hora justo a tu FTP vale 100.

### Velocidad virtual en las rutas

En modo potencia, la app busca la velocidad a la que tu potencia estimada iguala lo que cuesta avanzar:

- el **aire** (crece con la velocidad al cubo),
- la **rodadura** de las ruedas,
- la **pendiente** (subir tu peso más el de la bici).

Usa valores típicos de un ciclista en carretera (CdA 0,32, Crr 0,005, 97,5 % de eficiencia de la transmisión). Por eso, con los mismos vatios, vas a unos 30 km/h en llano y bastante menos en una subida del 6 %.

---

## 12. Problemas frecuentes

**El sensor no aparece en la lista de Chrome.**

- Usa Chrome (o Edge) en el ordenador; otros navegadores no tienen Web Bluetooth.
- La banda necesita contacto con la piel (moja los electrodos).
- El sensor no puede estar conectado a otro dispositivo a la vez (reloj, móvil u otra app). Ciérralos.
- No lo emparejes en la configuración Bluetooth de Windows: se elige solo desde la app.
- Comprueba que el Bluetooth del ordenador está encendido.

**El sensor se desconecta durante la sesión.** La app avisa y reintenta sola. Si pasa a menudo: acerca el ordenador a la bici, cambia la pila del sensor y aleja otros aparatos inalámbricos.

**Tengo que elegir el sensor cada vez que abro la app.** Es lo normal en Chrome. Con la opción experimental del [apartado 2](#emparejar) la app los recuerda y los conecta sola.

**No sale la potencia.** Elige tu rodillo en Ajustes → Rodillo y potencia y conecta el sensor de velocidad. Sin las dos cosas, la app no la muestra.

**Las sesiones por potencia enseñan % y no vatios.** Falta el FTP: escríbelo en Ajustes o haz el ramp test.

**La app no se actualiza.** Espera el aviso «Nueva versión disponible» y pulsa **Actualizar** (no sale durante una sesión). Si no aparece, cierra todas las ventanas de la app y vuelve a abrirla con conexión.

**La vista 3D no se ve o va a tirones.** Necesita WebGL: en Chrome, Configuración → Sistema → «Usar aceleración por hardware cuando esté disponible» activado. Si se ve pero va lenta, baja la **Calidad del 3D** en Ajustes a Media o Baja. **Medir rendimiento** (Ajustes) dice si Chrome está usando la tarjeta gráfica. Si el 3D se recupera una y otra vez, actualiza el controlador de la tarjeta gráfica. **Vista 2D** siempre funciona.

**No veo mis datos.** ¿Estás en la misma dirección de siempre? La web publicada, `localhost:5173` (`npm run dev`) y `localhost:8080` (Docker) guardan cada una sus propios datos. Pásalos con Exportar copia e Importar copia.

**`localhost` o la web publicada.** Las dos valen para Bluetooth (Chrome trata `localhost` como seguro). La web publicada es la referencia y se actualiza sola; `localhost` es para desarrollar o para usar la app con Docker en tu ordenador. Desde otro equipo de la red, sin HTTPS, el Bluetooth no funciona.
