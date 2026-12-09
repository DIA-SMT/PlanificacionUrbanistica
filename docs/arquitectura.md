# Arquitectura del portal

## Principios

1. **La fuente es el documento.** Ningún dato normativo se escribe a mano en el código: sale de `docs/originales/` a través del pipeline de `scripts/` y conserva la referencia a su hoja o diapositiva.
2. **Nada se presume.** Todo contenido digitalizado nace en estado `pendiente_revision` y la vigencia de las normas “sin confirmar” (estados internos de administración: el portal público no los rotula, sólo muestra “Vigente” o “Derogado” cuando la Dirección lo marca); los datos de contacto no confirmados se rotulan como pendientes.
3. **El sitio público no depende de servicios externos.** Lee JSON versionado; Supabase y el proveedor de IA son opcionales y, si faltan, cada función degrada de forma explícita (sin métricas ficticias, Migue en modo extractivo, panel con aviso de configuración).
4. **Texto oficial y explicación del portal nunca se mezclan.** El texto oficial se muestra en bloques rotulados; las aclaraciones en lenguaje sencillo llevan la leyenda “Explicación del portal — no es texto normativo”.

## Stack

- **Next.js 16** (App Router, React 19, TypeScript). Páginas públicas como Server Components, estáticas donde es posible.
- **Tailwind CSS v4** con tokens en `src/app/globals.css`; íconos **Lucide**; tipografía **Manrope** (autohospedada con `@fontsource-variable`).
- **Leaflet** con `CRS.Simple` para el visor de planos (coordenadas de imagen, no geográficas).
- **jsPDF** para el checklist y la nota modelo del asistente de factibilidad (se generan en el navegador).
- **Supabase** (opcional): Postgres, Auth, Storage, RLS y pgvector. PostGIS queda preparado en `supabase/opcional/`.
- **Vitest** para pruebas.

## Estructura

```
docs/originales/        documentos entregados (no se modifican)
scripts/                pipeline de digitalización e importación
data/extracted/         JSON generado: usos, edificación, distritos, código, nomenclador, planos, circular
public/planos/          láminas convertidas a WebP
supabase/migrations/    esquema, RLS, búsqueda, storage
src/app/(publico)/      rutas públicas
src/app/admin/          panel privado
src/app/api/            buscar, documentos, migue
src/components/         ui (primitivas), layout, busqueda, usos, planillas, mapa, normativa, nomenclador, tramites, migue, admin
src/lib/data/           acceso tipado a data/extracted (sólo servidor)
src/lib/search/         normalización, índice global y búsqueda de texto completo
src/lib/usos/           interpretación de símbolos de las planillas
src/lib/factibilidad/   reglas de la Circular N.º 01
src/lib/migue/          intención, recuperación híbrida, proveedores
src/lib/auth/, admin/   roles, permisos y acciones del panel
tests/                  pruebas
```

## Flujo de datos

```
PPSX / PDF / DOCX ──scripts──▶ data/extracted/*.json ──▶ src/lib/data ──▶ páginas públicas
                                        │
                                        └──seed──▶ Supabase ──▶ /admin (revisión, validación, publicación)
```

Estados de publicación: `borrador → pendiente_revision → validado → publicado → archivado`. Flujo de importación del panel: Carga → Extracción → Revisión → Validación técnica → Publicación.

## Módulos y decisiones

| Módulo | Decisión |
|---|---|
| Usos del suelo | Se guarda el valor original de cada celda. `clasificarUso` (`src/lib/usos/clasificar.ts`) devuelve permitido / condicionado / sin símbolo / requiere evaluación, siempre con la leyenda de la hoja. Los distritos sin columna (LE1, LE2, GE, PU, CC) remiten a evaluación de la Dirección. |
| Edificación | Las planillas se reconstruyen como tablas con sus celdas combinadas (`PlanillaTabla`). No se resumen valores: el comparador muestra qué parámetros trae cada planilla y las planillas completas. Los perfiles dibujados sólo existen en el original y se avisa. |
| Mapa | Las láminas no están georreferenciadas: se muestran en coordenadas locales. Las zonas activas de cada cuadrante salen de los hipervínculos de la presentación. Las capas sin datos reales figuran deshabilitadas. |
| Normativa | Un artículo por página (`/normativa/codigo/articulo-N`) con ancla por párrafo (`#p-N`). Búsqueda de texto completo en servidor. |
| Factibilidad | Reglas puras y probadas (`requisitosPara`). El estado del asistente vive en `localStorage`; no se sube ni se envía nada. |
| Buscador global | Índice en memoria sobre calles, distritos, actividades, artículos, ordenanzas, planillas, trámites y documentos; resultados agrupados por categoría (`/api/buscar`). |
| Migue | Intención por reglas + BM25 léxico + pgvector opcional. Siempre devuelve fuentes y el aviso orientativo; sin clave de IA responde citando fragmentos. |
| Contacto | `getInfoInstitucional()` combina valores por defecto con lo que la Dirección confirme en el panel. Dirección, horarios y coordenadas quedan “pendientes” hasta entonces. |

## Sistema de diseño

- **Color**: institucional `#0b377f`, primario `#0066ff`, celeste `#2eb1ff`, amarillo `#f4dc00` (tomados del logotipo oficial); texto `ink` / `ink-soft`; fondo `canvas`; bordes `line`. Pasteles `tono-*` para agrupar y semáforo (`finalizado`, `ejecucion`, `programado`, `pendiente`) para estados.
- **Forma**: tarjetas de 1.25–2 rem de radio, botones y chips `rounded-full`, sombras azuladas por token, viñeta “hoja” amarilla en encabezados, textura de plano (`.textura-plano`) en cabeceras.
- **Primitivas** (`src/components/ui/primitivas.tsx`): `Container`, `SectionHeading`, `PageHeader`, `EstadoBadge`, `Pendiente`, `Aviso`, `EmptyState`, `Fuente`, estilos `btn`, `campo`, `tarjeta`.
- **Tema**: sólo claro. **Voz**: español rioplatense con voseo, frases cortas.
- **Imágenes**: sólo el logotipo oficial y las láminas originales. No se generan imágenes de lugares reales ni una mascota alternativa.

## Accesibilidad, seguridad y rendimiento

- Enlace “Saltar al contenido”, foco visible, áreas táctiles ≥ 44 px, tablas con `caption`/`scope`, `aria-live` en resultados, `prefers-reduced-motion`, estilos de impresión.
- Cabeceras de seguridad en `next.config.ts`; validación de entradas en las rutas API; RLS en todas las tablas; clave de servicio sólo en servidor; métricas sin datos personales.
- Páginas públicas estáticas, planos en WebP con miniaturas, Leaflet cargado sólo en `/mapa`, jsPDF sólo al generar un PDF.
