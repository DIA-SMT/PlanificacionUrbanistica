// Proxy de Next.js 16 (antes "middleware"). Corre sólo sobre /admin/**:
//   1. refresca la sesión de Supabase y reescribe las cookies;
//   2. si no hay sesión, manda a /admin/ingresar.
// Es un filtro temprano, no la barrera de seguridad: cada página y cada Server Action
// vuelve a verificar sesión y permiso, y la base aplica Row Level Security.
// Las rutas públicas no pasan por acá y no requieren sesión.
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const INGRESO = "/admin/ingresar";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Sin base configurada el panel muestra la pantalla de "configuración pendiente".
  if (!url || !anonKey) return NextResponse.next();

  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(lista, encabezados) {
        for (const { name, value } of lista) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
        // Una respuesta que escribe cookies de sesión no debe quedar en ninguna caché.
        for (const [clave, valor] of Object.entries(encabezados ?? {})) respuesta.headers.set(clave, valor);
      },
    },
  });

  let autenticado = false;
  try {
    // getClaims verifica la firma del token (y lo refresca si venció).
    const { data, error } = await supabase.auth.getClaims();
    autenticado = !error && Boolean(data?.claims?.sub);
  } catch {
    autenticado = false;
  }

  const ruta = request.nextUrl.pathname;
  const esIngreso = ruta === INGRESO;

  const redirigir = (destino: URL) => {
    const r = NextResponse.redirect(destino);
    for (const c of respuesta.cookies.getAll()) r.cookies.set(c);
    r.headers.set("Cache-Control", "private, no-store");
    return r;
  };

  if (!autenticado && !esIngreso) {
    const destino = new URL(INGRESO, request.url);
    if (ruta !== "/admin") destino.searchParams.set("siguiente", ruta);
    return redirigir(destino);
  }
  // Con sesión, /admin/ingresar redirige al panel desde la propia página (que valida la sesión
  // contra el servidor de Auth). Hacerlo acá podría armar un bucle si el token ya no es válido.

  return respuesta;
}

export const config = {
  matcher: ["/admin/:path*"],
};
