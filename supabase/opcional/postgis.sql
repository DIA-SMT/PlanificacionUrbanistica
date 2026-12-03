-- =====================================================================
-- OPCIONAL · PostGIS y columnas geométricas
-- ---------------------------------------------------------------------
-- NO forma parte de supabase/migrations a propósito: hoy no hay geometrías
-- georreferenciadas (el plano base es un PDF ploteado sin coordenadas).
-- Aplicalo a mano (SQL Editor o psql) el día que la Dirección entregue
-- cartografía georreferenciada. Es idempotente.
-- =====================================================================

create extension if not exists postgis with schema extensions;

-- Geometría de cada distrito (multipolígono, WGS84). Convive con la columna
-- geojson (jsonb) que ya existe, para no perder el dato tal como fue cargado.
alter table public.district_geometries
  add column if not exists geom extensions.geometry(MultiPolygon, 4326);

-- Eje de cada tramo de calle.
alter table public.street_segments
  add column if not exists geom extensions.geometry(MultiLineString, 4326);

-- Extensión de cada cuadrante.
alter table public.quadrants
  add column if not exists geom extensions.geometry(MultiPolygon, 4326);

create index if not exists district_geometries_geom_idx on public.district_geometries using gist (geom);
create index if not exists street_segments_geom_idx     on public.street_segments     using gist (geom);
create index if not exists quadrants_geom_idx           on public.quadrants           using gist (geom);

-- Distrito publicado que contiene un punto (lat/lng). Sólo devuelve geometrías publicadas.
create or replace function public.distrito_en_punto(lat double precision, lng double precision)
returns table (codigo text, nombre text)
language sql
stable
set search_path = public, extensions
as $$
  select d.codigo, d.nombre
  from public.district_geometries g
  join public.districts d on d.id = g.district_id
  where g.estado = 'publicado'
    and d.estado = 'publicado'
    and st_contains(g.geom, st_setsrid(st_makepoint(lng, lat), 4326));
$$;

grant execute on function public.distrito_en_punto(double precision, double precision) to anon, authenticated;
