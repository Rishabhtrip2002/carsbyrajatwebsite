import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { AdForm } from "@/components/admin/AdForm";
import { adCarOptions } from "../data";

export const metadata = { title: "New ad" };

export default async function NewAdPage() {
  await requireUser();
  return (
    <>
      <PageHeader title="New ad" subtitle="Promote an offer or a car on the website." action={<Link href="/admin/ads" className="btn-outline">← All ads</Link>} />
      <AdForm cars={await adCarOptions()} />
    </>
  );
}
