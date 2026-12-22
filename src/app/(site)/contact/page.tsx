import type { Metadata } from "next";
import { getSettings, telHref, waHref } from "@/lib/site";
import { PageHero } from "@/components/site/PageHero";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { ClockIcon, InstagramIcon, MailIcon, PhoneIcon, PinIcon, WhatsAppIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contact Us – Call, WhatsApp or Visit",
  description: "Contact Cars By Rajat, Nagpur. Call, WhatsApp or send a message to enquire about used cars, test drives, finance or selling your car.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const s = await getSettings();
  const items = [
    { icon: PhoneIcon, label: "Call us", value: s.phone, href: telHref(s.phone) },
    { icon: WhatsAppIcon, label: "WhatsApp", value: "Chat instantly", href: waHref(s.whatsapp, "Hi Cars By Rajat!"), ext: true },
    s.email && { icon: MailIcon, label: "Email", value: s.email, href: `mailto:${s.email}` },
    s.instagram && { icon: InstagramIcon, label: "Instagram", value: "@carsbyrajat", href: s.instagram, ext: true },
    { icon: PinIcon, label: "Visit", value: s.address, href: s.mapUrl, ext: true },
    s.hours && { icon: ClockIcon, label: "Working hours", value: s.hours },
  ].filter(Boolean) as { icon: typeof PhoneIcon; label: string; value: string; href?: string; ext?: boolean }[];

  return (
    <>
      <PageHero crumb="Contact" eyebrow="We're here to help" title="Let's find your next car." intro="Call, WhatsApp or drop a message — we usually reply within minutes." />
      <section className="py-14 sm:py-20">
        <div className="container-x grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="grid content-start gap-3 sm:grid-cols-2">
            {items.map((it) => {
              const inner = (
                <>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-900 text-brand-300"><it.icon size={20} /></span>
                  <span className="min-w-0">
                    <span className="block text-xs uppercase tracking-wider text-ink-500">{it.label}</span>
                    <span className="block break-words font-semibold text-ink-900">{it.value}</span>
                  </span>
                </>
              );
              const cls = "flex items-center gap-4 rounded-2xl border border-ink-100 bg-white p-5 transition hover:border-brand-400 hover:shadow-card";
              return it.href ? (
                <a key={it.label} href={it.href} className={cls} {...(it.ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a>
              ) : (
                <div key={it.label} className={cls}>{inner}</div>
              );
            })}
          </div>
          <div className="card p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-ink-900">Send us a message</h2>
            <p className="mb-6 mt-1 text-sm text-ink-500">We&apos;ll get back to you shortly.</p>
            <EnquiryForm type="CONTACT" whatsapp={s.whatsapp} />
          </div>
        </div>
      </section>
    </>
  );
}
