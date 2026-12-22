import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { imageUrl } from "@/lib/format";
import { PageHeader } from "@/components/admin/ui";
import { AdForm } from "@/components/admin/AdForm";
import { adCarOptions, istDay } from "../data";

export const metadata = { title: "Edit ad" };

export default async function EditAdPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const prisma = await db();
  const ad = await prisma.ad.findUnique({ where: { id } });
  if (!ad) notFound();
  return (
    <>
      <PageHeader title="Edit ad" subtitle={`${ad.clicks.toLocaleString("en-IN")} clicks so far`} action={<Link href="/admin/ads" className="btn-outline">← All ads</Link>} />
      <AdForm
        cars={await adCarOptions()}
        initial={{
          id: ad.id,
          title: ad.title,
          subtitle: ad.subtitle,
          cta: ad.cta,
          href: ad.href,
          placement: ad.placement,
          carId: ad.carId,
          startsAt: istDay(ad.startsAt),
          endsAt: istDay(ad.endsAt),
          active: ad.active,
          imageSrc: ad.image ? imageUrl(ad.image, 1200) : null,
        }}
      />
    </>
  );
}
