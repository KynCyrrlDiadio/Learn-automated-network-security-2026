// The business name and profile picture, in one place.
import Image from "next/image";
import Link from "next/link";
import punk from "@/assets/punk-0506.png";

export const BRAND_NAME = "Punk #0506 Network Services";

/** The profile picture. Pixel art, so it is scaled without smoothing. */
export function BrandAvatar({ size, priority }: { size: number; priority?: boolean }) {
  return (
    <Image
      src={punk}
      alt=""
      width={size}
      height={size}
      priority={priority}
      className="rounded-md [image-rendering:pixelated]"
    />
  );
}

/** Picture + name, linking to `href`. Used in every page header. */
export function BrandLink({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 text-lg font-bold tracking-tight">
      <BrandAvatar size={36} priority />
      <span>{BRAND_NAME}</span>
    </Link>
  );
}
