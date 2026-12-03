-- =====================================================================
-- Portal de Planificación Urbanística — Municipalidad de San Miguel de Tucumán
-- 03 · Seguridad: roles y permisos, flujo de publicación, auditoría y RLS
-- ---------------------------------------------------------------------
-- La matriz rol → permisos y la tabla de transiciones de este archivo
-- deben coincidir con src/lib/auth/permisos.ts (lo verifica
-- tests/permisos.test.ts leyendo los bloques marcados con "inicio/fin").
-- =====================================================================

set search_path = public, extensions;

-- ---------------------------------------------------------------------
-- Seed de roles y permisos (idempotente)
-- ---------------------------------------------------------------------
insert into public.roles (clave, nombre, descripcion, orden) values
  ('superadministrador',      'Superadministrador',            'Acceso total. Es el único que puede asignar o quitar el rol de superadministrador.', 1),
  ('administrador_direccion', 'Administrador de la Dirección', 'Publica normativa y cartografía, confirma datos institucionales y gestiona usuarios.', 2),
  ('editor_contenidos',       'Editor de contenidos',          'Carga y corrige contenidos, importa documentos y los envía a revisión. No valida ni publica.', 3),
  ('revisor_tecnico',         'Revisor técnico',               'Valida el contenido pendiente de revisión o lo devuelve a borrador. No publica.', 4),
  ('consulta_interna',        'Consulta interna',              'Sólo lectura: ve el panel, las métricas y el contenido todavía no publicado.', 5)
on conflict (clave) do update set nombre = excluded.nombre, descripcion = excluded.descripcion, orden = excluded.orden;

insert into public.permissions (clave, descripcion) values
  ('panel.ver',                            'Entrar al panel de administración'),
  ('metricas.ver',                         'Ver las métricas de uso del portal'),
  ('contenido.ver_no_publicado',           'Ver contenido que todavía no está publicado'),
  ('normativa.editar',                     'Crear y editar normativa, usos, edificación y nomenclador, y enviarlos a revisión'),
  ('normativa.revisar',                    'Validar normativa o devolverla a borrador'),
  ('normativa.publicar',                   'Publicar, retirar y archivar normativa'),
  ('cartografia.editar',                   'Crear y editar capas y planos, y enviarlos a revisión'),
  ('cartografia.revisar',                  'Validar cartografía o devolverla a borrador'),
  ('cartografia.publicar',                 'Publicar, retirar y archivar cartografía'),
  ('contenidos.editar',                    'Crear y editar novedades, preguntas frecuentes y trámites, y enviarlos a revisión'),
  ('contenidos.revisar',                   'Validar novedades, preguntas frecuentes y trámites'),
  ('contenidos.publicar',                  'Publicar, retirar y archivar novedades, preguntas frecuentes y trámites'),
  ('documentos.importar',                  'Subir documentos originales e iniciar una importación'),
  ('institucional.editar',                 'Editar y confirmar datos institucionales y horarios de atención'),
  ('migue.configurar',                     'Configurar el asistente Migue'),
  ('usuarios.gestionar',                   'Dar de alta usuarios, asignar roles y activar o desactivar cuentas'),
  ('usuarios.asignar_superadministrador',  'Asignar o quitar el rol de superadministrador'),
  ('auditoria.ver',                        'Ver el registro de auditoría')
on conflict (clave) do update set descripcion = excluded.descripcion;

-- La matriz se reescribe completa en cada aplicación: la fuente de verdad es este archivo.
delete from public.role_permissions;

insert into public.role_permissions (rol, permiso) values
  -- matriz:inicio
  ('superadministrador', 'panel.ver'),
  ('superadministrador', 'metricas.ver'),
  ('superadministrador', 'contenido.ver_no_publicado'),
  ('superadministrador', 'normativa.editar'),
  ('superadministrador', 'normativa.revisar'),
  ('superadministrador', 'normativa.publicar'),
  ('superadministrador', 'cartografia.editar'),
  ('superadministrador', 'cartografia.revisar'),
  ('superadministrador', 'cartografia.publicar'),
  ('superadministrador', 'contenidos.editar'),
  ('superadministrador', 'contenidos.revisar'),
  ('superadministrador', 'contenidos.publicar'),
  ('superadministrador', 'documentos.importar'),
  ('superadministrador', 'institucional.editar'),
  ('superadministrador', 'migue.configurar'),
  ('superadministrador', 'usuarios.gestionar'),
  ('superadministrador', 'usuarios.asignar_superadministrador'),
  ('superadministrador', 'auditoria.ver'),
  ('administrador_direccion', 'panel.ver'),
  ('administrador_direccion', 'metricas.ver'),
  ('administrador_direccion', 'contenido.ver_no_publicado'),
  ('administrador_direccion', 'normativa.editar'),
  ('administrador_direccion', 'normativa.revisar'),
  ('administrador_direccion', 'normativa.publicar'),
  ('administrador_direccion', 'cartografia.editar'),
  ('administrador_direccion', 'cartografia.revisar'),
  ('administrador_direccion', 'cartografia.publicar'),
  ('administrador_direccion', 'contenidos.editar'),
  ('administrador_direccion', 'contenidos.revisar'),
  ('administrador_direccion', 'contenidos.publicar'),
  ('administrador_direccion', 'documentos.importar'),
  ('administrador_direccion', 'institucional.editar'),
  ('administrador_direccion', 'migue.configurar'),
  ('administrador_direccion', 'usuarios.gestionar'),
  ('administrador_direccion', 'auditoria.ver'),
  ('editor_contenidos', 'panel.ver'),
  ('editor_contenidos', 'metricas.ver'),
  ('editor_contenidos', 'contenido.ver_no_publicado'),
  ('editor_contenidos', 'normativa.editar'),
  ('editor_contenidos', 'cartografia.editar'),
  ('editor_contenidos', 'contenidos.editar'),
  ('editor_contenidos', 'documentos.importar'),
  ('revisor_tecnico', 'panel.ver'),
  ('revisor_tecnico', 'metricas.ver'),
  ('revisor_tecnico', 'contenido.ver_no_publicado'),
  ('revisor_tecnico', 'normativa.revisar'),
  ('revisor_tecnico', 'cartografia.revisar'),
  ('revisor_tecnico', 'contenidos.revisar'),
  ('revisor_tecnico', 'auditoria.ver'),
  ('consulta_interna', 'panel.ver'),
  ('consulta_interna', 'metricas.ver'),
  ('consulta_interna', 'contenido.ver_no_publicado')
  -- matriz:fin
;

-- ---------------------------------------------------------------------
-- Funciones de autorización
-- ---------------------------------------------------------------------

-- ¿La sentencia la ejecuta el backend con la service role (o una migración / el SQL Editor)?
-- Los roles "anon" y "authenticated" nunca cuentan como servicio.
create or replace function public.es_servicio()
returns boolean
language sql
stable
set search_path = ''
as $$
  select auth.uid() is null
     and coalesce(
           nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
           nullif(current_setting('request.jwt.claim.role', true), ''),
           'service_role'
         ) not in ('anon', 'authenticated');
$$;

-- Rol del usuario autenticado (null si no hay sesión, no tiene rol o está desactivado).
create or replace function public.rol_actual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.rol
  from public.profiles p
  where p.id = (select auth.uid()) and p.activo;
$$;

-- ¿El usuario autenticado tiene el permiso?
create or replace function public.tiene_permiso(permiso text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.role_permissions rp on rp.rol = p.rol
    where p.id = (select auth.uid())
      and p.activo
      and rp.permiso = tiene_permiso.permiso
  );
$$;

-- ¿El usuario autenticado puede pasar un contenido de la familia dada de un estado a otro?
-- familia: normativa | cartografia | contenidos
create or replace function public.transicion_permitida(familia text, de public.estado_contenido, a public.estado_contenido)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from (values
      -- transiciones:inicio
      ('borrador', 'pendiente_revision', 'editar'),
      ('borrador', 'archivado', 'editar'),
      ('pendiente_revision', 'validado', 'revisar'),
      ('pendiente_revision', 'borrador', 'revisar'),
      ('validado', 'publicado', 'publicar'),
      ('validado', 'pendiente_revision', 'revisar'),
      ('validado', 'archivado', 'publicar'),
      ('publicado', 'validado', 'publicar'),
      ('publicado', 'archivado', 'publicar'),
      ('archivado', 'borrador', 'publicar')
      -- transiciones:fin
    ) as t (de, a, requiere)
    where t.de = transicion_permitida.de::text
      and t.a = transicion_permitida.a::text
      and public.tiene_permiso(transicion_permitida.familia || '.' || t.requiere)
  );
$$;

revoke all on function public.es_servicio() from public;
revoke all on function public.rol_actual() from public;
revoke all on function public.tiene_permiso(text) from public;
revoke all on function public.transicion_permitida(text, public.estado_contenido, public.estado_contenido) from public;
grant execute on function public.es_servicio() to anon, authenticated, service_role;
grant execute on function public.rol_actual() to anon, authenticated, service_role;
grant execute on function public.tiene_permiso(text) to anon, authenticated, service_role;
grant execute on function public.transicion_permitida(text, public.estado_contenido, public.estado_contenido) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Perfiles: alta automática y protección de rol
-- ---------------------------------------------------------------------
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, nombre)
  values (new.id, new.email, nullif(new.raw_user_meta_data ->> 'nombre', ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists crear_perfil_al_registrar on auth.users;
create trigger crear_perfil_al_registrar
  after insert or update of email on auth.users
  for each row execute function public.crear_perfil();

-- Perfiles de usuarios que ya existían antes de esta migración.
insert into public.profiles (id, email)
select u.id, u.email from auth.users u
on conflict (id) do nothing;

-- Nadie se asigna rol a sí mismo; sólo quien gestiona usuarios cambia rol/activo;
-- sólo un superadministrador otorga o quita "superadministrador".
create or replace function public.proteger_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_el := now();
  if public.es_servicio() then
    return new;
  end if;

  new.id := old.id;
  new.email := old.email;
  new.creado_el := old.creado_el;

  if new.rol is distinct from old.rol or new.activo is distinct from old.activo then
    if not public.tiene_permiso('usuarios.gestionar') then
      raise exception 'No tenés permiso para cambiar roles ni activar o desactivar usuarios.' using errcode = '42501';
    end if;
    if old.id = (select auth.uid()) then
      raise exception 'No podés cambiar tu propio rol ni desactivar tu propia cuenta.' using errcode = '42501';
    end if;
    if (old.rol = 'superadministrador' or new.rol = 'superadministrador')
       and not public.tiene_permiso('usuarios.asignar_superadministrador') then
      raise exception 'Sólo un superadministrador puede asignar, quitar o desactivar a un superadministrador.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_perfil on public.profiles;
create trigger proteger_perfil
  before update on public.profiles
  for each row execute function public.proteger_perfil();

-- ---------------------------------------------------------------------
-- Flujo de publicación (trigger genérico)
-- ---------------------------------------------------------------------
-- TG_ARGV[0] = familia de contenido (normativa | cartografia | contenidos).
-- · Altas: siempre en borrador y con permiso de edición.
-- · Cambios de estado: sólo las transiciones de transicion_permitida().
-- · Lo validado, publicado o archivado sólo lo modifica quien puede publicar.
-- · Los sellos (validado_por/el, publicado_por/el) los pone la base, no el cliente.
-- La service role (seed, tareas de backend) no pasa por estos controles.
create or replace function public.controlar_flujo()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  fam text := tg_argv[0];
  uid uuid := (select auth.uid());
begin
  new.actualizado_el := now();

  if tg_op = 'INSERT' then
    if new.creado_el is null then
      new.creado_el := now();
    end if;
    if public.es_servicio() then
      return new;
    end if;
    if new.estado <> 'borrador' then
      raise exception 'Todo contenido nuevo se crea como borrador.' using errcode = '42501';
    end if;
    if not (public.tiene_permiso(fam || '.editar') or public.tiene_permiso(fam || '.publicar')) then
      raise exception 'No tenés permiso para crear este contenido.' using errcode = '42501';
    end if;
    new.creado_por := uid;
    new.actualizado_por := uid;
    new.validado_por := null;
    new.validado_el := null;
    new.publicado_por := null;
    if tg_table_name <> 'announcements' then
      new.publicado_el := null;
    end if;
    return new;
  end if;

  -- UPDATE
  if public.es_servicio() then
    if new.estado is distinct from old.estado then
      if new.estado = 'validado' and new.validado_el is null then
        new.validado_el := now();
      elsif new.estado = 'publicado' and new.publicado_el is null then
        new.publicado_el := now();
      end if;
    end if;
    return new;
  end if;

  new.creado_por := old.creado_por;
  new.creado_el := old.creado_el;
  new.actualizado_por := uid;

  if new.estado is distinct from old.estado then
    if not public.transicion_permitida(fam, old.estado, new.estado) then
      raise exception 'Transición no permitida para tu rol: de "%" a "%".', old.estado, new.estado using errcode = '42501';
    end if;

    if new.estado = 'validado' and old.estado = 'pendiente_revision' then
      new.validado_por := uid;
      new.validado_el := now();
      new.publicado_por := old.publicado_por;
    elsif new.estado = 'publicado' then
      new.validado_por := old.validado_por;
      new.validado_el := old.validado_el;
      new.publicado_por := uid;
      -- Si el cliente no eligió una fecha de publicación, se sella con la actual.
      -- (Las novedades conservan la fecha que eligió quien las redactó.)
      if new.publicado_el is null or (tg_table_name <> 'announcements' and new.publicado_el is not distinct from old.publicado_el) then
        new.publicado_el := now();
      end if;
    elsif new.estado = 'validado' and old.estado = 'publicado' then
      -- Retiro de publicación: conserva la validación.
      new.validado_por := old.validado_por;
      new.validado_el := old.validado_el;
      new.publicado_por := null;
      if tg_table_name <> 'announcements' then
        new.publicado_el := null;
      end if;
    elsif new.estado in ('borrador', 'pendiente_revision') then
      -- Vuelve a revisión: hay que validarlo de nuevo.
      new.validado_por := null;
      new.validado_el := null;
      new.publicado_por := null;
      if tg_table_name <> 'announcements' then
        new.publicado_el := null;
      end if;
    else
      -- Archivado: conserva los sellos como historia.
      new.validado_por := old.validado_por;
      new.validado_el := old.validado_el;
      new.publicado_por := old.publicado_por;
      new.publicado_el := old.publicado_el;
    end if;
    return new;
  end if;

  -- Edición de contenido sin cambio de estado.
  new.validado_por := old.validado_por;
  new.validado_el := old.validado_el;
  new.publicado_por := old.publicado_por;

  if old.estado in ('validado', 'publicado', 'archivado') then
    if not public.tiene_permiso(fam || '.publicar') then
      raise exception 'El contenido validado, publicado o archivado sólo puede modificarlo quien tiene permiso de publicación.' using errcode = '42501';
    end if;
  else
    new.publicado_el := case when tg_table_name = 'announcements' then new.publicado_el else old.publicado_el end;
    if old.estado = 'pendiente_revision' then
      if not (public.tiene_permiso(fam || '.editar') or public.tiene_permiso(fam || '.revisar') or public.tiene_permiso(fam || '.publicar')) then
        raise exception 'No tenés permiso para modificar este contenido.' using errcode = '42501';
      end if;
    elsif not (public.tiene_permiso(fam || '.editar') or public.tiene_permiso(fam || '.publicar')) then
      raise exception 'No tenés permiso para modificar este contenido.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Marca de actualización para las tablas sin flujo de publicación.
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_el := now();
  return new;
end;
$$;

create or replace function public.tocar_actualizado_por()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_el := now();
  if not public.es_servicio() then
    new.actualizado_por := (select auth.uid());
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Auditoría (trigger genérico)
-- ---------------------------------------------------------------------
-- Registra quién, sobre qué tabla y registro, qué acción y el antes/después.
-- En las modificaciones guarda sólo los campos que cambiaron.
-- Sólo audita acciones de personas (auth.uid() presente). Lo que hace el backend
-- con la service role se registra explícitamente (ver registrar_auditoria y el seed),
-- para que una carga masiva no genere miles de filas de ruido.
create or replace function public.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_antes jsonb;
  v_despues jsonb;
  v_fila jsonb;
  v_email text;
  v_rol text;
begin
  if uid is null then
    return null;
  end if;

  if tg_op = 'INSERT' then
    v_fila := to_jsonb(new);
    v_despues := v_fila - 'embedding' - 'tsv';
  elsif tg_op = 'DELETE' then
    v_fila := to_jsonb(old);
    v_antes := v_fila - 'embedding' - 'tsv';
  else
    v_fila := to_jsonb(new);
    select jsonb_object_agg(n.key, n.value), jsonb_object_agg(n.key, o.value)
      into v_despues, v_antes
    from jsonb_each(to_jsonb(new)) as n
    left join jsonb_each(to_jsonb(old)) as o on o.key = n.key
    where n.value is distinct from o.value
      and n.key not in ('actualizado_el', 'actualizado_por', 'embedding', 'tsv');
    if v_despues is null then
      return null; -- no cambió nada relevante
    end if;
  end if;

  select p.email, p.rol into v_email, v_rol from public.profiles p where p.id = uid;

  insert into public.audit_logs (usuario_id, usuario_email, rol, accion, tabla, registro_id, antes, despues)
  values (uid, v_email, v_rol, tg_op, tg_table_name, coalesce(v_fila ->> 'id', v_fila ->> 'clave'), v_antes, v_despues);
  return null;
end;
$$;

-- Registro explícito de acciones que no son un cambio de fila (ingresos, cargas de archivos,
-- altas de usuarios, corridas del seed). El nombre de la acción siempre queda con prefijo "app:".
create or replace function public.registrar_auditoria(p_accion text, p_tabla text default null, p_registro_id text default null, p_detalle jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_email text;
  v_rol text;
begin
  if uid is null and not public.es_servicio() then
    raise exception 'Hay que iniciar sesión.' using errcode = '42501';
  end if;
  if uid is not null then
    select p.email, p.rol into v_email, v_rol from public.profiles p where p.id = uid;
  end if;
  insert into public.audit_logs (usuario_id, usuario_email, rol, accion, tabla, registro_id, detalle)
  values (uid, coalesce(v_email, case when uid is null then 'servicio' end), v_rol,
          'app:' || left(regexp_replace(coalesce(p_accion, ''), '^app:', ''), 80),
          left(p_tabla, 80), left(p_registro_id, 200), p_detalle);
end;
$$;

revoke all on function public.registrar_auditoria(text, text, text, jsonb) from public;
grant execute on function public.registrar_auditoria(text, text, text, jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Triggers y RLS por familia de contenido
-- ---------------------------------------------------------------------
-- Lectura: anon y usuarios sin permiso sólo ven lo PUBLICADO.
-- Escritura: usuarios autenticados con algún permiso de la familia; el detalle
-- (qué transición, en qué estado) lo resuelve controlar_flujo().
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('documents', 'normativa'),
      ('document_imports', 'normativa'),
      ('regulations', 'normativa'),
      ('regulation_versions', 'normativa'),
      ('regulation_articles', 'normativa'),
      ('districts', 'normativa'),
      ('streets', 'normativa'),
      ('street_segments', 'normativa'),
      ('activity_categories', 'normativa'),
      ('activities', 'normativa'),
      ('land_use_columns', 'normativa'),
      ('land_use_sheets', 'normativa'),
      ('land_use_rules', 'normativa'),
      ('building_rules', 'normativa'),
      ('quadrants', 'cartografia'),
      ('map_layers', 'cartografia'),
      ('district_geometries', 'cartografia'),
      ('procedures', 'contenidos'),
      ('announcements', 'contenidos'),
      ('frequently_asked_questions', 'contenidos')
    ) as t (tabla, familia)
  loop
    execute format('alter table public.%I enable row level security', r.tabla);

    execute format('drop trigger if exists controlar_flujo on public.%I', r.tabla);
    execute format('create trigger controlar_flujo before insert or update on public.%I for each row execute function public.controlar_flujo(%L)', r.tabla, r.familia);
    execute format('drop trigger if exists auditar on public.%I', r.tabla);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.auditar()', r.tabla);

    execute format('drop policy if exists lectura on public.%I', r.tabla);
    execute format('drop policy if exists alta on public.%I', r.tabla);
    execute format('drop policy if exists modificacion on public.%I', r.tabla);
    execute format('drop policy if exists baja on public.%I', r.tabla);

    if r.tabla = 'document_imports' then
      -- Las importaciones nunca son públicas.
      execute format($p$create policy lectura on public.%I for select to authenticated
        using ((select public.tiene_permiso('contenido.ver_no_publicado')))$p$, r.tabla);
      execute format($p$create policy alta on public.%I for insert to authenticated
        with check ((select public.tiene_permiso('documentos.importar')))$p$, r.tabla);
    else
      execute format($p$create policy lectura on public.%I for select to anon, authenticated
        using (estado = 'publicado' or (select public.tiene_permiso('contenido.ver_no_publicado')))$p$, r.tabla);
      execute format($p$create policy alta on public.%I for insert to authenticated
        with check ((select public.tiene_permiso(%L)) or (select public.tiene_permiso(%L)))$p$,
        r.tabla, r.familia || '.editar', r.familia || '.publicar');
    end if;

    execute format($p$create policy modificacion on public.%I for update to authenticated
      using ((select public.tiene_permiso(%L)) or (select public.tiene_permiso(%L)) or (select public.tiene_permiso(%L)))
      with check ((select public.tiene_permiso(%L)) or (select public.tiene_permiso(%L)) or (select public.tiene_permiso(%L)))$p$,
      r.tabla,
      r.familia || '.editar', r.familia || '.revisar', r.familia || '.publicar',
      r.familia || '.editar', r.familia || '.revisar', r.familia || '.publicar');

    -- Borrar: un editor sólo sus borradores; el resto, quien puede publicar.
    execute format($p$create policy baja on public.%I for delete to authenticated
      using ((estado = 'borrador' and (select public.tiene_permiso(%L))) or (select public.tiene_permiso(%L)))$p$,
      r.tabla, r.familia || '.editar', r.familia || '.publicar');

    execute format('revoke all on public.%I from anon, authenticated', r.tabla);
    execute format('grant select, insert, update, delete on public.%I to authenticated', r.tabla);
    if r.tabla <> 'document_imports' then
      execute format('grant select on public.%I to anon', r.tabla);
    end if;
    execute format('grant all on public.%I to service_role', r.tabla);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Tablas hijas sin estado propio (heredan la visibilidad del padre)
-- ---------------------------------------------------------------------

-- procedure_requirements / requirement_conditions → procedures
alter table public.procedure_requirements enable row level security;
alter table public.requirement_conditions enable row level security;

-- ¿Se puede modificar el contenido del trámite? (según el estado del trámite)
create or replace function public.puede_editar_tramite(p_procedure_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.procedures pr
    where pr.id = p_procedure_id
      and (
        public.tiene_permiso('contenidos.publicar')
        or (pr.estado in ('borrador', 'pendiente_revision') and public.tiene_permiso('contenidos.editar'))
      )
  );
$$;
revoke all on function public.puede_editar_tramite(uuid) from public;
grant execute on function public.puede_editar_tramite(uuid) to authenticated, service_role;

drop policy if exists lectura on public.procedure_requirements;
create policy lectura on public.procedure_requirements for select to anon, authenticated
  using (exists (select 1 from public.procedures pr where pr.id = procedure_id
                 and (pr.estado = 'publicado' or (select public.tiene_permiso('contenido.ver_no_publicado')))));
drop policy if exists escritura on public.procedure_requirements;
create policy escritura on public.procedure_requirements for all to authenticated
  using (public.puede_editar_tramite(procedure_id))
  with check (public.puede_editar_tramite(procedure_id));

drop policy if exists lectura on public.requirement_conditions;
create policy lectura on public.requirement_conditions for select to anon, authenticated
  using (exists (select 1 from public.procedure_requirements rq join public.procedures pr on pr.id = rq.procedure_id
                 where rq.id = requirement_id
                   and (pr.estado = 'publicado' or (select public.tiene_permiso('contenido.ver_no_publicado')))));
drop policy if exists escritura on public.requirement_conditions;
create policy escritura on public.requirement_conditions for all to authenticated
  using (exists (select 1 from public.procedure_requirements rq where rq.id = requirement_id and public.puede_editar_tramite(rq.procedure_id)))
  with check (exists (select 1 from public.procedure_requirements rq where rq.id = requirement_id and public.puede_editar_tramite(rq.procedure_id)));

-- document_pages / document_chunks → documents
alter table public.document_pages enable row level security;
alter table public.document_chunks enable row level security;

drop policy if exists lectura on public.document_pages;
create policy lectura on public.document_pages for select to anon, authenticated
  using (exists (select 1 from public.documents d where d.id = document_id
                 and (d.estado = 'publicado' or (select public.tiene_permiso('contenido.ver_no_publicado')))));
drop policy if exists escritura on public.document_pages;
create policy escritura on public.document_pages for all to authenticated
  using ((select public.tiene_permiso('normativa.editar')) or (select public.tiene_permiso('normativa.publicar')))
  with check ((select public.tiene_permiso('normativa.editar')) or (select public.tiene_permiso('normativa.publicar')));

drop policy if exists lectura on public.document_chunks;
create policy lectura on public.document_chunks for select to anon, authenticated
  using (exists (select 1 from public.documents d where d.id = document_id
                 and (d.estado = 'publicado' or (select public.tiene_permiso('contenido.ver_no_publicado')))));
drop policy if exists escritura on public.document_chunks;
create policy escritura on public.document_chunks for all to authenticated
  using ((select public.tiene_permiso('normativa.editar')) or (select public.tiene_permiso('normativa.publicar')))
  with check ((select public.tiene_permiso('normativa.editar')) or (select public.tiene_permiso('normativa.publicar')));

-- ---------------------------------------------------------------------
-- Datos institucionales y horarios
-- ---------------------------------------------------------------------
alter table public.office_information enable row level security;
alter table public.office_schedules enable row level security;

drop policy if exists lectura on public.office_information;
create policy lectura on public.office_information for select to anon, authenticated
  using (publicado or (select public.tiene_permiso('contenido.ver_no_publicado')));
-- Las claves migue.* son la configuración del asistente y tienen su propio permiso.
drop policy if exists escritura on public.office_information;
create policy escritura on public.office_information for all to authenticated
  using ((clave like 'migue.%' and (select public.tiene_permiso('migue.configurar')))
      or (clave not like 'migue.%' and (select public.tiene_permiso('institucional.editar'))))
  with check ((clave like 'migue.%' and (select public.tiene_permiso('migue.configurar')))
      or (clave not like 'migue.%' and (select public.tiene_permiso('institucional.editar'))));

drop policy if exists lectura on public.office_schedules;
create policy lectura on public.office_schedules for select to anon, authenticated
  using (publicado or (select public.tiene_permiso('contenido.ver_no_publicado')));
drop policy if exists escritura on public.office_schedules;
create policy escritura on public.office_schedules for all to authenticated
  using ((select public.tiene_permiso('institucional.editar')))
  with check ((select public.tiene_permiso('institucional.editar')));

-- ---------------------------------------------------------------------
-- Roles, permisos y perfiles
-- ---------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.profiles enable row level security;

-- La matriz es de sólo lectura para la aplicación: se cambia por migración.
drop policy if exists lectura on public.roles;
create policy lectura on public.roles for select to authenticated using (true);
drop policy if exists lectura on public.permissions;
create policy lectura on public.permissions for select to authenticated using (true);
drop policy if exists lectura on public.role_permissions;
create policy lectura on public.role_permissions for select to authenticated using (true);

drop policy if exists lectura on public.profiles;
create policy lectura on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.tiene_permiso('usuarios.gestionar')));
-- Cada persona edita su nombre; rol y activo los cuida el trigger proteger_perfil.
drop policy if exists modificacion on public.profiles;
create policy modificacion on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.tiene_permiso('usuarios.gestionar')))
  with check (id = (select auth.uid()) or (select public.tiene_permiso('usuarios.gestionar')));

-- ---------------------------------------------------------------------
-- Métricas, conversaciones y auditoría
-- ---------------------------------------------------------------------
alter table public.search_events enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.audit_logs enable row level security;

-- El público sólo INSERTA eventos; nunca los lee.
drop policy if exists alta_publica on public.search_events;
create policy alta_publica on public.search_events for insert to anon, authenticated
  with check (true);
drop policy if exists lectura on public.search_events;
create policy lectura on public.search_events for select to authenticated
  using ((select public.tiene_permiso('metricas.ver')));

drop policy if exists alta_publica on public.ai_conversations;
create policy alta_publica on public.ai_conversations for insert to anon, authenticated
  with check (true);
drop policy if exists lectura on public.ai_conversations;
create policy lectura on public.ai_conversations for select to authenticated
  using ((select public.tiene_permiso('metricas.ver')));

-- La auditoría sólo se escribe desde funciones security definer. No hay políticas de escritura.
drop policy if exists lectura on public.audit_logs;
create policy lectura on public.audit_logs for select to authenticated
  using ((select public.tiene_permiso('auditoria.ver')));

-- ---------------------------------------------------------------------
-- Privilegios de tabla (además de RLS)
-- ---------------------------------------------------------------------
revoke all on public.procedure_requirements, public.requirement_conditions, public.document_pages, public.document_chunks,
              public.office_information, public.office_schedules, public.roles, public.permissions, public.role_permissions,
              public.profiles, public.search_events, public.ai_conversations, public.audit_logs
  from anon, authenticated;

grant select on public.procedure_requirements, public.requirement_conditions, public.document_pages, public.document_chunks,
                public.office_information, public.office_schedules
  to anon;
grant insert on public.search_events, public.ai_conversations to anon;

grant select, insert, update, delete on public.procedure_requirements, public.requirement_conditions, public.document_pages,
                public.document_chunks, public.office_information, public.office_schedules
  to authenticated;
grant select on public.roles, public.permissions, public.role_permissions, public.audit_logs to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert on public.search_events, public.ai_conversations to authenticated;

grant all on all tables in schema public to service_role;
grant usage on schema public to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Triggers de las tablas sin flujo
-- ---------------------------------------------------------------------
drop trigger if exists tocar_actualizado on public.office_information;
create trigger tocar_actualizado before insert or update on public.office_information
  for each row execute function public.tocar_actualizado_por();
drop trigger if exists tocar_actualizado on public.office_schedules;
create trigger tocar_actualizado before insert or update on public.office_schedules
  for each row execute function public.tocar_actualizado_por();
drop trigger if exists tocar_actualizado on public.procedure_requirements;
create trigger tocar_actualizado before update on public.procedure_requirements
  for each row execute function public.tocar_actualizado();
drop trigger if exists tocar_actualizado on public.requirement_conditions;
create trigger tocar_actualizado before update on public.requirement_conditions
  for each row execute function public.tocar_actualizado();

do $$
declare
  t text;
begin
  foreach t in array array['procedure_requirements', 'requirement_conditions', 'office_information', 'office_schedules', 'profiles'] loop
    execute format('drop trigger if exists auditar on public.%I', t);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.auditar()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Transición en lote de planillas de usos
-- ---------------------------------------------------------------------
-- Una hoja de usos se revisa como unidad: la hoja, sus actividades y todas sus
-- celdas cambian de estado juntas, en una sola transacción. Corre con los
-- permisos de quien llama (security invoker): RLS y controlar_flujo() aplican.
-- p_hoja = null aplica a todas las hojas que estén en el estado p_de.
create or replace function public.transicionar_hojas_usos(p_de public.estado_contenido, p_a public.estado_contenido, p_hoja integer default null)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_hojas integer[];
begin
  if not (public.es_servicio() or public.transicion_permitida('normativa', p_de, p_a)) then
    raise exception 'Transición no permitida para tu rol: de "%" a "%".', p_de, p_a using errcode = '42501';
  end if;

  select coalesce(array_agg(s.numero), '{}') into v_hojas
  from public.land_use_sheets s
  where s.estado = p_de and (p_hoja is null or s.numero = p_hoja);

  if cardinality(v_hojas) = 0 then
    return 0;
  end if;

  update public.land_use_rules set estado = p_a where hoja = any (v_hojas) and estado = p_de;
  update public.activities     set estado = p_a where hoja = any (v_hojas) and estado = p_de;
  update public.land_use_sheets set estado = p_a where numero = any (v_hojas) and estado = p_de;
  return cardinality(v_hojas);
end;
$$;

revoke all on function public.transicionar_hojas_usos(public.estado_contenido, public.estado_contenido, integer) from public;
grant execute on function public.transicionar_hojas_usos(public.estado_contenido, public.estado_contenido, integer) to authenticated, service_role;

-- Las columnas identity no necesitan permisos sobre su secuencia, pero lo dejamos explícito.
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
