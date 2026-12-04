# Base de datos

El portal público funciona sin base de datos: lee `data/extracted/*.json`. Supabase (Postgres + Auth + Storage) habilita el panel `/admin`, el flujo de revisión y publicación, las métricas reales, los contenidos editables y la búsqueda de Migue sobre la base.

Todo lo que describe este documento está en `supabase/migrations/`. Si algo no figura acá, no existe en el esquema.

| Migración | Qué crea |
| --- | --- |
| `20261202120000_extensiones.sql` | Extensiones `pgcrypto`, `vector`, `unaccent`, `pg_trgm` (esquema `extensions`) y la función inmutable `f_unaccent()`. |
| `20261202120100_esquema.sql` | Tipos enumerados, tablas, columnas comunes (trazabilidad y flujo) e índices. |
| `20261202120200_seguridad.sql` | Seed de roles y permisos, funciones de autorización, triggers de flujo y de auditoría, RLS y privilegios. |
| `20261202120300_busqueda_y_metricas.sql` | Funciones `buscar_chunks_hibrido`, `metricas_panel` y `resumen_estados`. |
| `20261202120400_storage.sql` | Bucket privado `documentos-originales` y sus políticas. |

`supabase/opcional/postgis.sql` **no** es una migración: agrega PostGIS y columnas geométricas, y se aplica a mano el día que haya cartografía georreferenciada. Hoy no la hay.

## Convenciones

- Nombres de tablas en inglés, columnas en español.
- No hay tabla de usuarios propia: `profiles` extiende `auth.users` 1:1.
- Las migraciones son idempotentes (`create … if not exists`, `create or replace`, `on conflict`). La matriz `role_permissions` se borra y se vuelve a escribir completa en cada aplicación.
- **Trazabilidad.** Las tablas normativas tienen `document_id`, `version_id`, `hoja`, `diapositiva` y `articulo`, que apuntan al documento original y al lugar donde figura el dato.
- **Flujo.** Las tablas con flujo de publicación tienen `estado`, `validado_por`, `validado_el`, `publicado_por`, `publicado_el`, `creado_por`, `actualizado_por`, `creado_el` y `actualizado_el`. El estado por defecto es `borrador`.
- La simbología de las planillas no se interpreta al cargar: se guarda el texto exacto de la celda y, aparte, una clasificación revisable.

Tipos enumerados:

- `estado_contenido`: `borrador`, `pendiente_revision`, `validado`, `publicado`, `archivado`.
- `clasificacion_uso`: `permitido`, `condicionado`, `sin_simbolo`, `requiere_evaluacion`, `sin_informacion`. Una celda vacía es `sin_simbolo` y la restricción `land_use_rules_vacia_chk` impide clasificarla como permitida o condicionada.

## Tablas por módulo

"Flujo" indica si la tabla tiene estado de publicación propio. "Familia" es la familia de permisos que la gobierna (`normativa`, `cartografia` o `contenidos`).

### Seguridad

| Tabla | Contenido | Flujo |
| --- | --- | --- |
| `roles` | Roles del panel (clave, nombre, descripción, orden). | No |
| `permissions` | Permisos (clave, descripción). | No |
| `role_permissions` | Matriz rol → permiso. | No |
| `profiles` | Perfil de cada cuenta: email, nombre, `rol`, `activo`. Sin rol o con `activo = false` no se entra al panel. | No |

### Documentos y normativa (familia `normativa`)

| Tabla | Contenido | Flujo |
| --- | --- | --- |
| `documents` | Documentos originales: clave, título, tipo, archivo, versión, `vigencia` (`sin_confirmar` por defecto: nunca se presume). | Sí |
| `document_imports` | Importaciones desde el panel: archivo, ruta en Storage, `carga_confirmada_el`, `extraccion_registrada_el/por`, `extraccion_notas`, `rechazo_motivo`. | Sí |
| `document_pages` | Páginas o diapositivas de un documento. Hereda la visibilidad de `documents`. | No |
| `document_chunks` | Fragmentos para la búsqueda de Migue: `ref`, título, contenido, `metadata`, `embedding vector(1536)` y `tsv` generado. Hereda la visibilidad de `documents`. | No |
| `regulations` | Normas: Código, ordenanzas anexas, circulares. Texto sin estructura de artículos en `contenido` (jsonb). | Sí |
| `regulation_versions` | Versiones de una norma. `es_vigente` nulo significa "sin confirmar". | Sí |
| `regulation_articles` | Artículos: número, título, capítulo, texto plano, párrafos, tablas, gráficos pendientes, `revisar`. | Sí |

### Territorio

| Tabla | Contenido | Familia | Flujo |
| --- | --- | --- | --- |
| `districts` | Distritos de zonificación: código, nombre, grupo, columna de usos, hojas de edificación. | normativa | Sí |
| `streets` | Nomenclador de calles: orden, nombre, código y cuadrante tal como figuran. | normativa | Sí |
| `street_segments` | Tramos de calle (con `geojson` opcional). | normativa | Sí |
| `quadrants` | Cuadrantes y sus planos de sector. | cartografia | Sí |
| `map_layers` | Capas cartográficas (pdf, raster o vectorial). | cartografia | Sí |
| `district_geometries` | Geometría de cada distrito como GeoJSON. | cartografia | Sí |

### Usos del suelo (familia `normativa`)

| Tabla | Contenido | Flujo |
| --- | --- | --- |
| `activity_categories` | Categorías de actividades. | Sí |
| `activities` | Actividades de las planillas, con estacionamiento, carga y observaciones tal como figuran. | Sí |
| `land_use_columns` | Columnas de las planillas (cada una agrupa uno o más distritos). | Sí |
| `land_use_sheets` | Hojas de las planillas: leyenda, notas al pie, llamadas del encabezado, ordenanzas modificatorias. | Sí |
| `land_use_rules` | Una fila por actividad × columna, incluidas las celdas vacías: `valor_original`, `clasificacion`, `superficie_maxima`, `unidad`, `llamadas`, `nota_pie`, `excepcion`. | Sí |

### Edificación (familia `normativa`)

| Tabla | Contenido | Flujo |
| --- | --- | --- |
| `building_rules` | Una fila por hoja de planilla o perfil: grilla original celda por celda, notas, y los indicadores tipados (`fos`, `fot`, alturas, retiros, etc.), que quedan en `NULL` hasta que la Dirección los valide. | Sí |

### Trámites (familia `contenidos`)

| Tabla | Contenido | Flujo |
| --- | --- | --- |
| `procedures` | Trámites: clave, título, descripción, autoridad destinataria, contacto. | Sí |
| `procedure_requirements` | Requisitos (`general` o `condicional`), con el texto y su redacción original. Heredan el estado del trámite. | No |
| `requirement_conditions` | En qué caso aplica un requisito condicional. | No |

### Contenidos institucionales

| Tabla | Contenido | Flujo |
| --- | --- | --- |
| `office_information` | Pares clave → valor (jsonb) con `estado` (`pendiente` o `confirmado`) y `publicado`. Incluye las claves `migue.*` de configuración del asistente. | No (estado propio de dos valores) |
| `office_schedules` | Franjas horarias por día de la semana, con `estado` y `publicado`. | No (ídem) |
| `announcements` | Novedades y avisos: título, cuerpo, tipo, `vigente_hasta`. Familia `contenidos`. | Sí |
| `frequently_asked_questions` | Preguntas frecuentes. Familia `contenidos`. | Sí |

### Métricas, asistente y auditoría

| Tabla | Contenido |
| --- | --- |
| `search_events` | Eventos de uso: `visita`, `busqueda`, `consulta_actividad`, `consulta_distrito`, `descarga`, `migue`. No guarda IP ni datos personales. |
| `ai_conversations` | Preguntas y respuestas de Migue con un identificador anónimo de sesión. |
| `audit_logs` | Quién, qué acción, sobre qué tabla y registro, y el antes/después. Sin clave foránea al usuario: el registro sobrevive a la baja de la cuenta. |

No hay tablas de turnos, expedientes, certificados ni documentación de personas: el portal no recibe trámites.

## Roles y permisos

Los roles y la matriz se cargan en `20261202120200_seguridad.sql` y tienen que ser idénticos a `src/lib/auth/permisos.ts`. `tests/permisos.test.ts` lee el SQL y falla si se desincronizan.

| Permiso | Superadministrador | Administrador de la Dirección | Editor de contenidos | Revisor técnico | Consulta interna |
| --- | :-: | :-: | :-: | :-: | :-: |
| `panel.ver` | Sí | Sí | Sí | Sí | Sí |
| `metricas.ver` | Sí | Sí | Sí | Sí | Sí |
| `contenido.ver_no_publicado` | Sí | Sí | Sí | Sí | Sí |
| `normativa.editar` | Sí | Sí | Sí | | |
| `normativa.revisar` | Sí | Sí | | Sí | |
| `normativa.publicar` | Sí | Sí | | | |
| `cartografia.editar` | Sí | Sí | Sí | | |
| `cartografia.revisar` | Sí | Sí | | Sí | |
| `cartografia.publicar` | Sí | Sí | | | |
| `contenidos.editar` | Sí | Sí | Sí | | |
| `contenidos.revisar` | Sí | Sí | | Sí | |
| `contenidos.publicar` | Sí | Sí | | | |
| `documentos.importar` | Sí | Sí | Sí | | |
| `institucional.editar` | Sí | Sí | | | |
| `migue.configurar` | Sí | Sí | | | |
| `usuarios.gestionar` | Sí | Sí | | | |
| `usuarios.asignar_superadministrador` | Sí | | | | |
| `auditoria.ver` | Sí | Sí | | Sí | |

Funciones de autorización:

- `rol_actual()`: rol del usuario autenticado (nulo si no hay sesión, no tiene rol o está desactivado).
- `tiene_permiso(permiso)`: consulta `profiles` + `role_permissions`. La usan todas las políticas.
- `transicion_permitida(familia, de, a)`: ¿puede el usuario hacer ese cambio de estado?
- `es_servicio()`: verdadero cuando la sentencia la ejecuta el backend con la service role, una migración o el SQL Editor. Los roles `anon` y `authenticated` nunca cuentan como servicio.

Reglas sobre `profiles` (trigger `proteger_perfil`): nadie cambia su propio rol ni desactiva su propia cuenta; sólo quien tiene `usuarios.gestionar` cambia `rol` o `activo`; sólo quien tiene `usuarios.asignar_superadministrador` asigna, quita o modifica a un superadministrador. El perfil se crea solo cuando se da de alta la cuenta en Auth (trigger `crear_perfil_al_registrar`), sin rol.

## Flujo de publicación

```
borrador → pendiente_revision → validado → publicado → archivado
```

Transiciones válidas (función `transicion_permitida`, idéntica a `TRANSICIONES` en `permisos.ts`):

| De | A | Permiso de la familia |
| --- | --- | --- |
| borrador | pendiente_revision | editar |
| borrador | archivado | editar |
| pendiente_revision | validado | revisar |
| pendiente_revision | borrador | revisar |
| validado | publicado | publicar |
| validado | pendiente_revision | revisar |
| validado | archivado | publicar |
| publicado | validado | publicar |
| publicado | archivado | publicar |
| archivado | borrador | publicar |

No existe ningún camino a `publicado` que no pase por `validado`.

El trigger `controlar_flujo(familia)` corre antes de cada alta y modificación en las tablas con flujo:

- Las altas de personas entran siempre como `borrador` y exigen permiso de editar o publicar.
- Un cambio de estado sólo pasa si `transicion_permitida` lo aprueba.
- Lo que está `validado`, `publicado` o `archivado` sólo lo modifica quien puede publicar. En `pendiente_revision` también puede corregir quien revisa.
- Los sellos los pone la base, no el cliente: `validado_por/el` al validar, `publicado_por/el` al publicar. Volver a `borrador` o `pendiente_revision` borra la validación; retirar de publicación la conserva.
- En `announcements` la fecha `publicado_el` la elige quien redacta y se conserva.
- La service role no pasa por estos controles (sólo se sellan las fechas si faltan).

Casos particulares:

- **Planillas de usos.** `transicionar_hojas_usos(p_de, p_a, p_hoja)` cambia de estado la hoja, sus actividades y todas sus celdas en una sola transacción, con los permisos de quien llama. Con `p_hoja = null` aplica a todas las hojas en el estado de origen.
- **Importaciones.** La restricción `document_imports_etapas_chk` impide que una importación salga de `borrador` (salvo para archivarse) sin `carga_confirmada_el` y `extraccion_registrada_el`.
- **Requisitos de trámites.** `puede_editar_tramite(id)`: los modifica quien tiene `contenidos.publicar`, o quien tiene `contenidos.editar` mientras el trámite está en `borrador` o `pendiente_revision`.

## Row Level Security

RLS está habilitado en todas las tablas. Además se revocan los privilegios por defecto y se otorgan sólo los necesarios.

| Tablas | Lectura | Escritura |
| --- | --- | --- |
| Con flujo (salvo `document_imports`) | `anon` y `authenticated`: sólo `estado = 'publicado'`, o todo con `contenido.ver_no_publicado`. | Alta: editar o publicar de la familia. Modificación: editar, revisar o publicar (el detalle lo resuelve `controlar_flujo`). Baja: los borradores quien edita; cualquier estado quien publica. |
| `document_imports` | Sólo `authenticated` con `contenido.ver_no_publicado`. Nunca es pública. | Alta: `documentos.importar`. Modificación y baja: como el resto de la familia `normativa`. |
| `procedure_requirements`, `requirement_conditions` | Si el trámite está publicado, o con `contenido.ver_no_publicado`. | `puede_editar_tramite()`. |
| `document_pages`, `document_chunks` | Si el documento está publicado, o con `contenido.ver_no_publicado`. | `normativa.editar` o `normativa.publicar`. |
| `office_information` | Filas con `publicado = true`, o con `contenido.ver_no_publicado`. | Claves `migue.*`: `migue.configurar`. El resto: `institucional.editar`. |
| `office_schedules` | Ídem. | `institucional.editar`. |
| `roles`, `permissions`, `role_permissions` | `authenticated`. | Ninguna: la matriz se cambia por migración. |
| `profiles` | El propio perfil, o todos con `usuarios.gestionar`. | Modificación del propio perfil o con `usuarios.gestionar` (rol y activo los cuida `proteger_perfil`). No hay alta ni baja desde la aplicación. |
| `search_events`, `ai_conversations` | `authenticated` con `metricas.ver`. | Sólo alta, también para `anon`. El público nunca los lee. |
| `audit_logs` | `authenticated` con `auditoria.ver`. | Ninguna política de escritura: sólo escriben las funciones `security definer`. |

### Auditoría

- El trigger `auditar()` está en todas las tablas con flujo y en `procedure_requirements`, `requirement_conditions`, `office_information`, `office_schedules` y `profiles`. Registra altas, modificaciones y bajas **hechas por personas** (con `auth.uid()`); en las modificaciones guarda sólo los campos que cambiaron.
- Lo que hace el backend con la service role no genera una fila por registro. Se asienta con `registrar_auditoria(p_accion, p_tabla, p_registro_id, p_detalle)`, que antepone `app:` a la acción. La usan el panel (ingresos, cargas de archivos, altas de usuarios, cambios en lote) y el seed.

### Funciones de consulta

- `buscar_chunks_hibrido(consulta, consulta_embedding, limite, incluir_pendientes)`: búsqueda de texto completo en español sin tildes más búsqueda semántica (pgvector), combinadas con Reciprocal Rank Fusion. Sólo devuelve fragmentos de documentos `publicado` o `validado`; `incluir_pendientes` sólo tiene efecto para la service role o con `contenido.ver_no_publicado`.
- `metricas_panel(p_dias)`: métricas reales del tablero. Exige `metricas.ver`. Sin registros devuelve ceros y listas vacías.
- `resumen_estados()`: cantidad de registros por tipo y estado para "Revisión y publicación". Exige `contenido.ver_no_publicado`.

## Storage

Bucket `documentos-originales`, **privado**, con límite de 100 MB por archivo y tipos MIME restringidos a PDF, PPSX, PPTX, DOCX, XLSX y CSV.

| Operación | Quién |
| --- | --- |
| Ver y descargar | `authenticated` con `contenido.ver_no_publicado`. No hay lectura anónima. |
| Subir | `documentos.importar`, y sólo dentro de la carpeta `importaciones/`. |
| Borrar | Quien subió el archivo (con `documentos.importar`) o quien tiene `normativa.publicar`. |
| Sobrescribir | Nadie: no hay política de `UPDATE`. Un original no se pisa, se sube una versión nueva. |

El panel sube con una URL firmada de un solo uso (`/admin/importacion`) y después verifica tamaño, tipo y firma del archivo real.

## Cómo aplicar las migraciones

Necesitás un proyecto de Supabase. Dos caminos:

**Con la CLI de Supabase**

```bash
supabase link --project-ref <ref-del-proyecto>
supabase db push
```

**Sin la CLI**

En el SQL Editor del proyecto, ejecutá el contenido de cada archivo de `supabase/migrations/` en orden de nombre (del `…120000` al `…120400`). Son idempotentes: se pueden volver a correr.

Después copiá `.env.example` como `.env.local` y completá:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

`SUPABASE_SERVICE_ROLE_KEY` saltea RLS. Va sólo en el servidor: nunca en el navegador ni en el repositorio.

## Cómo correr el seed

```bash
node scripts/seed-supabase.mjs --simular   # muestra qué se cargaría, sin credenciales ni cambios
node scripts/seed-supabase.mjs             # carga data/extracted/*.json en la base
```

Lee `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` del entorno o de `.env.local`. Si falta alguna, termina con un mensaje que dice cuál.

Qué hace:

- Carga `documents`, `document_pages` (texto literal de cada diapositiva del PPSX y una página por la circular y el plano base, desde `paginas.json`), `regulations`, `regulation_versions`, `regulation_articles`, `districts`, `quadrants`, `streets`, `map_layers`, `activity_categories`, `land_use_columns`, `land_use_sheets`, `activities`, `land_use_rules`, `building_rules`, `procedures` y `procedure_requirements`.
- Todo registro nuevo entra en `pendiente_revision`. El seed no valida ni publica nada.
- Es idempotente: identifica cada registro por su clave natural y no duplica. En una nueva corrida refresca el contenido de lo que sigue en `borrador` o `pendiente_revision`, sin cambiarle el estado, y **no toca** lo que ya está `validado`, `publicado` o `archivado`. En `procedure_requirements` sólo agrega los que faltan.
- Al final imprime un resumen por tabla y la lista de datos que no cargó y por qué (por ejemplo, `inconsistencias.json` no tiene tabla en el esquema).
- Deja asentada la corrida en `audit_logs` como `app:carga_inicial`.

Después, `node scripts/subir-originales.mjs` sube los tres originales de `docs/originales/` al bucket privado (`originales/<clave>.<ext>`) y completa en `documents` la ruta, el tamaño y el SHA-256. No cambia estados. Es idempotente. En el plan gratuito de Supabase el tamaño máximo por archivo es 50 MB, así que el PPSX (54,6 MB) no entra hasta que se suba ese límite (Storage → Settings, plan pago).

También opcionalmente, `node scripts/indexar-chunks.mjs` carga los fragmentos de Migue en `document_chunks`. La búsqueda sólo los devuelve cuando el documento al que pertenecen está validado o publicado.

## Cómo crear el primer superadministrador

Las cuentas nuevas nacen sin rol y el panel no deja que nadie se asigne uno a sí mismo, así que la primera cuenta se habilita a mano, una sola vez:

1. En el panel de Supabase, **Authentication → Users → Add user**: creá la cuenta con email y contraseña, marcando el email como confirmado. El trigger crea su fila en `profiles`, sin rol.
2. En el **SQL Editor**, asignale el rol (cambiá el email):

   ```sql
   update public.profiles
   set rol = 'superadministrador', activo = true
   where email = 'persona@ejemplo.gob.ar';
   ```

   El SQL Editor corre como servicio, por eso el trigger `proteger_perfil` lo permite. Verificá que la sentencia haya modificado una fila.
3. Entrá en `/admin/ingresar` con esa cuenta y cambiá la contraseña en **Mi cuenta**.

A partir de ahí, las demás cuentas se crean y se les asigna rol desde **Usuarios y permisos** (requiere `SUPABASE_SERVICE_ROLE_KEY` en el servidor para dar de alta la cuenta en Auth; si falta, se crea la cuenta desde el panel de Supabase y se le asigna el rol desde el panel del portal).
