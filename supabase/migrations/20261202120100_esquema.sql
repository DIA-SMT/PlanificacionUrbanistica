-- =====================================================================
-- Portal de Planificación Urbanística — Municipalidad de San Miguel de Tucumán
-- 02 · Esquema de datos
-- ---------------------------------------------------------------------
-- Convenciones
--   · Nombres de tablas en inglés, columnas en español.
--   · "users" = auth.users (Supabase Auth). No hay tabla de usuarios propia:
--     public.profiles extiende a auth.users 1:1.
--   · Todo registro normativo guarda su trazabilidad: documento original,
--     versión, hoja, diapositiva y artículo, más el flujo de publicación
--     (estado, validado_por/el, publicado_por/el).
--   · La simbología original NUNCA se interpreta al cargar: se guarda el
--     texto exacto de la celda y, aparte, una clasificación revisable.
--   · Idempotente: create ... if not exists / add column if not exists.
-- =====================================================================

set search_path = public, extensions;

-- ---------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'estado_contenido' and typnamespace = 'public'::regnamespace) then
    -- Flujo: Borrador → Pendiente de revisión → Validado → Publicado → Archivado
    create type public.estado_contenido as enum ('borrador', 'pendiente_revision', 'validado', 'publicado', 'archivado');
  end if;
  if not exists (select 1 from pg_type where typname = 'clasificacion_uso' and typnamespace = 'public'::regnamespace) then
    -- Una celda vacía es "sin_simbolo": jamás se traduce automáticamente a "prohibido".
    create type public.clasificacion_uso as enum ('permitido', 'condicionado', 'sin_simbolo', 'requiere_evaluacion', 'sin_informacion');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Seguridad: roles, permisos y perfiles
-- ---------------------------------------------------------------------
create table if not exists public.roles (
  clave        text primary key,
  nombre       text not null,
  descripcion  text not null default '',
  orden        integer not null default 0
);
comment on table public.roles is 'Roles del panel de administración. La matriz se mantiene por migración y coincide con src/lib/auth/permisos.ts.';

create table if not exists public.permissions (
  clave        text primary key,
  descripcion  text not null default ''
);

create table if not exists public.role_permissions (
  rol      text not null references public.roles(clave) on delete cascade,
  permiso  text not null references public.permissions(clave) on delete cascade,
  primary key (rol, permiso)
);

create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text,
  nombre          text,
  rol             text references public.roles(clave) on update cascade on delete set null,
  activo          boolean not null default true,
  creado_el       timestamptz not null default now(),
  actualizado_el  timestamptz not null default now()
);
comment on table public.profiles is 'Perfil 1:1 con auth.users. Sin rol asignado no se puede entrar al panel.';
create index if not exists profiles_rol_idx on public.profiles (rol);

-- ---------------------------------------------------------------------
-- Documentos originales y normativa
-- ---------------------------------------------------------------------
create table if not exists public.documents (
  id            uuid primary key default gen_random_uuid(),
  clave         text not null unique,            -- p. ej. codigo-2017, plano-base-2023, circular-01
  titulo        text not null,
  tipo          text not null default 'otro' check (tipo in ('codigo', 'plano', 'circular', 'ordenanza', 'otro')),
  archivo       text,                            -- nombre del archivo original
  ruta_storage  text,                            -- ruta dentro del bucket documentos-originales
  version       text,
  anio          integer,
  descripcion   text,
  -- La vigencia nunca se presume: queda sin confirmar hasta que la Dirección la valide.
  vigencia      text not null default 'sin_confirmar' check (vigencia in ('sin_confirmar', 'vigente', 'derogado')),
  bytes         bigint,
  sha256        text
);

create table if not exists public.regulations (
  id                  uuid primary key default gen_random_uuid(),
  clave               text not null unique,       -- cpu-2648-98, ord-895-87, circular-01
  tipo                text not null default 'ordenanza' check (tipo in ('codigo', 'ordenanza', 'ordenanza_anexa', 'circular', 'resolucion', 'otro')),
  numero              text,
  titulo              text not null,
  norma               text,                       -- denominación formal, p. ej. "Ordenanza N.º 2648/98"
  descripcion         text,
  -- Texto que no tiene estructura de artículos (introducción, ordenanzas anexas, encabezados):
  -- lista de párrafos {text, bold, slide} tal como salieron del original.
  contenido           jsonb not null default '[]'::jsonb,
  capitulos           jsonb not null default '[]'::jsonb,
  revisar             text[] not null default '{}'
);

create table if not exists public.regulation_versions (
  id              uuid primary key default gen_random_uuid(),
  regulation_id   uuid not null references public.regulations(id) on delete cascade,
  etiqueta        text not null,                  -- p. ej. "Texto ordenado a mayo de 2014"
  fecha           date,
  es_vigente      boolean,                        -- null = sin confirmar
  notas           text,
  unique (regulation_id, etiqueta)
);

create table if not exists public.regulation_articles (
  id                    uuid primary key default gen_random_uuid(),
  regulation_id         uuid not null references public.regulations(id) on delete cascade,
  numero                integer not null,
  titulo                text,
  capitulo              text,
  texto                 text not null default '',          -- texto plano, para búsqueda
  parrafos              jsonb not null default '[]'::jsonb, -- [{text, bold, slide}] en el orden original
  tablas                jsonb not null default '[]'::jsonb, -- grillas incluidas en el artículo
  graficos_pendientes   jsonb not null default '[]'::jsonb, -- gráficos del original aún sin digitalizar
  diapositivas          integer[] not null default '{}',
  revisar               text[] not null default '{}',
  unique (regulation_id, numero)
);

-- ---------------------------------------------------------------------
-- Territorio: distritos, cuadrantes, calles y cartografía
-- ---------------------------------------------------------------------
create table if not exists public.districts (
  id                 uuid primary key default gen_random_uuid(),
  codigo             text not null unique,        -- R1, C1a, AE3…
  nombre             text not null,
  grupo              text,
  columna_usos       text,                        -- columna de las planillas de usos que le corresponde
  hojas_edificacion  text[] not null default '{}',
  nota_usos          text,
  revisar            text[] not null default '{}'
);

create table if not exists public.quadrants (
  id        uuid primary key default gen_random_uuid(),
  codigo    text not null unique,                 -- NO, NE, SO, SE
  nombre    text not null,
  imagen    text,                                 -- medio original (plano del cuadrante)
  sectores  jsonb not null default '[]'::jsonb    -- recortes/zonas de los planos de sector del original
);

create table if not exists public.streets (
  id          uuid primary key default gen_random_uuid(),
  orden       integer not null unique,            -- número de orden en el nomenclador original
  nombre      text not null,
  codigo      text,                               -- código tal como figura (p. ej. "72/45")
  cuadrante   text,                               -- texto original (NO, SE, EE, N…): no se normaliza
  tramo       text,
  tipo        text,
  revisar     text[] not null default '{}'
);

create table if not exists public.street_segments (
  id            uuid primary key default gen_random_uuid(),
  street_id     uuid not null references public.streets(id) on delete cascade,
  district_id   uuid references public.districts(id) on delete set null,
  quadrant_id   uuid references public.quadrants(id) on delete set null,
  descripcion   text,
  desde         text,                             -- calle o referencia de inicio
  hasta         text,
  altura_desde  integer,
  altura_hasta  integer,
  vereda        text check (vereda is null or vereda in ('par', 'impar', 'ambas')),
  geojson       jsonb                             -- geometría como GeoJSON hasta que se habilite PostGIS
);

create table if not exists public.map_layers (
  id           uuid primary key default gen_random_uuid(),
  clave        text not null unique,
  nombre       text not null,
  tipo         text not null default 'pdf' check (tipo in ('pdf', 'raster', 'vectorial')),
  origen       text,                              -- capa del PDF, archivo o servicio de origen
  descripcion  text,
  orden        integer not null default 0,
  visible      boolean not null default true,
  estilo       jsonb not null default '{}'::jsonb
);

create table if not exists public.district_geometries (
  id            uuid primary key default gen_random_uuid(),
  district_id   uuid not null references public.districts(id) on delete cascade,
  map_layer_id  uuid references public.map_layers(id) on delete set null,
  geojson       jsonb,                            -- la columna geom (PostGIS) se agrega con supabase/opcional/postgis.sql
  fuente        text,
  notas         text
);

-- ---------------------------------------------------------------------
-- Usos del suelo
-- ---------------------------------------------------------------------
create table if not exists public.activity_categories (
  id             uuid primary key default gen_random_uuid(),
  clave          text not null unique,
  nombre         text not null,
  hoja_inicio    integer,
  observaciones  text,
  rubros         text[] not null default '{}'
);

create table if not exists public.activities (
  id               uuid primary key default gen_random_uuid(),
  clave            text not null unique,          -- identificador de la extracción (p. ej. u01-09)
  nombre           text not null,
  category_id      uuid references public.activity_categories(id) on delete set null,
  rubro            text,
  filas            integer[] not null default '{}', -- filas de la planilla original
  -- Valores tal como figuran en la planilla (p. ej. "7", "#", "N.O.", "Ord 1682"):
  estacionamiento  text,
  carga            text,
  observaciones    text,
  revisar          text[] not null default '{}'
);

-- Columnas de las planillas de usos (cada una agrupa uno o más distritos).
create table if not exists public.land_use_columns (
  id         uuid primary key default gen_random_uuid(),
  clave      text not null unique,                -- C1, AE3, R2a…
  col        integer not null,
  etiqueta   text not null,
  distritos  text[] not null default '{}',
  grupo      text
);

-- Hojas de las planillas de usos: conservan leyenda, notas al pie y llamadas del encabezado.
create table if not exists public.land_use_sheets (
  id                          uuid primary key default gen_random_uuid(),
  numero                      integer not null unique,   -- "hoja n / 63"
  categoria                   text,
  leyenda                     jsonb not null default '[]'::jsonb,  -- [{simbolo, texto}] textual
  notas                       text[] not null default '{}',        -- notas al pie de la hoja
  llamadas_columna            jsonb not null default '{}'::jsonb,  -- {columna: ["(+)", …]}
  ordenanzas_modificatorias   text[] not null default '{}',
  revisar                     text[] not null default '{}'
);

-- Una fila por actividad × columna de distrito, INCLUIDAS las celdas vacías.
create table if not exists public.land_use_rules (
  id                 uuid primary key default gen_random_uuid(),
  activity_id        uuid not null references public.activities(id) on delete cascade,
  columna            text not null references public.land_use_columns(clave) on update cascade,
  distritos          text[] not null default '{}',     -- distritos que agrupa la columna
  -- Texto EXACTO de la celda ('' si está vacía): *, 300m2, (1), *(1), compl.…
  valor_original     text not null default '',
  clasificacion      public.clasificacion_uso not null default 'sin_simbolo',
  -- Componentes de la celda en columnas propias (no un texto genérico):
  superficie_maxima  numeric,                          -- p. ej. 300
  unidad             text,                             -- p. ej. m2
  llamadas           text[] not null default '{}',     -- llamadas a notas: (1), (*), (+)…
  nota_pie           text,                             -- texto de la nota al pie a la que remite
  excepcion          text,                             -- excepción o condición particular
  observaciones      text,
  fila               integer,
  unique (activity_id, columna),
  -- Una celda vacía es siempre "sin_simbolo" (o queda marcada para evaluación), nunca otra cosa.
  constraint land_use_rules_vacia_chk check (valor_original <> '' or clasificacion in ('sin_simbolo', 'requiere_evaluacion', 'sin_informacion'))
);

-- ---------------------------------------------------------------------
-- Edificación
-- ---------------------------------------------------------------------
create table if not exists public.building_rules (
  id                            uuid primary key default gen_random_uuid(),
  clave                         text not null unique,   -- identificador de la extracción (p. ej. e134)
  tipo                          text not null default 'planilla' check (tipo in ('planilla', 'perfil')),
  planillas                     text[] not null default '{}',
  perfiles                      text[] not null default '{}',
  distritos                     text[] not null default '{}',
  grupo                         text,
  grilla                        jsonb not null default '[]'::jsonb,  -- grilla original celda por celda
  textos_sueltos                text[] not null default '{}',
  notas                         text[] not null default '{}',
  ordenanzas_modificatorias     text[] not null default '{}',
  revisar                       text[] not null default '{}',
  -- Indicadores tipados: quedan en NULL hasta que la Dirección los valide a partir de la grilla.
  fos                           numeric,
  fot                           numeric,
  altura_maxima_m               numeric,
  altura_basamento_m            numeric,
  retiro_frente_m               numeric,
  retiro_fondo_m                numeric,
  retiro_lateral_m              numeric,
  frente_minimo_m               numeric,
  superficie_minima_parcela_m2  numeric,
  densidad_hab_ha               numeric,
  indicadores                   jsonb not null default '{}'::jsonb   -- otros indicadores validados
);

-- ---------------------------------------------------------------------
-- Documentos: páginas, fragmentos para búsqueda e importaciones
-- ---------------------------------------------------------------------
create table if not exists public.document_pages (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references public.documents(id) on delete cascade,
  numero       integer not null,
  tipo         text not null default 'diapositiva' check (tipo in ('diapositiva', 'pagina', 'hoja')),
  seccion      text,
  titulo       text,
  texto        text,
  imagen       text,
  creado_el    timestamptz not null default now(),
  unique (document_id, numero)
);

create table if not exists public.document_chunks (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references public.documents(id) on delete cascade,
  ref          text not null,                     -- referencia citable, p. ej. codigo-2017#art-12
  titulo       text,
  contenido    text not null,
  metadata     jsonb not null default '{}'::jsonb,  -- {tipo, diapositiva, hoja, articulo, …}
  embedding    extensions.vector(1536),           -- null hasta que se generen los embeddings
  tsv          tsvector generated always as (
                 setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(coalesce(titulo, ''))), 'A') ||
                 setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(coalesce(contenido, ''))), 'B')
               ) stored,
  creado_el    timestamptz not null default now(),
  unique (document_id, ref)
);

create table if not exists public.document_imports (
  id                     uuid primary key default gen_random_uuid(),
  document_id            uuid references public.documents(id) on delete set null,
  titulo                 text not null,
  nombre_archivo         text not null,
  extension              text not null check (extension in ('pdf', 'ppsx', 'pptx', 'docx', 'csv', 'xlsx')),
  tipo_mime              text not null,
  bytes                  bigint not null check (bytes > 0),
  ruta_storage           text not null unique,
  notas                  text,
  -- Etapa 1 · Carga: se confirma cuando el archivo está en el bucket y pasó las validaciones.
  carga_confirmada_el    timestamptz,
  -- Etapa 2 · Extracción: la ejecuta el importador (npm run datos). Acá sólo se deja constancia.
  extraccion_registrada_el   timestamptz,
  extraccion_registrada_por  uuid references auth.users(id) on delete set null,
  extraccion_notas       text,
  rechazo_motivo         text
);

-- ---------------------------------------------------------------------
-- Trámites
-- ---------------------------------------------------------------------
create table if not exists public.procedures (
  id                       uuid primary key default gen_random_uuid(),
  clave                    text not null unique,  -- p. ej. factibilidad-comercial
  titulo                   text not null,
  descripcion              text,
  regulation_id            uuid references public.regulations(id) on delete set null,
  autoridad_destinataria   text,
  contacto                 jsonb not null default '{}'::jsonb,
  orden                    integer not null default 0
);

-- Los requisitos y sus condiciones heredan el estado del trámite al que pertenecen.
create table if not exists public.procedure_requirements (
  id              uuid primary key default gen_random_uuid(),
  procedure_id    uuid not null references public.procedures(id) on delete cascade,
  tipo            text not null default 'general' check (tipo in ('general', 'condicional')),
  orden           integer not null default 0,
  texto           text not null,
  texto_original  text,                           -- redacción literal del documento de origen
  document_id     uuid references public.documents(id) on delete set null,
  creado_el       timestamptz not null default now(),
  actualizado_el  timestamptz not null default now(),
  unique (procedure_id, tipo, orden)
);

create table if not exists public.requirement_conditions (
  id              uuid primary key default gen_random_uuid(),
  requirement_id  uuid not null references public.procedure_requirements(id) on delete cascade,
  condicion       text not null,                  -- en qué caso aplica
  detalle         text,                           -- qué hay que presentar en ese caso
  orden           integer not null default 0,
  creado_el       timestamptz not null default now(),
  actualizado_el  timestamptz not null default now(),
  unique (requirement_id, orden)
);

-- ---------------------------------------------------------------------
-- Contenidos institucionales editables
-- ---------------------------------------------------------------------
create table if not exists public.office_information (
  id               uuid primary key default gen_random_uuid(),
  clave            text not null unique,          -- direccion, horarios, telefono, …, migue.*
  valor            jsonb,
  estado           text not null default 'pendiente' check (estado in ('pendiente', 'confirmado')),
  publicado        boolean not null default false,
  fuente           text,
  actualizado_por  uuid references auth.users(id) on delete set null,
  creado_el        timestamptz not null default now(),
  actualizado_el   timestamptz not null default now()
);

create table if not exists public.office_schedules (
  id               uuid primary key default gen_random_uuid(),
  dia_semana       smallint not null check (dia_semana between 0 and 6),  -- 0 = domingo
  abre             time not null,
  cierra           time not null,
  modalidad        text,                          -- p. ej. "Atención al público"
  notas            text,
  estado           text not null default 'pendiente' check (estado in ('pendiente', 'confirmado')),
  publicado        boolean not null default false,
  actualizado_por  uuid references auth.users(id) on delete set null,
  creado_el        timestamptz not null default now(),
  actualizado_el   timestamptz not null default now(),
  check (cierra > abre),
  unique (dia_semana, abre)
);

create table if not exists public.announcements (
  id             uuid primary key default gen_random_uuid(),
  titulo         text not null,
  cuerpo         text not null default '',
  tipo           text not null default 'novedad' check (tipo in ('novedad', 'aviso_atencion', 'feriado')),
  vigente_hasta  timestamptz
);

create table if not exists public.frequently_asked_questions (
  id         uuid primary key default gen_random_uuid(),
  pregunta   text not null,
  respuesta  text not null default '',
  categoria  text,
  orden      integer not null default 0
);

-- ---------------------------------------------------------------------
-- Métricas de uso, asistente y auditoría
-- ---------------------------------------------------------------------
-- No se guarda IP ni dato personal alguno.
create table if not exists public.search_events (
  id             bigint generated always as identity primary key,
  tipo           text not null check (tipo in ('visita', 'busqueda', 'consulta_actividad', 'consulta_distrito', 'descarga', 'migue')),
  consulta       text check (consulta is null or char_length(consulta) <= 200),
  referencia     text check (referencia is null or char_length(referencia) <= 200),
  sin_respuesta  boolean not null default false,
  creado_el      timestamptz not null default now()
);
create index if not exists search_events_tipo_fecha_idx on public.search_events (tipo, creado_el desc);
create index if not exists search_events_fecha_idx on public.search_events (creado_el desc);

create table if not exists public.ai_conversations (
  id               uuid primary key default gen_random_uuid(),
  sesion           text check (sesion is null or char_length(sesion) <= 100),  -- identificador anónimo de la conversación
  pregunta         text not null check (char_length(pregunta) <= 2000),
  respuesta        text check (respuesta is null or char_length(respuesta) <= 20000),
  fuentes          jsonb not null default '[]'::jsonb,   -- referencias citadas (ref de document_chunks)
  sin_respuesta    boolean not null default false,
  modelo           text,
  tokens_entrada   integer,
  tokens_salida    integer,
  duracion_ms      integer,
  creado_el        timestamptz not null default now()
);
create index if not exists ai_conversations_fecha_idx on public.ai_conversations (creado_el desc);
create index if not exists ai_conversations_sesion_idx on public.ai_conversations (sesion);

create table if not exists public.audit_logs (
  id             bigint generated always as identity primary key,
  usuario_id     uuid,                            -- sin FK: el registro sobrevive a la baja del usuario
  usuario_email  text,
  rol            text,
  accion         text not null,                   -- INSERT | UPDATE | DELETE | app:<acción>
  tabla          text,
  registro_id    text,
  antes          jsonb,
  despues        jsonb,
  detalle        jsonb,
  creado_el      timestamptz not null default now()
);
create index if not exists audit_logs_fecha_idx on public.audit_logs (creado_el desc);
create index if not exists audit_logs_tabla_registro_idx on public.audit_logs (tabla, registro_id);
create index if not exists audit_logs_usuario_idx on public.audit_logs (usuario_id);

-- ---------------------------------------------------------------------
-- Columnas comunes
-- ---------------------------------------------------------------------
-- (a) Trazabilidad al original: documento, versión, hoja, diapositiva y artículo.
do $$
declare
  t text;
begin
  foreach t in array array[
    'regulations', 'regulation_versions', 'regulation_articles',
    'districts', 'quadrants', 'streets', 'street_segments', 'map_layers', 'district_geometries',
    'activity_categories', 'activities', 'land_use_columns', 'land_use_sheets', 'land_use_rules',
    'building_rules', 'procedures'
  ] loop
    execute format($f$
      alter table public.%I
        add column if not exists document_id uuid references public.documents(id) on delete set null,
        add column if not exists version_id  uuid references public.regulation_versions(id) on delete set null,
        add column if not exists hoja        integer,
        add column if not exists diapositiva integer,
        add column if not exists articulo    integer
    $f$, t);
    execute format('create index if not exists %I on public.%I (document_id)', t || '_document_idx', t);
  end loop;
end $$;

comment on column public.land_use_rules.hoja is 'Número de hoja de la planilla de usos (n / 63).';
comment on column public.land_use_rules.diapositiva is 'Diapositiva de la presentación original donde figura la celda.';

-- (b) Flujo de publicación y sellos de validación/publicación.
do $$
declare
  t text;
begin
  foreach t in array array[
    'documents', 'document_imports',
    'regulations', 'regulation_versions', 'regulation_articles',
    'districts', 'quadrants', 'streets', 'street_segments', 'map_layers', 'district_geometries',
    'activity_categories', 'activities', 'land_use_columns', 'land_use_sheets', 'land_use_rules',
    'building_rules', 'procedures', 'announcements', 'frequently_asked_questions'
  ] loop
    execute format($f$
      alter table public.%I
        add column if not exists estado          public.estado_contenido not null default 'borrador',
        add column if not exists validado_por    uuid references auth.users(id) on delete set null,
        add column if not exists validado_el     timestamptz,
        add column if not exists publicado_por   uuid references auth.users(id) on delete set null,
        add column if not exists publicado_el    timestamptz,
        add column if not exists creado_por      uuid references auth.users(id) on delete set null,
        add column if not exists actualizado_por uuid references auth.users(id) on delete set null,
        add column if not exists creado_el       timestamptz not null default now(),
        add column if not exists actualizado_el  timestamptz not null default now()
    $f$, t);
    execute format('create index if not exists %I on public.%I (estado)', t || '_estado_idx', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Índices de consulta
-- ---------------------------------------------------------------------
create index if not exists regulation_articles_regulation_idx on public.regulation_articles (regulation_id, numero);
create index if not exists activities_category_idx on public.activities (category_id);
create index if not exists activities_hoja_idx on public.activities (hoja);
create index if not exists land_use_rules_activity_idx on public.land_use_rules (activity_id);
create index if not exists land_use_rules_columna_idx on public.land_use_rules (columna);
create index if not exists land_use_rules_hoja_idx on public.land_use_rules (hoja);
create index if not exists street_segments_street_idx on public.street_segments (street_id);
create index if not exists district_geometries_district_idx on public.district_geometries (district_id);
create index if not exists procedure_requirements_procedure_idx on public.procedure_requirements (procedure_id, tipo, orden);
create index if not exists requirement_conditions_requirement_idx on public.requirement_conditions (requirement_id);
create index if not exists announcements_publicado_idx on public.announcements (estado, publicado_el desc);
create index if not exists faq_orden_idx on public.frequently_asked_questions (estado, orden);
create index if not exists document_pages_document_idx on public.document_pages (document_id, numero);
create index if not exists document_imports_fecha_idx on public.document_imports (creado_el desc);

-- Búsqueda aproximada sin tildes de calles y actividades.
create index if not exists streets_nombre_trgm_idx on public.streets
  using gin (public.f_unaccent(lower(nombre)) extensions.gin_trgm_ops);
create index if not exists activities_nombre_trgm_idx on public.activities
  using gin (public.f_unaccent(lower(nombre)) extensions.gin_trgm_ops);

-- Fragmentos: texto completo (GIN) y semántica (HNSW, distancia coseno).
create index if not exists document_chunks_tsv_idx on public.document_chunks using gin (tsv);
create index if not exists document_chunks_embedding_idx on public.document_chunks
  using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists document_chunks_document_idx on public.document_chunks (document_id);

-- Una importación no puede salir de borrador (salvo para descartarse) sin que el archivo
-- esté cargado y sin que quede constancia de la extracción.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'document_imports_etapas_chk') then
    alter table public.document_imports
      add constraint document_imports_etapas_chk
      check (estado in ('borrador', 'archivado') or (carga_confirmada_el is not null and extraccion_registrada_el is not null));
  end if;
end $$;
