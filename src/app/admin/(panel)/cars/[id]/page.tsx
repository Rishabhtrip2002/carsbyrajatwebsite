import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { carTitle, timeAgo } from "@/lib/format";
import { PageHeader, Pill } from "@/components/admin/ui";
import { CarForm } from "@/components/admin/CarForm";

export const metadata = { title: "Edit car" };

export default async function EditCarPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireUser();
  const { id } = await params;
  const { created } = await searchParams;
  const prisma = await db();
  const car = await prisma.car.findUnique({
    where: { id },
    include: { images: { orderBy: { position: "asc" }, select: { id: true, file: true } }, _count: { select: { enquiries: true } } },
  });
  if (!car) notFound();

  return (
    <>
      <Link href="/admin/cars" className="text-sm font-semibold text-ink-500 hover:text-ink-900">← All cars</Link>
      <div className="mt-3">
        <PageHeader
          title={carTitle(car)}
          subtitle={`Updated ${timeAgo(car.updatedAt)} · ${car.views} views · ${car._count.enquiries} enquiries`}
          action={
            <span className="flex items-center gap-2">
              <Pill value={car.status} />
              {car._count.enquiries > 0 && (
                <Link href={`/admin/leads?car=${car.id}`} className="btn-outline !py-2">View enquiries</Link>
              )}
            </span>
          }
        />
      </div>
      {created && (
        <p role="status" className="mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Car published! It is now live on the website.{" "}
          {car.status !== "HIDDEN" && <a href={`/cars/${car.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">View it ↗</a>}
        </p>
      )}
      <CarForm initial={{ ...car, images: car.images }} />
    </>
  );
}
