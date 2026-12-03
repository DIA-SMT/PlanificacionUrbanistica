import Image from "next/image";

/**
 * Retrato oficial de Migue, el mismo que usa UrbanIA (public/migue/migue-cara.png de ese
 * repositorio). Se usa tal cual: no se redibuja ni se reemplaza por otra mascota.
 * NEXT_PUBLIC_MIGUE_AVATAR (o el avatar cargado desde el panel) lo reemplaza si la Dirección
 * provee otra versión oficial.
 */
export const MIGUE_AVATAR_OFICIAL = "/brand/migue.png";

export function MigueAvatar({ src = MIGUE_AVATAR_OFICIAL, className = "", tamano = 48 }: { src?: string | null; className?: string; tamano?: number }) {
  const url = src || MIGUE_AVATAR_OFICIAL;
  return (
    <span className={`migue-avatar ${className}`} style={{ width: tamano, height: tamano }} aria-hidden>
      {url.startsWith("/") ? (
        <Image src={url} alt="" width={tamano * 2} height={tamano * 2} sizes={`${tamano}px`} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- avatar externo configurado por la Dirección, de tamaño desconocido
        <img src={url} alt="" />
      )}
    </span>
  );
}
