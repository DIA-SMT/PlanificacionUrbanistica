# Cruce de planillas: Portal de Planificación Urbanística ↔ UrbanIA

Fecha: 3 de diciembre de 2026 · Estado: **informe técnico interno, no es dictamen normativo**

## Resumen

- **Usos del suelo: el PDF 2014 y la presentación 2017 dicen lo mismo.** De 11.110 celdas comparadas coinciden 11.090 (99,8 %). Las 20 diferencias se revisaron una por una y todas son errores de lectura de alguno de los dos sistemas, no diferencias entre los documentos.
- **Ambos sistemas tenían errores de extracción en actividades cuyo nombre ocupa más de un renglón.** El portal tenía 4 actividades mal partidas o mal nombradas, **ya corregidas** (ver "Corrección aplicada en el portal"); UrbanIA pierde marcas en 4 actividades y funde 2 pares de actividades distintas.
- **Edificación en UrbanIA (producción) es una transcripción por visión con errores de rótulo**: por ejemplo, informa "FOT: 70" en R2a y R2b, donde la planilla dice F.O.S. 70 %.
- La transcripción por visión de usos que quedó en el disco de UrbanIA **no está en producción** y no es confiable (sólo coincide en el 50 %).

## Fuentes comparadas

| | Portal (este repositorio) | UrbanIA (producción) |
|---|---|---|
| Documento | `CODIGO 2017 planificacionUrbana.ppsx` (diapositivas 70–132 usos, 134–167 edificación) | `PLANILLAS DE USO 2014.pdf` y `PLANILLAS DE EDIFICACION 2014.pdf` |
| Usos del suelo | Lectura directa de las tablas del archivo | Parser geométrico del PDF (`prisma/ingest-planillas-uso.ts`, metadato `pdfjs-geometry+e5-small`), 121 fragmentos, procesado el 14/07/2026 |
| Edificación | Lectura directa de las tablas del archivo | Transcripción por visión (`vision:openai/gpt-4o+e5-small`), 36 fragmentos, procesado el 14/07/2026 |

Ambos documentos declaran el mismo texto: Ordenanza N.º 2648/98 *ordenada a mayo de 2014*, con las mismas notas de modificación por hoja.

La base de UrbanIA se consultó en **modo sólo lectura** (transacción `READ ONLY`) el 3/12/2026; no se modificó nada.

## Usos del suelo — PDF 2014 (geometría) contra PPSX 2017

- Actividades con celdas: 510 en el portal y 506 en UrbanIA; **505 emparejadas** por nombre dentro de la misma hoja.
- Celdas de distrito comparadas: **11.110**. Coinciden **11.090**.
- Estacionamiento y carga: 496 coinciden y 9 difieren sólo en formato (UrbanIA ubica "#", "N.O." u "Ord. 1682" en "Notas de la fila").

### Las 20 celdas distintas, revisadas a mano

| Hoja | Actividad | Qué pasa | Error de |
|---|---|---|---|
| 7 | Semillerías, plantas, art. y herramientas para jardín | Es una sola fila en dos renglones: los límites de m² (AE4, AE5, R1, R3a–R4b) están en el primero y los `*` (C1–C4, R2a, R2b, S2) en el segundo. El portal la parte en dos actividades ("Semillerías…" con sólo los límites y "para jardín" con sólo los `*`). UrbanIA une el nombre, pero pierde los límites de m². | **ambos** |
| 6 | Materiales de construcción (exposición y ventas) | Los "200 m2" de AE4, AE5 y R1 y el estacionamiento "6" están en el primer renglón; UrbanIA los pierde. | UrbanIA |
| 9 | Bancos (casa central y sucursales), entidades financieras y crediticias | Los "50 m2" de R4b y R2b están en el primer renglón; UrbanIA los pierde. | UrbanIA |
| 18 | Café concert, bar o restaurant con espectáculo, peñas y pubs | La marca "(4)" de AE5 está en el primer renglón; UrbanIA la pierde. | UrbanIA |

### Actividades sin par

| Hoja | Caso | Error de |
|---|---|---|
| 6 | "Maquinarias y equipos para oficina: máquinas de escribir, calcular, etc." El portal la parte en dos: la primera queda **sin ningún símbolo** y la segunda con un nombre en minúscula sin contexto. | portal |
| 14 | "Reparación de aparatos y accesorios eléctricos de uso comercial y sus repuestos": mismo problema que la anterior. | portal |
| 18 | "Canchas de paddle, tenis, fútbol 5, squash y otros (cubiertas)" e "ídem (descubiertas)" son dos filas con valores distintos (descubiertas también se permite en R3a, R3b, R4a, R4b y S3a). UrbanIA las funde y conserva sólo los valores de "cubiertas". | UrbanIA |
| 36 | "Elaboración de hielo (con amoníaco)" y "(con freón)", ambas "excepto hielo seco": UrbanIA las funde (pierde el límite de 300 m² en S2 de la de freón). El portal tiene las celdas bien, pero los nombres corridos: la de freón se llama "hielo seco". | ambos |
| 28 | "Fabricación de tejidos, trenzados… / tejidos elásticos…": el portal la trata como dos actividades y UrbanIA como una sola; las celdas son idénticas. | (sin efecto) |
| 57 | "Mercerías": UrbanIA le agrega al nombre el rubro siguiente ("CUEROS Y PIELES CURTIDOS"); las celdas coinciden. | UrbanIA (cosmético) |

**Conclusión.** No apareció ninguna diferencia normativa entre el PDF 2014 y el PPSX 2017. Los dos sistemas fallan en el mismo lugar: las filas cuyo nombre ocupa más de un renglón.

### Corrección aplicada en el portal

En `scripts/lib/usos.mjs`:

1. Un renglón que sólo trae estacionamiento o carga (sin marcas de distrito), o cuyo nombre termina en ":", ya no corta la actividad: el renglón siguiente en minúscula se le suma (hojas 6 y 14).
2. Un renglón en minúscula cuyas marcas caen en columnas que la actividad todavía no tenía se trata como la misma fila partida (hoja 7, Semillerías).
3. Corte explícito y documentado (`INICIOS_FORZADOS`) para "elaboración de hielo (con freón)" en la hoja 36.
4. Los nombres de actividad empiezan siempre en mayúscula.

Al regenerar los datos cambiaron **sólo** esas filas: de 539 a 536 actividades (se unieron u06-12/13, u07-22/23 y u14-12/13; en la hoja 36 la actividad de freón pasa a ser u36-22 con su nombre completo), y "Ídem (descubiertas)" y "Tejidos elásticos…" cambian sólo la mayúscula inicial. Ningún otro dato de `usos.json` ni de los demás archivos se modificó. Hay pruebas de regresión en `tests/planillas.test.ts`.

**Después de la corrección**, el cruce da 11.097 celdas coincidentes y ninguna diferencia "permitido / no permitido". Las 13 celdas y 9 casillas de estacionamiento que siguen distintas son todas pérdidas o formato del lado de UrbanIA (tabla anterior, filas de UrbanIA, más el "N.O." de estacionamiento de la hoja 14).

## Usos del suelo — transcripción por visión (control)

UrbanIA guarda en disco (`data/extracted/planillas-cache/`) una transcripción anterior hecha con un modelo de visión, que su equipo reemplazó por el parser geométrico. Cruzada contra el PPSX, coincide sólo en el **50 %** de 9.922 celdas. Por ejemplo, invierte "Matanza de ganado" (la da por permitida en C1 y R1 y por prohibida en I1 e I2) y declara 122 de 206 industrias permitidas en R1. **No está en producción**, pero conviene borrarla o marcarla como obsoleta para que nadie la vuelva a ingerir.

## Edificación — UrbanIA (visión, en producción) contra PPSX

Las dos fuentes tienen **las mismas 29 hojas de 34**. Se revisó a mano la fila "vivienda individual" en C1a, C1b, C2, C3, R1, R3a, R3b, R2a y R2b, y se confirmó en la base de producción el fragmento de R2a:

- **División parcelaria mínima (frente y superficie): coincide en los 9 distritos.**
- **R2a y R2b:** la planilla tiene la columna **F.O.S. [%] = 70** y no tiene columna F.O.T.; UrbanIA informa **"FOT: 70"** (vivienda individual, agrupada y colectiva).
- **C3 y R3a:** UrbanIA omite el F.O.S. (70 y 60).
- **C1a:** la planilla distingue dos sectores ("frentistas a 24 de Setiembre entre Junín y Maipú, acera norte" y "área comprendida por las calles Santiago, Salta–Jujuy…") con valores distintos; UrbanIA los funde en uno.
- **C1a:** `2,00 | 10,00` están bajo CUERPO SALIENTE (voladizo / altura máxima); UrbanIA los transcribe como "altura máxima de perfil edilicio 10,00 m".

## Qué hacer

**Portal**
1. ~~Corregir el agrupamiento de renglones~~ — hecho (ver "Corrección aplicada en el portal").
2. Quedan 242 actividades con nombre reconstruido desde varios renglones, marcadas "en revisión"; el cruce con el PDF no encontró otros problemas, pero conviene que la Dirección coteje una muestra visualmente.

**UrbanIA (antes de relanzarla)**
1. Reemplazar la ingesta de edificación por visión: usar los datos estructurados del portal (`edificacion.json`) o un parser geométrico.
2. Corregir el parser geométrico de usos para conservar las marcas del primer renglón y no fundir filas con valores propios. O bien, mejor: alimentar ambos sistemas desde una sola base normativa validada por la Dirección (etapas 1–2 de la propuesta de unificación).
3. Marcar como obsoleto el caché de visión de usos.

## Cómo repetir el cruce

El script acepta los dos formatos de UrbanIA (caché de visión y salida geométrica):

```powershell
node scripts/cruce-planillas-urbania.mjs data/extracted/usos.json <carpeta-con-las-63-hojas> cruce-usos.json
```

Para la salida geométrica, las 63 hojas se reconstruyen leyendo de la base de UrbanIA los fragmentos de `planillas-uso-suelo-2014` ordenados por `chunkIndex` y agrupados por `metadata.page`.
