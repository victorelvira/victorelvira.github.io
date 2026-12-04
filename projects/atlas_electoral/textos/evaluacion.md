<!--
Evaluación del 29N (#evaluacion). Escrita por Claude el 1-12-2026, a petición de Víctor: "probabilidades de verdad, en tanto por 1,
simplificación, más para matemáticos y estadísticos". Aquí NO se usan frecuencias naturales: p en [0, 1]. Cómo se escribe: textos/README.md.
Datos: noche/balance.json (pipeline/balance_29n.py) y noche/comparativa.json (pipeline/noche_comparativa.py).
La comparación provincia a provincia con El País NO está aquí: es privada (textos/_balance.md, solo en local, #balance).
Las cifras {…} y los huecos [[…]] los rellena src/evaluacion.js.
-->
# Evaluación del 29N

[sub] Evaluación de la previsión congelada el 23 de noviembre frente al recuento provisional ({escrutado} % escrutado): encuestas, El País, nuestros modelos y cada escaño.

[nota] Sobre el recuento provisional; se revisará con el definitivo. Todas las tablas de una sola cabecera se ordenan al pulsar una columna.

[[índice]]

## En pocas palabras {#llano | En pocas palabras}

<ul class="bal-lista">
<li><b>El voto nacional salió bien.</b> De cada 100 votos, la previsión puso unos 2 en la candidatura equivocada. La media de las encuestas se equivocó en algo más de 3.</li>
<li><b>La mayoría, también.</b> Dábamos a PP y Vox mayoría absoluta en 86 de cada 100 simulaciones, y la tuvieron.</li>
<li><b>Los escaños, regular.</b> Unos 10 de 350 fueron a una candidatura distinta de la prevista, lo mismo que en la previsión de El País.</li>
<li><b>El fallo mayor fue Vox:</b> le dábamos más escaños de los que sacó, igual que casi todas las encuestas.</li>
<li><b>El fallo que era evitable fue Andalucía:</b> Adelante Andalucía no tenía línea propia en el modelo y sacó cuatro escaños.</li>
<li><b>Los escaños «seguros» lo eran casi todos:</b> fallaron 2 de 206, en Las Palmas y Melilla.</li>
</ul>

[nota] El resto de la página está escrito para quien quiera el detalle estadístico: probabilidades entre 0 y 1 y medidas de error definidas abajo.

## Notación {#notacion | Notación}

<ul class="bal-lista">
<li><b>Error.</b> Previsión menos recuento. El voto, en puntos porcentuales (pp) sobre voto válido; la previsión puntual es la mediana.</li>
<li><b>LH.</b> Índice de Loosemore-Hanby: LH = ½ Σ<sub>k</sub> |e<sub>k</sub>|, con k sobre PP, PSOE, Vox, Frente Amplio (FA) y el resto como una categoría. En voto son pp; en escaños, escaños sobre 350. «Doce listas» separa además ERC, Junts, Bildu, PNV, BNG, CC, Podemos y SALF.</li>
<li><b>p.</b> Probabilidad, en [0, 1], que un modelo asigna a un suceso: el k-ésimo escaño de una lista en una provincia, o una mayoría. Reparto central de una provincia: los escaños con p ≥ 0,5.</li>
<li><b>Intervalo.</b> Del 90 %, cuantiles 0,05 y 0,95 de las simulaciones.</li>
<li><b>Brier y log-loss.</b> Media de (p − y)² y de −log p(y) sobre las {n_opciones} opciones de escaño, con y ∈ {0, 1}; log-loss con p recortada a [10⁻⁴, 1].</li>
</ul>

## Qué acertamos {#aciertos | Qué acertamos}

<ul class="bal-lista">
<li><b>Voto nacional:</b> LH = {mal_voto} pp, frente a {mal_casas} de media de las {n_casas} casas. Puesto {puesto} de {n_filas}.</li>
<li><b>Mayoría:</b> P(PP + Vox ≥ 176) = {p_ppvox}; El País, {p_ppvox_ep}. Ocurrió: {ppvox} escaños.</li>
<li><b>Escaños nacionales:</b> LH con doce listas = {mal_esc}; El País, {mal_esc_ep}. Diez de doce listas dentro del intervalo; fuera, BNG y CC.</li>
<li><b>Calibración:</b> en 0,25 ≤ p ≤ 0,99 los escaños ocurridos se parecen a los esperados.</li>
<li><b>Primer partido:</b> acertado en {prim_ok} de 52 provincias.</li>
<li><b>Combinación:</b> la mezcla de modelos iguala a su mejor componente.</li>
</ul>

### Mayorías {#mayorias}

[[mayorias]]

Los seis totales reales caen dentro del intervalo del 90 %. P(PP más votado) = {p_pp_mv}, y ocurrió.

### Primer partido por provincia {#primero}

[[g_primero]]

Acertado en {prim_ok} de 52. La suma de p, que es el número esperado de aciertos, era {prim_esp}: aquí el modelo pecó de prudente, al revés que en la cola de escaños. Los cinco fallos son Cáceres, Melilla, Navarra, Santa Cruz de Tenerife y Sevilla; salvo Melilla, todos con p < 0,8.

::: plegable "Las 52 provincias"
[[primero]]
:::

### Calibración escaño a escaño {#opciones}

[sub] {n_opciones} opciones de escaño (provincia, lista, k) con p ≥ 0,01 en algún modelo o que ocurrieron.

[[g_calibracion]]

[nota] Diagrama de fiabilidad. Cada punto agrupa las opciones de un tramo de p; sobre la diagonal, calibración perfecta. La barra gris es el intervalo binomial del 90 % para la frecuencia observada si p fuera correcta.

[[calibracion]]

Entre 0,01 y 0,99 los trece modelos están calibrados: los ocurridos se parecen a los esperados en cada clase. Fallan en p < 0,01, donde el valor esperado es 0 y ocurrieron entre 5 y 7. Son los mismos sucesos en todos: los 4 escaños de Adelante Andalucía, CC en Las Palmas, el PSOE en Melilla y el segundo del BNG en A Coruña.

### Voto útil {#util}

[sub] La pestaña «Tu voto» decía, para cada provincia y bloque, a qué lista convenía votar para sumar un escaño al bloque. Se compara con lo que habría sido óptimo a la vista del recuento.

Antes: g = P(1.000 votos más a la lista le dan un escaño que pierde otro bloque), en las simulaciones. Después: con los votos reales, los votos adicionales mínimos con que cada lista del bloque gana un escaño a costa de otro bloque (D'Hondt, umbral del 3 %). La mejor opción real es la que necesita menos.

[[util_resumen]]

La recomendación coincide con la mejor opción real en {util_izq} de {util_izq_n} provincias para la izquierda y en {util_der} de {util_der_n} para la derecha. Donde importaba, es decir, donde la mejor opción quedó a 10.000 votos o menos de un escaño, coincide en {util_cerca} de {util_cerca_n}. Los desacuerdos están en provincias donde ninguna lista del bloque estaba cerca de un escaño y el orden entre ellas es poco informativo. En {util_aa} provincias la mejor opción real para la izquierda era Adelante Andalucía, que la pestaña no ofrecía.

::: plegable "Provincia a provincia"
«Dentro del bloque»: la lista recomendada habría ganado el escaño a costa de otra del mismo bloque.

[[util]]
:::

[nota] Es una comprobación de coherencia, no de efecto: no se sabe cuánta gente siguió la pestaña, y si muchos lo hubieran hecho el óptimo habría cambiado.

### Senado {#senado}

[sub] Senadores electos, con el {sn_esc} % escrutado. La previsión simulaba candidato a candidato a partir de las simulaciones provinciales del Congreso.

[[senado]]

Todos los totales caen dentro del intervalo, con el PP en la parte alta y el PSOE en la baja: el mismo signo que en el Congreso, amplificado por el sistema mayoritario. Con sus {sn_des} designados el PP llega a {sn_pp}, por encima de la mayoría absoluta ({sn_umbral}); le dábamos P = {sn_p}. Los intervalos eran muy anchos, del orden de 60 senadores, porque casi todas las circunscripciones se deciden a 3 y 1 según quién quede primero.

Por circunscripción, el reparto modal acertó en {sn_ok} de {sn_n}, con {sn_esp} esperados. El reparto real estaba siempre entre los tres que publicábamos. El fallo con p alta es Melilla (0,993), el mismo de siempre. Hubo varios 2 y 2, que el modelo daba como poco probables.

::: plegable "Circunscripción a circunscripción"
[[senado_circs]]
:::

[nota] Evaluadas {sn_n} de {sn_tot}: faltan las insulares, de las que la captura solo guardó el total provincial.

## Qué fallamos {#fallos | Qué fallamos}

<ul class="bal-lista">
<li><b>Escaños por provincia:</b> sumando el LH de las 52 provincias, {n_inv} escaños.</li>
<li><b>Error común:</b> la media de las casas tiene e(PP) = {sesgo_pp} y e(Vox) = {sesgo_vox}. Nosotros y El País, el mismo signo.</li>
<li><b>Cola:</b> de {seguros} opciones con p > 0,99 fallaron 2, y ocurrieron 7 con p < 0,01. Las probabilidades centrales están bien calibradas; las extremas, no.</li>
</ul>

### Por causa {#causas}

[sub] LH sumado sobre las 52 provincias: {n_inv} escaños.

[[causas]]

Vox es la primera causa: sumando repartos centrales le dábamos {vox_prev} escaños y obtuvo {vox_real2}. «En el aire» son opciones con p entre 0,35 y 0,70: fallar la mitad es lo esperado. El resto son errores de especificación con nombre propio.

::: plegable "Uno a uno"
Cada fila es un escaño del reparto central que no ocurrió, o uno que ocurrió y no estaba. Hay dos filas por unidad de LH. La causa se asigna por reglas fijas, en orden: Melilla; Andalucía si interviene Adelante Andalucía o FA; Las Palmas; BNG y CC; PSOE en Cataluña; FA; Vox; el resto, «en el aire».

[[inventario]]
:::

### Cada escaño, en un bote {#botes}

[sub] Un bote por opción de escaño con p ≥ 0,05 o que ocurrió, del color de su lista. El nivel es la p que le dio la previsión publicada. El punto de encima indica que el escaño ocurrió.

<div class="bal-ley-b"><span><span class="bal-bote ok" style="--c:#888;--p:95%"><i></i></span>lleno y con punto: previsto y ocurrido</span><span><span class="bal-bote" style="--c:#888;--p:8%"><i></i></span>casi vacío y sin punto: descartado y no ocurrido</span><span><span class="bal-bote mal" style="--c:#888;--p:80%"><i></i></span>recuadro: p ≥ 0,5 y no ocurrió</span><span><span class="bal-bote ok mal" style="--c:#888;--p:20%"><i></i></span>recuadro: p &lt; 0,5 y ocurrió</span></div>

[[g_botes]]

[nota] Junto al nombre de la provincia, su LH de escaños si no es cero. Un modelo calibrado deja botes a medias con y sin punto en proporción parecida; lo que no debería haber es botes llenos sin punto ni vacíos con punto.

::: plegable "La lista completa"
En negrita, p > 0,99 que no ocurrió o p < 0,01 que ocurrió.

[[opciones]]
:::

### La cola alta: p > 0,99 {#seguros}

[[seguros_tramos]]

Fallos esperados bajo el modelo: 0,18. Observados: 2.

<ul class="bal-lista">
<li><b>Melilla:</b> p = 0,996. Un modelo de trece (R0) le daba 0,98. Con un umbral más alto no entra en la clase.</li>
<li><b>Las Palmas:</b> p > 0,999 en los trece. Ningún umbral lo excluye.</li>
<li><b>En voto, los dos son errores grandes:</b> 26 pp y 8 pp, lejos del intervalo. No son escaños perdidos por margen estrecho.</li>
</ul>

En las otras 204 opciones la clase se comporta como tal: el voto de la lista sale del intervalo en 4 de {seguros}. Cobertura del intervalo de voto provincial de las cuatro listas nacionales: {cubiertas} de {horquillas}, por debajo del 90 % nominal.

::: plegable "Las opciones con p > 0,99, una a una"
[[seguros_lista]]
:::

### Opciones con p ≥ 0,75 que no ocurrieron {#sorpresas}

[[seguros]]

### Provincia a provincia {#provincias}

[sub] Voto previsto frente a real en cada provincia, por lista. La barra horizontal es el intervalo del 90 %; punto hueco, fuera del intervalo.

[[g_voto]]

La falta de cobertura conjunta ({cubiertas} de {horquillas}) es casi toda de FA: sus intervalos contienen el resultado en menos de la mitad de las provincias, mientras que los de PP, PSOE y Vox lo contienen en torno al 95 %, por encima del 90 % nominal. Es el mapa de FA, no una varianza provincial corta en general. Los errores tampoco son ruido independiente: Vox queda casi siempre por debajo de la diagonal (sobrestimado) y el PP por encima.

[[provincias]]

[[priv_provincias]]

[nota] «LH con AA*» es el contrafactual B.

### Por comunidades {#comunidades}

[sub] LH de escaños y error de voto de las cuatro listas nacionales, ponderado por voto válido.

[[comunidades]]

Cataluña, Andalucía y Madrid suman la mitad del LH. El LH neto compara totales de la comunidad y deja que se cancelen errores entre provincias.

## Por qué {#porque | Por qué}

Los trece modelos comparten el paso de voto nacional a provincias y fallan los mismos escaños. El error está en ese paso, no en la lectura de las encuestas: el mapa de partida, una candidatura que faltaba, las sumas de coalición y la ausencia de participación diferencial. Los casos, uno a uno:

### Andalucía: candidatura fuera del soporte {#andalucia}

Adelante Andalucía (AA) obtuvo 4 escaños. El modelo no tenía esa categoría: todo el espacio a la izquierda del PSOE iba a FA.

[[andalucia]]

Era información disponible: encuestas provinciales le asignaban escaño y una revisión del 9 de noviembre lo dejó como pendiente de prioridad alta.

### Contrafactual con Adelante Andalucía {#contrafactual}

[sub] Dos ejercicios a posteriori sobre las simulaciones publicadas, solo con datos anteriores al 23 de noviembre. No son previsiones.

En las autonómicas de mayo de 2026: AA, {aa_mayo} mil votos; Por Andalucía, {pora_mayo} mil.

<ul class="bal-lista">
<li><b>A, misma masa.</b> El voto simulado del espacio se reparte entre AA y FA con la proporción de mayo en cada provincia.</li>
<li><b>B, nivel de mayo.</b> Cada lista parte de su porcentaje de mayo, con la desviación relativa de cada simulación; el resto se reescala.</li>
</ul>

[[contrafactual]]

[[contrafactual_total]]

A no cambia nada: AA queda en el 4 a 6 % y sin escaño, porque la masa del espacio era la mitad de la real. El error de soporte ocultaba uno de nivel. B recupera {cf_aa} de 4 escaños y lleva el LH de doce listas de {cf_mal_pub} a {cf_mal} (El País, {cf_mal_ep}). B está elegido conociendo el resultado: es cota de lo alcanzable, no estimación de lo que habríamos publicado.

### Barcelona: mismo numerador, otro denominador {#barcelona}

[[barcelona]]

e(PSOE) = +6,4 pp; LH provincial = 4, el mayor.

[[barcelona_votos]]

El PSC repite votos. La participación pasa del {part_bcn_23} % al {part_bcn} % y el voto nuevo va a los demás. El modelo traslada porcentajes sobre el electorado de 2023; no tiene término de participación diferencial.

[[barcelona_modelos]]

Ningún modelo lo recoge: comparten el mapa de partida. Dos señales disponibles iban en esa dirección: el PSC obtuvo el {psc_2024} % en Barcelona en las autonómicas de 2024, y los desgloses provinciales de GAD3, Sigma Dos y CIS le daban de 11 a 13 escaños.

[nota] Que el voto nuevo sea abstención independentista de 2023 es una interpretación; los datos de voto no la prueban.

### Madrid {#madrid}

[[madrid]]

e(Vox) = +3,6 pp y e(FA) = −3,9 pp; dos escaños de diferencia en cada lista. Lo primero es el error común amplificado; lo segundo, el mapa de FA.

### El mapa del Frente Amplio {#mapafa}

[sub] Marginal nacional correcta (6,5 % previsto, 6,7 % real); distribución territorial, no.

[[mapa_fa]]

El reparto provincial de FA venía de las europeas de 2024. Los errores tienen signo opuesto por territorios y se cancelan en el agregado: negativos donde iba con un socio territorial fuerte, positivos donde tuvo una lista rival (Andalucía) o se sumó el voto de un socio nuevo (Las Palmas). La atribución a las alianzas es interpretación.

### Castilla y León: tres opciones correlacionadas {#cyl}

[[cyl]]

Vox: 5 escaños en el reparto central, 2 reales. Fallan Ávila, Burgos y León, con p = 0,573, 0,672 y 0,752 y errores de voto de 1 a 2,5 pp. No son independientes: comparten el error nacional de Vox, y PP y PSOE quedan por encima de lo previsto en casi toda la comunidad.

### Galicia: intervalos estrechos {#galicia}

[[galicia]]

El BNG tenía categoría propia. El voto real queda fuera del intervalo en las cuatro provincias; la anchura era de poco más de 1 pp a cada lado.

### Las Palmas: suma de coalición {#laspalmas}

[[las_palmas]]

Lista conjunta de Sumar, Nueva Canarias, Podemos e IU. El modelo sumó los votos de 2023 de los socios, sin incertidumbre sobre la transferencia. Obtuvo menos de la mitad.

### Melilla: participación {#melilla}

[[melilla]]

Participación del {part_melilla_23} % al {part_melilla} %. e(PSOE) = −26 pp. El mismo mecanismo que en Barcelona, con un solo escaño.

## Frente a otros {#otros | Frente a otros}

### Las encuestas {#encuestas}

[sub] Última encuesta de cada casa con campo terminado antes del 24 de noviembre, El País y nuestra previsión.

[[encuestas]]

La mejor casa es {mejor_casa} (LH = {mejor_casa_mal}). El País queda en el puesto {puesto_ep} (LH = {mal_voto_ep}). Las diferencias en la cabeza de la tabla son de décimas: con una elección no ordenan a nadie. En escaños, Vox obtuvo {vox_real}; e(Vox) = {vox_nos} en nuestra previsión y {vox_ep} en la de El País.

[nota] La columna de doce listas solo existe para quien publicó las doce.

### SW Demoscopia: una prueba con sus microdatos {#sw}

[sub] 3.800 entrevistas telefónicas del 23 al 28 de noviembre, publicadas por la casa el 1 de diciembre. Publicó al PSOE por delante.

La casa sostiene que la información estaba en los datos y que falló la ponderación. Es comprobable. La composición por recuerdo de voto de 2023 confirma el sesgo de la muestra:

[[sw_recuerdo]]

La prueba aplica una única regla, escrita antes de calcular y sin parámetros: postestratificación completa por recuerdo de 2023, con cada categoría (cada partido, blanco, nulo y abstención) llevada a su fracción real del censo.

[[sw_test]]

<ul class="bal-lista">
<li>Sin corregir, PSOE > PP. Con la corrección completa, PP > PSOE: el orden estaba en los datos.</li>
<li>La corrección completa sobrecorrige: e(PSOE) = −3,2 pp, unas 3,5 desviaciones típicas bootstrap. El resultado queda entre los pasos B y C.</li>
<li>La probabilidad declarada de votar no discrimina: la participación declarada es 0,96 y la real 0,795.</li>
<li>El tamaño efectivo cae de 3.800 a unos 2.100; el margen de error declarado (±1,6 pp) corresponde al primero.</li>
</ul>

::: plegable "La escalera de la casa: peso de recuerdo elevado a una intensidad a"
[sub] Reproducción de lo que publicó la casa. No forma parte de la prueba: a se elige después de conocer el resultado.

[[sw_escalera]]

Con a entre 0,5 y 0,6 el LH baja de 1,4, mejor que cualquier casa de la tabla. Las cifras de la casa son correctas. Pero a no está identificada antes de la elección: el recuerdo de voto también tiene error de medida, y cuánto corregir depende de cuánto. Lo que los datos acotaban a priori era el intervalo entre a = 0 y a = 1, de PSOE +1 a PP +8; el resultado fue PP +4.
:::

[nota] Sin ponderar sexo ni edad (no hay objetivos en este proyecto). Entre los 232 entrevistados que no votaron en 2023: PP 33 %, PSOE 21 %, Vox 18 %, SALF 8 %; coherente con Barcelona y Melilla.

### El País {#elpais}

La previsión de Kiko Llaneras y Borja Andrino es el trabajo más comparable: agregación de encuestas, simulación y probabilidades por provincia.

[[elpais_nacional]]

[[elpais_medidas]]

::: si privado
[[priv_elpais]]
::: si no
Empate en el agregado nacional: mismo LH de escaños, probabilidad de mayoría casi idéntica y el mismo signo de error en PP y Vox.
:::

### Sesgo de las casas {#sesgos}

[sub] s = e(derecha) − e(izquierda), con derecha = PP + Vox (+ Cs) e izquierda = PSOE + espacio de Sumar + Podemos. s > 0: la encuesta sobrestima la ventaja de la derecha.

[[sesgos_grupos]]

<ul class="bal-lista">
<li><b>Efecto del cliente:</b> existe y es de 1 a 2,5 pp entre grupos.</li>
<li><b>Efecto común:</b> mayor y de signo variable. En 2023, s entre +3 y +6 en todos los grupos; en 2016, por debajo de −4 en todos.</li>
<li><b>Consecuencia:</b> una casa con s fijo parece acertar cuando el error común tiene signo contrario al suyo. No cambia la casa, cambia el error común.</li>
<li><b>29N:</b> el error común no fue entre bloques (s ≈ 0 de media) sino dentro de la derecha: Vox arriba, PP abajo.</li>
<li><b>CIS:</b> s = −15,7 ahora y −6,0 en 2023. El único sesgo grande y persistente.</li>
</ul>

[[sesgos_casas]]

[nota] La clasificación de los medios es nuestra (`data/vocab/medios_orientacion.csv`). Elecciones anteriores: media de las encuestas de cada casa en las tres últimas semanas. Pocos casos por grupo.

## Qué modelo fue mejor {#modelos | Qué modelo fue mejor}

[sub] Los {n_modelos} modelos calculados a diario, con los mismos datos, congelados el 23 de noviembre.

[[modelos]]

Mejor en voto: «{mejor_modelo}», LH = {mejor_modelo_mal}. La publicada: {mal_voto2}, puesto {puesto_modelo}. Doce de trece están en [{rango_lo}, {rango_hi}]; la dispersión entre modelos es menor que el error común de todos. Se aparta «{peor_modelo}» ({peor_modelo_mal}), que parte del resultado de 2023 con poca ganancia.

::: plegable "Variantes calculadas por última vez el 15 de noviembre"
{n_viejos} variantes sin la última semana de encuestas. No son comparables con las anteriores; la diferencia mide sobre todo el valor de esa semana.

[[modelos_viejos]]
:::

### La combinación frente a sus componentes {#metamodelo}

[sub] La previsión publicada mezcla siete modelos, uno por familia, con pesos iguales, a nivel de voto provincial.

[[metamodelo]]

LH de la mezcla: {meta_pub}. Media de los LH de los componentes: {meta_media}. La mezcla iguala al mejor componente sin conocerlo de antemano. Las mezclas alternativas difieren en menos de 0,15 pp: los pesos importan poco.

[nota] Las alternativas promedian medianas nacionales; la publicada mezcla simulaciones provinciales. Son una aproximación.

## Qué cambiamos {#lecciones | Qué cambiamos}

<ul class="bal-lista">
<li><b>Soporte:</b> toda lista a la que una encuesta provincial asigne escaño entra en el modelo, y una categoría residual con masa positiva por provincia.</li>
<li><b>Procedimiento:</b> un pendiente de prioridad alta bloquea la congelación.</li>
<li><b>Mapa:</b> cuando un espacio se reorganiza, su reparto territorial se rehace con las elecciones más recientes de cada territorio.</li>
<li><b>Participación:</b> un término de participación diferencial por provincia; hoy no existe.</li>
<li><b>Colas:</b> la varianza provincial de las tres listas grandes era suficiente; falta donde cambia la oferta. Más varianza ahí, transferencias de coalición con incertidumbre y p recortada a [0,01, 0,99] en provincias.</li>
<li><b>Error común:</b> ya está en la incertidumbre nacional; falta su correlación entre provincias en la lectura de los escaños «probables».</li>
</ul>
