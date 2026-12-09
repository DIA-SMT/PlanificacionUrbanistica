# Portal de Planificación Urbanística — San Miguel de Tucumán

Plataforma web de la **Dirección de Planificación Urbanística** (Secretaría de Obras Públicas, Municipalidad de San Miguel de Tucumán): consulta pública de normativa urbanística, usos del suelo, planillas de edificación, planos de distritos, nomenclador de calles y guía del trámite de factibilidad de uso permitido.

> **Estado del contenido.** Todo lo publicado proviene de los tres documentos entregados por la Dirección (`docs/originales/`) y se muestra tal como figura en ellos, sin etiquetas de validación ni de vigencia en el portal público (el flujo de revisión y la vigencia de cada norma se gestionan en administración). El portal no inventa datos y deja explícito lo que falta (dirección exacta, horarios, textos institucionales).

## Requisitos

- Node.js 20.9 o superior (probado con Node 22) y npm.
- Opcional: un proyecto de [Supabase](https://supabase.com) (Postgres + Auth + Storage + pgvector) para el panel de administración.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # opcional: el sitio público funciona sin variables
npm run dev                  # http://localhost:3000
```

Producción: `npm run build && npm run start`.

| Comando | Qué hace |
|---|---|
| `npm run dev` / `build` / `start` | Servidor de desarrollo, compilación y servidor de producción |
| `npm run typecheck` | Verificación de tipos (TypeScript) |
| `npm run lint` | ESLint |
| `npm test` | Pruebas (Vitest): reglas de factibilidad, búsquedas, importación de planillas, permisos y Migue |
| `npm run datos` | Regenera `data/extracted/` y `public/planos/` a partir de `docs/originales/` |

## Qué incluye

| Ruta | Módulo |
|---|---|
| `/` | Inicio: buscador global, servicios, atención presencial (martes y viernes), documentos, preguntas frecuentes |
| `/mapa` | Visor de planos por cuadrante y sector + plano base 2023 (coordenadas locales, sin georreferenciar) |
| `/uso-del-suelo` | 63 hojas de usos del suelo: búsqueda por actividad/rubro/distrito, vista simple y matriz técnica |
| `/edificacion` | Planillas de edificación por distrito, comparador de hasta tres distritos, glosario |
| `/distritos` | Ficha de cada distrito (texto del Código, usos, edificación) |
| `/nomenclador` | 677 calles: búsqueda sin tildes, filtros, descarga CSV |
| `/normativa` | Biblioteca: Código por artículos (enlaces a párrafos), ordenanzas anexas, documentos originales, búsqueda de texto completo |
| `/tramites/factibilidad-comercial` | Asistente de la Circular N.º 01: listado personalizado, avance, nota modelo, PDF e impresión |
| `/consultas`, `/institucional`, `/contacto` | Preguntas frecuentes, información institucional, atención y contacto |
| `/admin` | Panel privado (requiere Supabase): contenidos, importación, validación, métricas reales, auditoría |

**Migue**, el asistente del portal, está disponible en todas las páginas: busca en el contenido digitalizado y cita la fuente de cada respuesta. Ver [docs/migue.md](docs/migue.md).

## Datos: de los documentos originales al portal

```
docs/originales/*            (PPSX, PDF, DOCX entregados por la Dirección)
   └─ npm run datos:extraer      → data/raw/slides.json + imágenes        (scripts/extract-raw.mjs)
   └─ scripts/convertir-wmf.ps1  → esquemas WMF del Código a PNG          (sólo Windows, GDI+)
   └─ npm run datos:estructurar  → data/extracted/*.json + informe        (scripts/build-data.mjs)
   └─ npm run datos:medios       → public/planos/*.webp, public/esquemas  (scripts/build-media.mjs)
```

- Los cinco esquemas del Código que la presentación trae en WMF (diapositivas 57 a 59) se convierten con `powershell -ExecutionPolicy Bypass -File scripts/convertir-wmf.ps1` (después de `datos:extraer`) y se muestran como opción desplegable en los Art. 25 y 26. Si no se convirtieron, esos artículos vuelven a mostrar el aviso de gráficos pendientes.
- `datos:medios` no regenera las imágenes que ya existen; con `node scripts/build-media.mjs --forzar` rehace todo (incluido el render del plano base).

- `data/extracted/` se versiona: es la fuente del portal público y la semilla de la base de datos.
- `docs/informe-digitalizacion.md` lista el inventario y las inconsistencias detectadas (celdas dudosas, gráficos que sólo están en el original, hojas eliminadas).
- Reglas de interpretación de las planillas de usos: `*` = permitido según la leyenda; cualquier otro valor se muestra **tal cual** como condicionado; una **celda vacía nunca se convierte** en permitido ni en prohibido (se muestra “sin símbolo en la planilla” junto con lo que dice la leyenda).

## Supabase (opcional)

1. Crear el proyecto y completar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` en `.env.local`.
2. Aplicar las migraciones de `supabase/migrations/` en orden (`supabase db push` con la CLI, o pegándolas en el editor SQL).
3. Cargar los datos digitalizados: `node scripts/seed-supabase.mjs`.
4. Subir los originales al bucket privado: `node scripts/subir-originales.mjs`.
5. Opcional, búsqueda semántica de Migue: `node scripts/indexar-chunks.mjs`.

Modelo de datos, roles, RLS y flujo de publicación: [docs/base-de-datos.md](docs/base-de-datos.md).

## Documentación

- [docs/arquitectura.md](docs/arquitectura.md) — arquitectura, estructura de carpetas, componentes y sistema de diseño.
- [docs/informe-digitalizacion.md](docs/informe-digitalizacion.md) — inventario de los documentos y datos faltantes.
- [docs/base-de-datos.md](docs/base-de-datos.md) — esquema, permisos y administración.
- [docs/migue.md](docs/migue.md) — asistente: recuperación, proveedores y límites.

## Pendientes que dependen de la Dirección

- Dirección exacta, horarios y coordenadas de la oficina (hoy: “zona del Bajo”, martes y viernes).
- Confirmación de teléfono y correo (tomados de la Circular N.º 01) y de la destinataria de la nota.
- Validación técnica del contenido digitalizado y confirmación de vigencia de cada norma.
- Texto institucional (misión, funciones, autoridades) y fotografías reales. (El avatar de Migue ya es el oficial que usa UrbanIA.)
- Cartografía georreferenciada para habilitar capas consultables en el mapa.

## Fuera de alcance en esta versión

Turnos obligatorios, carga de documentación personal (DNI, títulos, contratos), generación de expedientes, certificados o confirmaciones de factibilidad, y calculadora de superficie edificable (se habilitará sólo con indicadores validados).
