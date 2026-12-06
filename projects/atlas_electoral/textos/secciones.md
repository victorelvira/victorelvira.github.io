<!--
Mapa por secciones censales (#secciones/<provincia>). Escrito por Claude el 5-12-2026, a petición de Víctor ("¿tenemos el mapa
electoral de calle a calle?"). Cómo se escribe: textos/README.md.
Cifras: {provincia} (la provincia elegida), {secciones} (sus secciones con mapa). Huecos: [[controles]] (provincia, modo,
partido), [[mapa]] (el mapa y su leyenda). Datos: pipeline/secciones_resultados.py y pipeline/secciones_web.py.
-->
# El voto, sección a sección

[sub] Generales del 23 de julio de 2023 en {provincia}, en sus {secciones} secciones censales: la unidad más pequeña con mapa, de unos cientos a unos pocos miles de electores cada una.

[[controles]]

[[mapa]]

[nota] Pasa el ratón o toca una sección para ver su resultado; acerca con la rueda, pellizcando o con los botones. Las líneas más marcadas son los límites municipales.

::: plegable "De dónde sale"
**Votos.** Los resultados mesa a mesa de Infoelectoral (Ministerio del Interior), sumados en la sección a la que pertenece cada mesa. Cuadran con los totales de los 8.131 municipios. El voto de los residentes en el extranjero (CERA) no tiene lugar en el mapa y no está.

**Contornos.** El seccionado del INE a 1 de enero de 2023. Seccionado cedido por el Instituto Nacional de Estadística. 47 secciones de las 36.460 con votos se crearon o renumeraron después de esa fecha y no tienen contorno: son el 0,14 % del voto válido y faltan en el mapa.

**Colores.** En «Ganador», cada sección lleva el color de la candidatura más votada, más intenso cuanto mayor es su porcentaje. En «% de un partido», la escala va de 0 al valor que solo supera el 2 % de las secciones de la provincia.

**2026.** Los resultados por mesa del 29 de noviembre los publica Infoelectoral con el escrutinio definitivo; cuando salgan, este mapa se hará también para esas elecciones.

**Cautela.** Una sección no es una persona: que una sección vote mucho a un partido no dice cómo votó cada uno de sus vecinos.
:::
