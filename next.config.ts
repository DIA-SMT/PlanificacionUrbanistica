import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Render clásico (sin Cache Components): las páginas públicas se generan estáticas
  // a partir de data/extracted y sólo /admin y las rutas /api son dinámicas.
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // Las propuestas pasaron al eje «Asesoramiento técnico barrial».
    return [{ source: "/consultas/propuestas", destination: "/asesoramiento-barrial", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
