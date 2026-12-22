import type { Metadata } from "next";
import { getSettings, telHref } from "@/lib/site";
import { PageHero } from "@/components/site/PageHero";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Cars By Rajat collects, uses and protects your personal information.",
  alternates: { canonical: "/privacy-policy" },
};

export default async function PrivacyPage() {
  const s = await getSettings();
  return (
    <>
      <PageHero crumb="Privacy Policy" eyebrow="Legal" title="Privacy Policy" intro="Last updated: November 2026" />
      <article className="container-x max-w-3xl space-y-6 py-14 leading-relaxed text-ink-700 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink-900 [&_li]:ml-5 [&_li]:list-disc">
        <p>
          Cars By Rajat (&quot;we&quot;, &quot;us&quot;) respects your privacy. This policy explains what information we collect through this
          website and how we use it, in line with the Digital Personal Data Protection Act, 2023 (India).
        </p>
        <h2>Information we collect</h2>
        <ul>
          <li>Details you submit in our forms: name, mobile number, email (optional), city, the car you are interested in, details of a car you wish to sell, and your message.</li>
          <li>Technical data: a one-way hashed (anonymised) form of your IP address used only for spam and abuse prevention.</li>
          <li>Analytics data (only if you click &quot;Accept all&quot; on the cookie banner): anonymised usage statistics via Google Analytics.</li>
        </ul>
        <h2>How we use it</h2>
        <ul>
          <li>To respond to your enquiry by phone, WhatsApp or email.</li>
          <li>To arrange test drives, evaluations, finance or paperwork you request.</li>
          <li>To improve our website and prevent spam or misuse.</li>
        </ul>
        <p>We do not sell or rent your personal data to anyone.</p>
        <h2>Cookies</h2>
        <p>
          We use essential storage to remember your cookie choice and keep the admin area secure. Analytics cookies are set only with your
          consent. You can change your choice anytime by clearing your browser&apos;s site data.
        </p>
        <h2>Sharing</h2>
        <p>
          We may share your details with banks/NBFCs or insurers only when you ask us to arrange finance or insurance, and with service
          providers that host this website, under confidentiality obligations.
        </p>
        <h2>Retention &amp; security</h2>
        <p>
          Enquiry data is retained for as long as needed to serve you and meet legal obligations, then deleted. We use encryption in
          transit (HTTPS), access controls and regular backups to protect your data.
        </p>
        <h2>Your rights</h2>
        <p>
          You may request access, correction or deletion of your data at any time by contacting us at{" "}
          <a className="font-semibold text-ink-900 underline" href={telHref(s.phone)}>{s.phone}</a>
          {s.email && (
            <>
              {" "}or <a className="font-semibold text-ink-900 underline" href={`mailto:${s.email}`}>{s.email}</a>
            </>
          )}
          .
        </p>
      </article>
    </>
  );
}
