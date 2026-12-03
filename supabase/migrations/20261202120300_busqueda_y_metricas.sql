-- =====================================================================
-- Portal de Planificación Urbanística — Municipalidad de San Miguel de Tucumán
-- 04 · Búsqueda híbrida para Migue, métricas del panel y resúmenes
-- =====================================================================

set search_path = public, extensions;

-- ---------------------------------------------------------------------
-- buscar_chunks_hibrido
-- ---------------------------------------------------------------------
-- Combina búsqueda de texto completo (español, sin tildes) y búsqueda semántica
-- (pgvector, distancia coseno) con Reciprocal Rank Fusion (k = 60).
--   · consulta_embedding = null → sólo texto.
--   · Por defecto sólo usa fragmentos de documentos PUBLICADOS o VALIDADOS.
--   · incluir_pendientes = true suma borradores y pendientes de revisión, pero sólo
--     si llama el backend con la service role o un usuario con el permiso
--     'contenido.ver_no_publicado' (entornos de prueba). Para el público se ignora.
-- Es security definer a propósito: el asistente puede citar contenido validado que
-- todavía no está publicado en el portal, sin abrir la tabla al rol anon.
drop function if exists public.buscar_chunks_hibrido(text, extensions.vector, integer);

create or replace function public.buscar_chunks_hibrido(
  consulta text,
  consulta_embedding extensions.vector(1536) default null,
  limite integer default 8,
  incluir_pendientes boolean default false
)
returns table (ref text, titulo text, contenido text, metadata jsonb, puntaje double precision)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with parametros as (
    select
      least(greatest(coalesce(limite, 8), 1), 50) as n,
      -- OR entre los términos: una pregunta en lenguaje natural casi nunca matchea con AND.
      case
        when coalesce(btrim(consulta), '') = '' then null
        else nullif(replace(plainto_tsquery('spanish'::regconfig, public.f_unaccent(consulta))::text, '&', '|'), '')::tsquery
      end as q,
      (coalesce(incluir_pendientes, false)
        and (public.es_servicio() or public.tiene_permiso('contenido.ver_no_publicado'))) as con_pendientes
  ),
  visibles as (
    select c.id, c.ref, c.titulo, c.contenido, c.metadata, c.tsv, c.embedding
    from public.document_chunks c
    join public.documents d on d.id = c.document_id
    cross join parametros p
    where d.estado in ('publicado', 'validado')
       or (p.con_pendientes and d.estado in ('borrador', 'pendiente_revision'))
  ),
  textual as (
    select v.id, row_number() over (order by ts_rank_cd(v.tsv, p.q) desc, v.id) as puesto
    from visibles v
    cross join parametros p
    where p.q is not null and v.tsv @@ p.q
    order by ts_rank_cd(v.tsv, p.q) desc, v.id
    limit (select n * 4 from parametros)
  ),
  semantica as (
    select v.id, row_number() over (order by v.embedding <=> consulta_embedding, v.id) as puesto
    from visibles v
    where consulta_embedding is not null and v.embedding is not null
    order by v.embedding <=> consulta_embedding, v.id
    limit (select n * 4 from parametros)
  ),
  fusion as (
    select coalesce(t.id, s.id) as id,
           coalesce(1.0 / (60 + t.puesto), 0.0) + coalesce(1.0 / (60 + s.puesto), 0.0) as puntaje
    from textual t
    full outer join semantica s on s.id = t.id
  )
  select v.ref, v.titulo, v.contenido, v.metadata, f.puntaje::double precision
  from fusion f
  join visibles v on v.id = f.id
  order by f.puntaje desc, v.ref
  limit (select n from parametros);
$$;

comment on function public.buscar_chunks_hibrido(text, extensions.vector, integer, boolean) is
  'Búsqueda híbrida (texto + embeddings) con Reciprocal Rank Fusion sobre document_chunks. Devuelve ref, titulo, contenido, metadata y puntaje.';

revoke all on function public.buscar_chunks_hibrido(text, extensions.vector, integer, boolean) from public;
grant execute on function public.buscar_chunks_hibrido(text, extensions.vector, integer, boolean) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- metricas_panel
-- ---------------------------------------------------------------------
-- Métricas REALES del tablero, calculadas sobre search_events, ai_conversations y las
-- tablas de contenido. Si no hay registros devuelve ceros y listas vacías: el panel
-- muestra el estado vacío, nunca números de ejemplo.
create or replace function public.metricas_panel(p_dias integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_dias integer := least(greatest(coalesce(p_dias, 30), 1), 3650);
  v_desde timestamptz := now() - make_interval(days => least(greatest(coalesce(p_dias, 30), 1), 3650));
  v_migue_conv bigint;
  v_migue jsonb;
  v_res jsonb;
begin
  if not (public.es_servicio() or public.tiene_permiso('metricas.ver')) then
    raise exception 'No tenés permiso para ver las métricas.' using errcode = '42501';
  end if;

  -- Migue: si el asistente guarda las conversaciones, esa es la fuente; si sólo
  -- registra eventos (search_events.tipo = 'migue'), se usan los eventos.
  select count(*) into v_migue_conv from public.ai_conversations c where c.creado_el >= v_desde;

  if v_migue_conv > 0 then
    select jsonb_build_object(
      'origen', 'ai_conversations',
      'total', v_migue_conv,
      'sin_respuesta_total', (select count(*) from public.ai_conversations c where c.creado_el >= v_desde and c.sin_respuesta),
      'frecuentes', coalesce((
        select jsonb_agg(to_jsonb(x)) from (
          select min(btrim(c.pregunta)) as pregunta, count(*) as total
          from public.ai_conversations c
          where c.creado_el >= v_desde and btrim(c.pregunta) <> ''
          group by lower(public.f_unaccent(btrim(c.pregunta)))
          order by count(*) desc, min(btrim(c.pregunta))
          limit 8
        ) x), '[]'::jsonb),
      'sin_respuesta', coalesce((
        select jsonb_agg(to_jsonb(x)) from (
          select min(btrim(c.pregunta)) as pregunta, count(*) as total, max(c.creado_el) as ultima
          from public.ai_conversations c
          where c.creado_el >= v_desde and c.sin_respuesta and btrim(c.pregunta) <> ''
          group by lower(public.f_unaccent(btrim(c.pregunta)))
          order by max(c.creado_el) desc
          limit 10
        ) x), '[]'::jsonb)
    ) into v_migue;
  else
    select jsonb_build_object(
      'origen', 'search_events',
      'total', (select count(*) from public.search_events e where e.tipo = 'migue' and e.creado_el >= v_desde),
      'sin_respuesta_total', (select count(*) from public.search_events e where e.tipo = 'migue' and e.creado_el >= v_desde and e.sin_respuesta),
      'frecuentes', coalesce((
        select jsonb_agg(to_jsonb(x)) from (
          select min(btrim(e.consulta)) as pregunta, count(*) as total
          from public.search_events e
          where e.tipo = 'migue' and e.creado_el >= v_desde and coalesce(btrim(e.consulta), '') <> ''
          group by lower(public.f_unaccent(btrim(e.consulta)))
          order by count(*) desc, min(btrim(e.consulta))
          limit 8
        ) x), '[]'::jsonb),
      'sin_respuesta', coalesce((
        select jsonb_agg(to_jsonb(x)) from (
          select min(btrim(e.consulta)) as pregunta, count(*) as total, max(e.creado_el) as ultima
          from public.search_events e
          where e.tipo = 'migue' and e.creado_el >= v_desde and e.sin_respuesta and coalesce(btrim(e.consulta), '') <> ''
          group by lower(public.f_unaccent(btrim(e.consulta)))
          order by max(e.creado_el) desc
          limit 10
        ) x), '[]'::jsonb)
    ) into v_migue;
  end if;

  select jsonb_build_object(
    'dias', v_dias,
    'desde', v_desde,
    'primer_evento', (select min(e.creado_el) from public.search_events e),
    'visitas', (select count(*) from public.search_events e where e.tipo = 'visita' and e.creado_el >= v_desde),
    'consultas', (select count(*) from public.search_events e where e.tipo in ('busqueda', 'consulta_actividad', 'consulta_distrito') and e.creado_el >= v_desde),
    'descargas', (select count(*) from public.search_events e where e.tipo = 'descarga' and e.creado_el >= v_desde),
    'busquedas_top', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select min(btrim(e.consulta)) as consulta, count(*) as total, count(*) filter (where e.sin_respuesta) as sin_resultados
        from public.search_events e
        where e.tipo = 'busqueda' and e.creado_el >= v_desde and coalesce(btrim(e.consulta), '') <> ''
        group by lower(public.f_unaccent(btrim(e.consulta)))
        order by count(*) desc, min(btrim(e.consulta))
        limit 8
      ) x), '[]'::jsonb),
    'actividades_top', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select e.referencia, max(a.nombre) as nombre, count(*) as total
        from public.search_events e
        left join public.activities a on a.clave = e.referencia
        where e.tipo = 'consulta_actividad' and e.creado_el >= v_desde and e.referencia is not null
        group by e.referencia
        order by count(*) desc, e.referencia
        limit 8
      ) x), '[]'::jsonb),
    'distritos_top', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select e.referencia, max(d.nombre) as nombre, count(*) as total
        from public.search_events e
        left join public.districts d on lower(d.codigo) = lower(e.referencia)
        where e.tipo = 'consulta_distrito' and e.creado_el >= v_desde and e.referencia is not null
        group by e.referencia
        order by count(*) desc, e.referencia
        limit 8
      ) x), '[]'::jsonb),
    'documentos_top', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select e.referencia, max(d.titulo) as nombre, count(*) as total
        from public.search_events e
        left join public.documents d on d.clave = e.referencia
        where e.tipo = 'descarga' and e.creado_el >= v_desde and e.referencia is not null
        group by e.referencia
        order by count(*) desc, e.referencia
        limit 8
      ) x), '[]'::jsonb),
    'migue', v_migue,
    -- Pendientes de validación (estado actual, no depende del período).
    'importaciones_en_curso', (select count(*) from public.document_imports i where i.estado in ('borrador', 'pendiente_revision')),
    'pendientes', jsonb_build_object(
      'documentos', (select count(*) from public.documents t where t.estado = 'pendiente_revision'),
      'distritos', (select count(*) from public.districts t where t.estado = 'pendiente_revision'),
      'usos', (select count(*) from public.land_use_sheets t where t.estado = 'pendiente_revision'),
      'edificacion', (select count(*) from public.building_rules t where t.estado = 'pendiente_revision'),
      'nomenclador', (select count(*) from public.streets t where t.estado = 'pendiente_revision'),
      'normas', (select count(*) from public.regulations t where t.estado = 'pendiente_revision' and t.tipo <> 'circular'),
      'articulos', (select count(*) from public.regulation_articles t where t.estado = 'pendiente_revision'),
      'circulares', (select count(*) from public.regulations t where t.estado = 'pendiente_revision' and t.tipo = 'circular'),
      'planos', (select count(*) from public.quadrants t where t.estado = 'pendiente_revision'),
      'capas', (select count(*) from public.map_layers t where t.estado = 'pendiente_revision')
    )
  ) into v_res;

  return v_res;
end;
$$;

revoke all on function public.metricas_panel(integer) from public;
grant execute on function public.metricas_panel(integer) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- resumen_estados
-- ---------------------------------------------------------------------
-- Cantidad de registros por tipo de contenido y estado, para la vista
-- "Revisión y publicación". Las claves de "tipo" son las que usa el panel.
create or replace function public.resumen_estados()
returns table (tipo text, estado public.estado_contenido, total bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.es_servicio() or public.tiene_permiso('contenido.ver_no_publicado')) then
    raise exception 'No tenés permiso para ver contenido no publicado.' using errcode = '42501';
  end if;

  return query
    select 'documentos'::text, t.estado, count(*) from public.documents t group by t.estado
    union all select 'distritos'::text, t.estado, count(*) from public.districts t group by t.estado
    union all select 'usos'::text, t.estado, count(*) from public.land_use_sheets t group by t.estado
    union all select 'edificacion'::text, t.estado, count(*) from public.building_rules t group by t.estado
    union all select 'nomenclador'::text, t.estado, count(*) from public.streets t group by t.estado
    union all select 'normas'::text, t.estado, count(*) from public.regulations t where t.tipo <> 'circular' group by t.estado
    union all select 'articulos'::text, t.estado, count(*) from public.regulation_articles t group by t.estado
    union all select 'circulares'::text, t.estado, count(*) from public.regulations t where t.tipo = 'circular' group by t.estado
    union all select 'planos'::text, t.estado, count(*) from public.quadrants t group by t.estado
    union all select 'capas'::text, t.estado, count(*) from public.map_layers t group by t.estado;
end;
$$;

revoke all on function public.resumen_estados() from public;
grant execute on function public.resumen_estados() to authenticated, service_role;
