-- =====================================================================
-- Portal de Planificación Urbanística — Municipalidad de San Miguel de Tucumán
-- 01 · Extensiones
-- ---------------------------------------------------------------------
-- En Supabase las extensiones viven en el esquema "extensions".
-- PostGIS NO se instala acá: está en supabase/opcional/postgis.sql y se
-- aplica recién cuando existan geometrías georreferenciadas.
-- =====================================================================

create schema if not exists extensions;

create extension if not exists pgcrypto with schema extensions; -- gen_random_uuid(), digest()
create extension if not exists vector   with schema extensions; -- pgvector: embeddings de document_chunks
create extension if not exists unaccent with schema extensions; -- búsqueda sin tildes
create extension if not exists pg_trgm  with schema extensions; -- similitud para calles y actividades

-- unaccent() no es IMMUTABLE, así que no puede usarse en columnas generadas ni en
-- índices. Este envoltorio fija el diccionario y sí puede declararse inmutable.
create or replace function public.f_unaccent(texto text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, texto);
$$;

comment on function public.f_unaccent(text) is
  'Quita tildes y diacríticos. Versión inmutable de unaccent() para columnas generadas e índices.';
