import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function BackLink({ href }: { href: string }) {
  const tc = await getTranslations("common");
  return (
    <Link href={href} className="btn-secondary flex items-center gap-1.5 text-sm py-1.5">
      <ArrowLeft size={14} /> {tc("volver")}
    </Link>
  );
}
