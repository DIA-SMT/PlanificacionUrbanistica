# Informe de digitalización e inconsistencias

Generado automáticamente por `scripts/build-data.mjs` el 2026-12-04. No editar a mano: volver a correr `npm run datos`.

## Inventario

| Documento | Archivo | Versión |
|---|---|---|
| Código de Planeamiento Urbano — Ordenanza N.º 2648/98 (texto ordenado a mayo de 2014) | `CODIGO 2017 planificacionUrbana.ppsx` | Presentación “Código de Planeamiento Urbano 2017” |
| Plano base — octubre de 2023 | `PLANO BASE OCTUBRE 2023-Model planificacion urbana.pdf` | Octubre 2023 (archivo ploteado el 29/05/2025) |
| Circular N.º 01 — Documentación para solicitar factibilidad de uso permitido | `CIRCULAR planificacionUrbana.docx` | Sin fecha en el documento |

| Sección del PPSX | Diapositivas |
|---|---|
| Menú principal | 1 |
| Navegación cartográfica por cuadrantes | 2–46 |
| Introducción, índice y texto del Código | 47–65 |
| Anexo de ordenanzas | 66–68 |
| Índice y planillas de uso del suelo | 69–132 |
| Índice y planillas de edificación y perfiles | 133–162 |
| Nomenclador de calles | 163–167 |
| Diapositivas sin contenido | 168–169 |

| Dato extraído | Cantidad |
|---|---|
| diapositivas | 169 |
| tablas | 219 |
| calles | 677 |
| hojasUsos | 63 |
| actividades | 536 |
| categoriasUsos | 12 |
| hojasEdificacion | 29 |
| distritos | 29 |
| capitulos | 9 |
| articulos | 50 |
| ordenanzasAnexas | 6 |
| planosCuadrante | 4 |
| planosSector | 41 |
| inconsistencias | 54 |

## Inconsistencias y datos pendientes de revisión

### general (4)

- **diapositiva 168** — Diapositiva de relleno (“XXXX…”) sin contenido normativo. No se digitaliza.
- **diapositiva 169** — Diapositiva de relleno (“XXXX…”) sin contenido normativo. No se digitaliza.
- **vigencia** — La presentación se identifica como “2017” y contiene el texto ordenado a mayo de 2014. No se verificó si existen ordenanzas posteriores: todo el contenido se publica como “pendiente de validación”.
- **atención presencial** — Dirección exacta, horarios y coordenadas de la oficina no figuran en ningún documento entregado. Quedan como “pendiente de confirmación” y se cargan desde administración.

### nomenclador (17)

- **“Aráoz, Benjamín” (diapositiva 163)** — Cuadrante “EE” no coincide con NO/NE/SO/SE.
- **“Avellaneda, Nicolás” (diapositiva 163)** — Cuadrante “N” no coincide con NO/NE/SO/SE.
- **“Avenida de Circunvalación” (diapositiva 163)** — Cuadrante vacío en el original.
- **“De las Palmeras” (diapositiva 164)** — Cuadrante vacío en el original.
- **“De las Tipas” (diapositiva 164)** — Cuadrante vacío en el original.
- **“Justo, Juan Bautista” (diapositiva 165)** — Cuadrante “N” no coincide con NO/NE/SO/SE.
- **“Las Rosas” (diapositiva 165)** — Cuadrante vacío en el original.
- **“Las Tipas” (diapositiva 165)** — Cuadrante vacío en el original.
- **“Los Tarcos” (diapositiva 165)** — Cuadrante vacío en el original.
- **“Marina Alfaro, Francisco” (diapositiva 165)** — Cuadrante “S” no coincide con NO/NE/SO/SE.
- **“Mate de Luna, Fernando” (diapositiva 165)** — Cuadrante “O” no coincide con NO/NE/SO/SE.
- **“Pacará” (diapositiva 165)** — Cuadrante vacío en el original.
- **“Paz Posse, Ramón” (diapositiva 165)** — Cuadrante vacío en el original.
- **“Perón, Juan Domingo” (diapositiva 166)** — Cuadrante vacío en el original.
- **“Sáenz Peña, Roque” (diapositiva 166)** — Cuadrante “S” no coincide con NO/NE/SO/SE.
- **“Thays, Carlos” (diapositiva 166)** — Cuadrante vacío en el original.
- **“24 de Setiembre de 1812” (diapositiva 167)** — Cuadrante “OO” no coincide con NO/NE/SO/SE.

### usos (4)

- **hoja 34/63 (diapositiva 103)** — Encabezado de la columna R2b: se lee “R2c R2b” y se esperaba “R2b”.
- **general** — 242 de 536 actividades tienen el nombre repartido en varias líneas de la planilla y fueron reconstruidas automáticamente. Requieren cotejo visual con el original.
- **general** — La leyenda de las planillas asigna “no permitido” a la celda sin símbolo. El portal muestra esas celdas como “sin símbolo en la planilla” y cita la leyenda, sin convertirlas en una prohibición hasta que la Dirección valide el criterio.
- **índice (diapositiva 69)** — Entrada del índice con signos de pregunta en el original: “Transporte??????”.

### edificacion (12)

- **hoja 8/34 (diapositiva 139)** — Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.
- **hoja 10/34 (diapositiva 141)** — Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.
- **hoja 11/34 (diapositiva 142)** — Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.
- **hoja 13/34 (diapositiva 144)** — Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.
- **hoja 14/34 (diapositiva 145)** — Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.
- **hoja 16/34 (diapositiva 147)** — Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.
- **hoja 17/34 (diapositiva 148)** — Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.
- **hoja 3/34** — Hoja eliminada según nota del propio documento; no existe en la presentación.
- **hoja 5/34** — Hoja eliminada según nota del propio documento; no existe en la presentación.
- **hoja 20/34** — Hoja eliminada según nota del propio documento; no existe en la presentación.
- **hoja 22/34** — Hoja eliminada según nota del propio documento; no existe en la presentación.
- **hoja 25/34** — Hoja eliminada según nota del propio documento; no existe en la presentación.

### distritos (5)

- **índice de edificación (diapositiva 133)** — Errata en el original: “EXCLUISVOS”. Se muestra “EXCLUSIVOS”.
- **índice de edificación (diapositiva 133)** — El índice dice “Distrito Residencial Mixto 2a (R2b)”; por el código corresponde a 2b.
- **R3b** — No figura en el índice de planillas de edificación (diapositiva 133). La denominación se tomó del texto del Código.
- **PU** — No figura en el índice de planillas de edificación (diapositiva 133). La denominación se tomó del texto del Código.
- **PU** — No tiene planilla de edificación en la presentación (el Art. 17 remite a una reglamentación particular).

### codigo (5)

- **diapositiva 57** — Gráfico “Trazado del espacio centro de manzana: manzanas con lados de 120 a 160 m” convertido desde WMF y publicado en el Art. 25.º. Cotejar con el original.
- **diapositiva 57** — Gráfico “Trazado del espacio centro de manzana: manzanas con lados de 75 a 120 m” convertido desde WMF y publicado en el Art. 25.º. Cotejar con el original.
- **diapositiva 58** — Gráfico “Dimensionado de patios principales” convertido desde WMF y publicado en el Art. 25.º. Cotejar con el original.
- **diapositiva 58** — Gráfico “Patio principal interior y edificio de perímetro libre dentro de una misma parcela” convertido desde WMF y publicado en el Art. 25.º. Cotejar con el original.
- **diapositiva 59** — Gráfico “Dimensionado de patios auxiliares y patio auxiliar interior” convertido desde WMF y publicado en el Art. 26.º. Cotejar con el original.

### cartografia (4)

- **Parque 9 de Julio (diapositiva 1)** — El menú principal rotula “Parque 9 de Julio” sobre el plano de cuadrantes, pero el rótulo no enlaza a ninguna diapositiva propia: la presentación no incluye una lámina específica del parque.
- **planos de distritos** — Los planos de distritos son imágenes (PNG) sin coordenadas geográficas. Se publican en un visor de planos con coordenadas locales; no se superponen sobre un mapa georreferenciado.
- **Plano base octubre 2023 (PDF)** — PDF de una lámina (36×48 pulgadas) ploteado desde AutoCAD con 29 capas. Contiene dibujo vectorial pero ninguna georreferencia (sin sistema de coordenadas ni puntos de control): no se puede ubicar sobre un mapa sin datos adicionales.
- **Plano base octubre 2023 (PDF)** — El nombre del archivo indica octubre de 2023 y los metadatos indican que se ploteó el 29/05/2025. Falta confirmar la fecha de vigencia de la cartografía.

### circular (3)

- **Circular N.º 01** — El documento no tiene fecha de emisión. Falta confirmar su vigencia.
- **Circular N.º 01** — La circular nombra a la autoridad destinataria de la nota. El nombre se deja configurable desde administración para cuando cambie.
- **Circular N.º 01** — El teléfono figura como “4-242140”, sin característica. Falta confirmar el número completo.
