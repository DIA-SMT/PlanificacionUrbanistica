-- =====================================================================
-- Portal de Planificación Urbanística — Municipalidad de San Miguel de Tucumán
-- 05 · Storage: bucket privado "documentos-originales"
-- ---------------------------------------------------------------------
-- Guarda los archivos originales que entrega la Dirección. Es PRIVADO: no
-- hay lectura anónima; las descargas públicas se sirven desde la aplicación.
-- El bucket limita tamaño y tipos MIME del lado del servidor, además de la
-- validación que hace el panel antes y después de la carga.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos-originales',
  'documentos-originales',
  false,
  104857600, -- 100 MB
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.slideshow',    -- .ppsx
    'application/vnd.openxmlformats-officedocument.presentationml.presentation', -- .pptx
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',   -- .docx
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',         -- .xlsx
    'text/csv'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Ver y descargar originales: personal con acceso a contenido no publicado.
drop policy if exists "documentos_originales_lectura" on storage.objects;
create policy "documentos_originales_lectura" on storage.objects for select to authenticated
  using (bucket_id = 'documentos-originales' and (select public.tiene_permiso('contenido.ver_no_publicado')));

-- Subir: sólo quien puede importar documentos, y sólo dentro de importaciones/.
drop policy if exists "documentos_originales_alta" on storage.objects;
create policy "documentos_originales_alta" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documentos-originales'
    and (storage.foldername(name))[1] = 'importaciones'
    and (select public.tiene_permiso('documentos.importar'))
  );

-- Borrar: quien subió el archivo (para descartar una carga rechazada) o quien puede publicar normativa.
drop policy if exists "documentos_originales_baja" on storage.objects;
create policy "documentos_originales_baja" on storage.objects for delete to authenticated
  using (
    bucket_id = 'documentos-originales'
    and (
      (select public.tiene_permiso('normativa.publicar'))
      or (owner_id = (select auth.uid())::text and (select public.tiene_permiso('documentos.importar')))
    )
  );

-- No hay política de UPDATE: un original no se sobrescribe, se sube una versión nueva.
