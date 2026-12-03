// Roles, permisos y flujo de publicación del panel.
// Además de probar el módulo puro, verifica que la matriz y las transiciones de TypeScript
// sean idénticas a las del SQL (supabase/migrations/20261202120200_seguridad.sql), que es
// donde realmente se decide. El SQL se lee como texto: los bloques a comparar están
// delimitados por los comentarios "-- matriz:inicio/fin" y "-- transiciones:inicio/fin".
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ESTADOS,
  ESTADOS_ETIQUETA,
  PERMISOS,
  PERMISOS_POR_ROL,
  ROLES,
  ROLES_INFO,
  TIPOS_CONTENIDO,
  TRANSICIONES,
  esEstado,
  esRol,
  esTipoContenido,
  permisoDe,
  permisosDe,
  puede,
  puedeEditarEnEstado,
  puedeTransicionar,
  rolesAsignables,
  transicionesDisponibles,
  type Capacidad,
  type Permiso,
  type Rol,
} from "@/lib/auth/permisos";
import type { EstadoContenido } from "@/lib/data/types";

const sql = readFileSync(fileURLToPath(new URL("../supabase/migrations/20261202120200_seguridad.sql", import.meta.url)), "utf8");

const TODOS = Object.keys(PERMISOS) as Permiso[];
const CAPACIDADES: Capacidad[] = ["editar", "revisar", "publicar"];

/** Texto entre "-- <nombre>:inicio" y "-- <nombre>:fin". Falla con un mensaje claro si el bloque no está. */
function bloque(nombre: string): string {
  const m = new RegExp(`--\\s*${nombre}:inicio([\\s\\S]*?)--\\s*${nombre}:fin`).exec(sql);
  if (!m) throw new Error(`No encontré el bloque "${nombre}:inicio … ${nombre}:fin" en la migración de seguridad.`);
  return m[1];
}

/** Tuplas ('a', 'b', …) de un fragmento de SQL, ignorando comentarios de línea. */
function tuplas(fragmento: string): string[][] {
  const sinComentarios = fragmento.replace(/--[^\n]*/g, "");
  return [...sinComentarios.matchAll(/\(([^()]*)\)/g)].map((m) => [...m[1].matchAll(/'((?:[^']|'')*)'/g)].map((v) => v[1].replace(/''/g, "'")));
}

/** Cuerpo de un "insert into public.<tabla> (...) values ... ;" (hasta el primer punto y coma o "on conflict"). */
function valoresDeInsert(tabla: string): string {
  const m = new RegExp(`insert into public\\.${tabla}\\s*\\([^)]*\\)\\s*values([\\s\\S]*?)(?:on conflict|;)`).exec(sql);
  if (!m) throw new Error(`No encontré el insert de public.${tabla} en la migración de seguridad.`);
  return m[1];
}

describe("matriz de roles y permisos", () => {
  it("define los cinco roles, cada uno con nombre y descripción", () => {
    expect([...ROLES]).toEqual(["superadministrador", "administrador_direccion", "editor_contenidos", "revisor_tecnico", "consulta_interna"]);
    for (const rol of ROLES) {
      expect(ROLES_INFO[rol].nombre).not.toBe("");
      expect(ROLES_INFO[rol].descripcion).not.toBe("");
    }
    expect(Object.keys(PERMISOS_POR_ROL).sort()).toEqual([...ROLES].sort());
  });

  it("no asigna permisos inexistentes ni repetidos", () => {
    for (const rol of ROLES) {
      const lista = PERMISOS_POR_ROL[rol];
      expect(new Set(lista).size).toBe(lista.length);
      for (const p of lista) expect(TODOS).toContain(p);
    }
  });

  it("el superadministrador tiene todos los permisos", () => {
    expect([...PERMISOS_POR_ROL.superadministrador].sort()).toEqual([...TODOS].sort());
  });

  it("el administrador de la Dirección tiene todo menos asignar superadministradores", () => {
    expect([...PERMISOS_POR_ROL.administrador_direccion].sort()).toEqual(TODOS.filter((p) => p !== "usuarios.asignar_superadministrador").sort());
  });

  it("el editor carga y envía a revisión, pero no valida, no publica ni administra", () => {
    expect([...PERMISOS_POR_ROL.editor_contenidos].sort()).toEqual(
      ["panel.ver", "metricas.ver", "contenido.ver_no_publicado", "normativa.editar", "cartografia.editar", "contenidos.editar", "documentos.importar"].sort(),
    );
  });

  it("el revisor valida y ve la auditoría, pero no edita ni publica", () => {
    expect([...PERMISOS_POR_ROL.revisor_tecnico].sort()).toEqual(
      ["panel.ver", "metricas.ver", "contenido.ver_no_publicado", "normativa.revisar", "cartografia.revisar", "contenidos.revisar", "auditoria.ver"].sort(),
    );
  });

  it("consulta interna es sólo lectura", () => {
    expect([...PERMISOS_POR_ROL.consulta_interna].sort()).toEqual(["panel.ver", "metricas.ver", "contenido.ver_no_publicado"].sort());
  });

  it("todos los roles entran al panel y ven contenido no publicado", () => {
    for (const rol of ROLES) {
      expect(puede(rol, "panel.ver")).toBe(true);
      expect(puede(rol, "contenido.ver_no_publicado")).toBe(true);
    }
  });

  it("sólo superadministrador y administrador publican, gestionan usuarios, editan datos institucionales y configuran Migue", () => {
    const sensibles: Permiso[] = ["normativa.publicar", "cartografia.publicar", "contenidos.publicar", "usuarios.gestionar", "institucional.editar", "migue.configurar"];
    for (const p of sensibles) {
      expect(ROLES.filter((r) => puede(r, p))).toEqual(["superadministrador", "administrador_direccion"]);
    }
    expect(ROLES.filter((r) => puede(r, "usuarios.asignar_superadministrador"))).toEqual(["superadministrador"]);
  });

  it("nadie que edita puede además validar, salvo quien también publica (separación de funciones)", () => {
    for (const rol of ROLES) {
      for (const tipo of TIPOS_CONTENIDO) {
        const edita = puede(rol, permisoDe(tipo, "editar"));
        const revisa = puede(rol, permisoDe(tipo, "revisar"));
        if (edita && revisa) expect(puede(rol, permisoDe(tipo, "publicar"))).toBe(true);
      }
    }
  });

  it("cada familia de contenido tiene sus tres permisos", () => {
    for (const tipo of TIPOS_CONTENIDO) for (const c of CAPACIDADES) expect(TODOS).toContain(permisoDe(tipo, c));
  });
});

describe("puede / permisosDe / validadores", () => {
  it("sin rol, con rol nulo o con un rol desconocido no se puede nada", () => {
    for (const p of TODOS) {
      expect(puede(null, p)).toBe(false);
      expect(puede(undefined, p)).toBe(false);
      expect(puede("administrador" as Rol, p)).toBe(false);
      // Nombres de propiedades heredadas de Object no cuentan como rol.
      expect(puede("constructor" as Rol, p)).toBe(false);
    }
    expect(permisosDe(null)).toEqual([]);
    expect(permisosDe("toString" as Rol)).toEqual([]);
  });

  it("un permiso desconocido nunca se concede", () => {
    for (const rol of ROLES) expect(puede(rol, "normativa.borrar_todo" as Permiso)).toBe(false);
  });

  it("esRol, esEstado y esTipoContenido sólo aceptan los valores definidos", () => {
    for (const r of ROLES) expect(esRol(r)).toBe(true);
    for (const e of ESTADOS) expect(esEstado(e)).toBe(true);
    for (const t of TIPOS_CONTENIDO) expect(esTipoContenido(t)).toBe(true);
    for (const v of ["", "Superadministrador", "publicada", "normativas", null, undefined, 3, {}, []]) {
      expect(esRol(v)).toBe(false);
      expect(esEstado(v)).toBe(false);
      expect(esTipoContenido(v)).toBe(false);
    }
  });

  it("todos los estados tienen etiqueta", () => {
    expect([...ESTADOS]).toEqual(["borrador", "pendiente_revision", "validado", "publicado", "archivado"]);
    for (const e of ESTADOS) expect(ESTADOS_ETIQUETA[e]).not.toBe("");
  });
});

describe("flujo de publicación", () => {
  const aPublicado = TRANSICIONES.filter((t) => t.a === "publicado");

  it("a “publicado” sólo se llega desde “validado” y con permiso de publicar", () => {
    expect(aPublicado).toHaveLength(1);
    expect(aPublicado[0]).toMatchObject({ de: "validado", a: "publicado", requiere: "publicar" });
  });

  it("a “validado” sólo se llega revisando un pendiente o retirando algo ya publicado", () => {
    const aValidado = TRANSICIONES.filter((t) => t.a === "validado").map((t) => `${t.de}:${t.requiere}`).sort();
    expect(aValidado).toEqual(["pendiente_revision:revisar", "publicado:publicar"]);
  });

  it("no existe ningún camino a “publicado” que no pase por “validado”", () => {
    // Se quita "validado" del grafo: desde ningún otro estado tiene que poder alcanzarse "publicado".
    const sinValidado = TRANSICIONES.filter((t) => t.de !== "validado" && t.a !== "validado");
    for (const origen of ESTADOS.filter((e) => e !== "validado" && e !== "publicado")) {
      const vistos = new Set<EstadoContenido>([origen]);
      const cola: EstadoContenido[] = [origen];
      while (cola.length) {
        const actual = cola.shift()!;
        for (const t of sinValidado.filter((x) => x.de === actual)) {
          if (!vistos.has(t.a)) {
            vistos.add(t.a);
            cola.push(t.a);
          }
        }
      }
      expect(vistos.has("publicado"), `desde "${origen}" se llega a "publicado" sin pasar por "validado"`).toBe(false);
    }
  });

  it("el camino completo existe: borrador → pendiente de revisión → validado → publicado → archivado", () => {
    const camino: [EstadoContenido, EstadoContenido, Capacidad][] = [
      ["borrador", "pendiente_revision", "editar"],
      ["pendiente_revision", "validado", "revisar"],
      ["validado", "publicado", "publicar"],
      ["publicado", "archivado", "publicar"],
    ];
    for (const [de, a, requiere] of camino) expect(TRANSICIONES.find((t) => t.de === de && t.a === a)?.requiere).toBe(requiere);
  });

  it("las transiciones son únicas, entre estados válidos y distintos, y con etiqueta", () => {
    const pares = TRANSICIONES.map((t) => `${t.de}>${t.a}`);
    expect(new Set(pares).size).toBe(pares.length);
    for (const t of TRANSICIONES) {
      expect(esEstado(t.de)).toBe(true);
      expect(esEstado(t.a)).toBe(true);
      expect(t.de).not.toBe(t.a);
      expect(CAPACIDADES).toContain(t.requiere);
      expect(t.etiqueta.trim()).not.toBe("");
    }
  });

  it("de “archivado” sólo se sale como borrador (hay que revisar todo de nuevo)", () => {
    expect(TRANSICIONES.filter((t) => t.de === "archivado").map((t) => t.a)).toEqual(["borrador"]);
  });

  it("puedeTransicionar coincide con la tabla de transiciones para todo rol, familia y par de estados", () => {
    for (const rol of ROLES) {
      for (const tipo of TIPOS_CONTENIDO) {
        for (const de of ESTADOS) {
          for (const a of ESTADOS) {
            const t = TRANSICIONES.find((x) => x.de === de && x.a === a);
            const esperado = t ? PERMISOS_POR_ROL[rol].includes(permisoDe(tipo, t.requiere)) : false;
            expect(puedeTransicionar(rol, tipo, de, a), `${rol} · ${tipo} · ${de} → ${a}`).toBe(esperado);
          }
        }
      }
    }
  });

  it("nadie salta de borrador o de pendiente de revisión a publicado, ni siquiera el superadministrador", () => {
    for (const rol of ROLES) {
      for (const tipo of TIPOS_CONTENIDO) {
        expect(puedeTransicionar(rol, tipo, "borrador", "publicado")).toBe(false);
        expect(puedeTransicionar(rol, tipo, "pendiente_revision", "publicado")).toBe(false);
        expect(puedeTransicionar(rol, tipo, "archivado", "publicado")).toBe(false);
        expect(puedeTransicionar(rol, tipo, "borrador", "validado")).toBe(false);
      }
    }
  });

  it("el editor envía a revisión pero no valida ni publica; el revisor valida pero no publica", () => {
    for (const tipo of TIPOS_CONTENIDO) {
      expect(puedeTransicionar("editor_contenidos", tipo, "borrador", "pendiente_revision")).toBe(true);
      expect(puedeTransicionar("editor_contenidos", tipo, "pendiente_revision", "validado")).toBe(false);
      expect(puedeTransicionar("editor_contenidos", tipo, "validado", "publicado")).toBe(false);
      expect(puedeTransicionar("revisor_tecnico", tipo, "pendiente_revision", "validado")).toBe(true);
      expect(puedeTransicionar("revisor_tecnico", tipo, "pendiente_revision", "borrador")).toBe(true);
      expect(puedeTransicionar("revisor_tecnico", tipo, "borrador", "pendiente_revision")).toBe(false);
      expect(puedeTransicionar("revisor_tecnico", tipo, "validado", "publicado")).toBe(false);
      expect(puedeTransicionar("administrador_direccion", tipo, "validado", "publicado")).toBe(true);
      for (const de of ESTADOS) for (const a of ESTADOS) expect(puedeTransicionar("consulta_interna", tipo, de, a)).toBe(false);
    }
  });

  it("sin rol o con una familia desconocida no hay transición posible", () => {
    for (const t of TRANSICIONES) {
      expect(puedeTransicionar(null, "normativa", t.de, t.a)).toBe(false);
      expect(puedeTransicionar(undefined, "normativa", t.de, t.a)).toBe(false);
      expect(puedeTransicionar("superadministrador", "usuarios" as never, t.de, t.a)).toBe(false);
    }
  });

  it("transicionesDisponibles devuelve exactamente lo que el rol puede hacer desde cada estado", () => {
    const destinos = (rol: Rol | null, de: EstadoContenido) => transicionesDisponibles(rol, "normativa", de).map((t) => t.a).sort();

    expect(destinos("editor_contenidos", "borrador")).toEqual(["archivado", "pendiente_revision"]);
    expect(destinos("editor_contenidos", "pendiente_revision")).toEqual([]);
    expect(destinos("editor_contenidos", "validado")).toEqual([]);
    expect(destinos("editor_contenidos", "publicado")).toEqual([]);

    expect(destinos("revisor_tecnico", "borrador")).toEqual([]);
    expect(destinos("revisor_tecnico", "pendiente_revision")).toEqual(["borrador", "validado"]);
    expect(destinos("revisor_tecnico", "validado")).toEqual(["pendiente_revision"]);
    expect(destinos("revisor_tecnico", "publicado")).toEqual([]);

    expect(destinos("administrador_direccion", "validado")).toEqual(["archivado", "pendiente_revision", "publicado"]);
    expect(destinos("administrador_direccion", "publicado")).toEqual(["archivado", "validado"]);
    expect(destinos("superadministrador", "archivado")).toEqual(["borrador"]);

    for (const de of ESTADOS) {
      expect(destinos("consulta_interna", de)).toEqual([]);
      expect(destinos(null, de)).toEqual([]);
    }
    // Todo lo que devuelve sale del estado pedido y pasa puedeTransicionar.
    for (const rol of ROLES) {
      for (const tipo of TIPOS_CONTENIDO) {
        for (const de of ESTADOS) {
          for (const t of transicionesDisponibles(rol, tipo, de)) {
            expect(t.de).toBe(de);
            expect(puedeTransicionar(rol, tipo, t.de, t.a)).toBe(true);
          }
        }
      }
    }
  });

  it("puedeEditarEnEstado: lo validado, publicado o archivado sólo lo toca quien publica", () => {
    for (const tipo of TIPOS_CONTENIDO) {
      for (const estado of ["validado", "publicado", "archivado"] as const) {
        for (const rol of ROLES) expect(puedeEditarEnEstado(rol, tipo, estado)).toBe(puede(rol, permisoDe(tipo, "publicar")));
      }
      // Borrador: quien edita o publica (el revisor no).
      expect(puedeEditarEnEstado("editor_contenidos", tipo, "borrador")).toBe(true);
      expect(puedeEditarEnEstado("revisor_tecnico", tipo, "borrador")).toBe(false);
      expect(puedeEditarEnEstado("administrador_direccion", tipo, "borrador")).toBe(true);
      // Pendiente de revisión: también el revisor puede corregir.
      expect(puedeEditarEnEstado("editor_contenidos", tipo, "pendiente_revision")).toBe(true);
      expect(puedeEditarEnEstado("revisor_tecnico", tipo, "pendiente_revision")).toBe(true);
      // Sólo lectura y sin rol: nunca.
      for (const estado of ESTADOS) {
        expect(puedeEditarEnEstado("consulta_interna", tipo, estado)).toBe(false);
        expect(puedeEditarEnEstado(null, tipo, estado)).toBe(false);
      }
    }
  });

  it("rolesAsignables: sólo quien gestiona usuarios asigna roles, y sólo el superadministrador asigna superadministradores", () => {
    expect(rolesAsignables("superadministrador")).toEqual([...ROLES]);
    expect(rolesAsignables("administrador_direccion")).toEqual(ROLES.filter((r) => r !== "superadministrador"));
    for (const rol of ["editor_contenidos", "revisor_tecnico", "consulta_interna"] as const) expect(rolesAsignables(rol)).toEqual([]);
    expect(rolesAsignables(null)).toEqual([]);
    expect(rolesAsignables(undefined)).toEqual([]);
    expect(rolesAsignables("otro" as Rol)).toEqual([]);
  });
});

describe("coincidencia con el SQL de seguridad (20261202120200_seguridad.sql)", () => {
  it("los roles del seed son los mismos, con el mismo nombre y descripción", () => {
    const filas = tuplas(valoresDeInsert("roles"));
    expect(filas.map((f) => f[0])).toEqual([...ROLES]);
    for (const [clave, nombre, descripcion] of filas) {
      expect(esRol(clave)).toBe(true);
      expect(ROLES_INFO[clave as Rol]).toEqual({ nombre, descripcion });
    }
  });

  it("los permisos del seed son los mismos, con la misma descripción", () => {
    const filas = tuplas(valoresDeInsert("permissions"));
    expect(Object.fromEntries(filas.map(([clave, descripcion]) => [clave, descripcion]))).toEqual({ ...PERMISOS });
    expect(filas).toHaveLength(TODOS.length);
  });

  it("la matriz rol → permiso del seed es idéntica a PERMISOS_POR_ROL", () => {
    const pares = tuplas(bloque("matriz"));
    expect(pares.length).toBeGreaterThan(0);
    for (const par of pares) expect(par).toHaveLength(2);

    const enSql = pares.map(([rol, permiso]) => `${rol} · ${permiso}`);
    expect(new Set(enSql).size, "hay pares repetidos en el seed SQL").toBe(enSql.length);

    const enTs = ROLES.flatMap((rol) => PERMISOS_POR_ROL[rol].map((permiso) => `${rol} · ${permiso}`));
    expect([...enSql].sort()).toEqual([...enTs].sort());
  });

  it("el seed reescribe la matriz completa (no deja permisos viejos de una versión anterior)", () => {
    const borrado = sql.indexOf("delete from public.role_permissions;");
    const alta = sql.indexOf("insert into public.role_permissions");
    expect(borrado).toBeGreaterThan(-1);
    expect(alta).toBeGreaterThan(borrado);
  });

  it("la función transicion_permitida tiene exactamente las transiciones de TRANSICIONES", () => {
    const inicio = sql.indexOf("create or replace function public.transicion_permitida");
    expect(inicio).toBeGreaterThan(-1);
    // El bloque de transiciones tiene que estar dentro del cuerpo de esa función.
    const posBloque = sql.indexOf("-- transiciones:inicio");
    const finFuncion = sql.indexOf("$$;", inicio);
    expect(posBloque).toBeGreaterThan(inicio);
    expect(posBloque).toBeLessThan(finFuncion);

    const filas = tuplas(bloque("transiciones"));
    for (const f of filas) expect(f).toHaveLength(3);
    const enSql = filas.map(([de, a, requiere]) => `${de} > ${a} : ${requiere}`);
    const enTs = TRANSICIONES.map((t) => `${t.de} > ${t.a} : ${t.requiere}`);
    expect(new Set(enSql).size, "hay transiciones repetidas en el SQL").toBe(enSql.length);
    expect([...enSql].sort()).toEqual([...enTs].sort());
  });

  it("la función SQL arma el permiso igual que permisoDe(): familia || '.' || requiere", () => {
    const inicio = sql.indexOf("create or replace function public.transicion_permitida");
    const cuerpo = sql.slice(inicio, sql.indexOf("$$;", inicio));
    expect(cuerpo).toMatch(/tiene_permiso\(\s*transicion_permitida\.familia\s*\|\|\s*'\.'\s*\|\|\s*t\.requiere\s*\)/);
    expect(permisoDe("normativa", "publicar")).toBe("normativa.publicar");
  });

  it("los estados del flujo son los del tipo enumerado estado_contenido", () => {
    const esquema = readFileSync(fileURLToPath(new URL("../supabase/migrations/20261202120100_esquema.sql", import.meta.url)), "utf8");
    const m = /create type public\.estado_contenido as enum \(([^)]*)\)/.exec(esquema);
    expect(m).not.toBeNull();
    expect([...m![1].matchAll(/'([^']+)'/g)].map((x) => x[1])).toEqual([...ESTADOS]);
  });

  it("las familias de contenido que usan los triggers del SQL son las de TIPOS_CONTENIDO", () => {
    // Lista (tabla, familia) del bloque que crea los triggers controlar_flujo y las políticas RLS.
    const m = /for r in\s+select \* from \(values([\s\S]*?)\) as t \(tabla, familia\)/.exec(sql);
    expect(m).not.toBeNull();
    const familias = new Set(tuplas(m![1]).map((f) => f[1]));
    expect([...familias].sort()).toEqual([...TIPOS_CONTENIDO].sort());
  });
});
