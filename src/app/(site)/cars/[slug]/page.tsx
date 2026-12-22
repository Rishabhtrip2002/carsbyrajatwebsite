import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCarBySlug, getSimilarCars, imageUrl } from "@/lib/cars";
import { carTitle, emi, formatKm, formatPrice, ownerLabel } from "@/lib/format";
import { getSettings, telHref, waHref, SITE_URL } from "@/lib/site";
import { Gallery } from "@/components/site/Gallery";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { CarSectionSlider } from "@/components/site/CarSectionSlider";
import { ViewBeacon } from "@/components/site/ViewBeacon";
import { EmiCalculator } from "@/components/site/EmiCalculator";
import { AdSlide } from "@/components/site/Ads";
import { adClickHref, getAds } from "@/lib/ads";
import { ShareCarPdfButton } from "@/components/site/ShareCarPdfButton";
import {
  CalendarIcon, CheckIcon, FuelIcon, GaugeIcon, GearIcon, PhoneIcon, ShieldIcon, UserIcon, WhatsAppIcon, CarIcon, DocIcon, PinIcon,
} from "@/components/icons";

export const dynamic = "force-dynamic";
export const dynamicParams = true;
export async function generateStaticParams() {
  return []; // rendered on first request, then cached (ISR)
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const car = await getCarBySlug(slug);
  if (!car) return { title: "Car not found", robots: { index: false } };
  const title = `${carTitle(car)} for Sale in Nagpur – ${formatPrice(car.price)}`;
  const description = `Buy used ${carTitle(car)}, ${formatKm(car.kmDriven)}, ${car.fuel}, ${car.transmission}, ${ownerLabel(car.owners)}. Inspected car at ${formatPrice(car.price)} from Cars By Rajat, Nagpur.`;
  const img = car.images[0];
  return {
    title,
    description,
    alternates: { canonical: `/cars/${car.slug}` },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/cars/${car.slug}`,
      images: img ? [{ url: imageUrl(img.file, 1200), width: img.width, height: img.height, alt: carTitle(car) }] : undefined,
    },
  };
}

export default async function CarPage({ params }: { params: Params }) {
  const { slug } = await params;
  const car = await getCarBySlug(slug);
  if (!car) notFound();
  const [similar, s, ads] = await Promise.all([getSimilarCars(car.id, car.brand, car.price), getSettings(), getAds("CAR_PAGE")]);
  // Rotate between live ads per car so every car page doesn't show the same one.
  const ad = ads.length ? ads[[...car.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % ads.length] : null;
  const title = carTitle(car);
  const sold = car.status === "SOLD";
  const features = (car.features || "").split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
  const pageUrl = `${SITE_URL}/cars/${car.slug}`;
  const waText = `Hi Cars By Rajat, I'm interested in the ${title} (${formatPrice(car.price)}). ${pageUrl}`;

  const pdfCar = {
    id: car.id,
    slug: car.slug,
    brand: car.brand,
    model: car.model,
    variant: car.variant,
    year: car.year,
    price: car.price,
    kmDriven: car.kmDriven,
    fuel: car.fuel,
    transmission: car.transmission,
    bodyType: car.bodyType,
    owners: car.owners,
    color: car.color,
    regState: car.regState,
    insurance: car.insurance,
    description: car.description,
    features: car.features,
    status: car.status,
    images: car.images.map((i) => ({ file: i.file, width: i.width, height: i.height })),
  };
  const pdfDealer = {
    phone: s.phone,
    whatsapp: s.whatsapp,
    address: s.address,
    pageUrl,
  };

  const specs = [
    { icon: CalendarIcon, k: "Year", v: String(car.year) },
    { icon: GaugeIcon, k: "KM", v: formatKm(car.kmDriven) },
    { icon: FuelIcon, k: "Fuel", v: car.fuel },
    { icon: GearIcon, k: "Gearbox", v: car.transmission },
    { icon: UserIcon, k: "Owner", v: ownerLabel(car.owners) },
    car.bodyType && { icon: CarIcon, k: "Body", v: car.bodyType },
    car.regState && { icon: PinIcon, k: "RTO", v: car.regState },
    car.insurance && { icon: ShieldIcon, k: "Insurance", v: car.insurance },
    car.color && { icon: DocIcon, k: "Colour", v: car.color },
  ].filter(Boolean) as { icon: typeof CalendarIcon; k: string; v: string }[];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Car",
    name: title,
    brand: { "@type": "Brand", name: car.brand },
    model: car.model,
    vehicleModelDate: String(car.year),
    mileageFromOdometer: { "@type": "QuantitativeValue", value: car.kmDriven, unitCode: "KMT" },
    fuelType: car.fuel,
    vehicleTransmission: car.transmission,
    numberOfPreviousOwners: car.owners,
    itemCondition: "https://schema.org/UsedCondition",
    image: car.images.map((i) => `${SITE_URL}${imageUrl(i.file, 1200)}`),
    url: pageUrl,
    offers: {
      "@type": "Offer",
      price: car.price,
      priceCurrency: "INR",
      availability: sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      seller: { "@type": "AutoDealer", name: "Cars By Rajat" },
    },
  };

  return (
    <>
      <div className="container-x pb-8 pt-4 sm:pb-12 sm:pt-6">
        <nav aria-label="Breadcrumb" className="truncate text-xs text-ink-500 sm:text-sm">
          <Link href="/" className="hover:text-ink-900">Home</Link> <span aria-hidden>/</span>{" "}
          <Link href="/cars" className="hover:text-ink-900">Buy Cars</Link> <span aria-hidden>/</span>{" "}
          <span className="text-ink-900">{car.brand} {car.model}</span>
        </nav>

        <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-x-8">
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <Gallery
              images={car.images}
              title={title}
              overlay={
                <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-ink-950/80 via-ink-950/30 to-transparent px-3 pb-3 pt-12 sm:block">
                  <dl className="pointer-events-auto flex flex-wrap gap-1">
                    {specs.map((x) => (
                      <div key={x.k} className="shrink-0 rounded-lg bg-white/15 px-2 py-1 ring-1 ring-inset ring-white/20 backdrop-blur-md">
                        <dt className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-white/65">
                          <x.icon size={10} className="shrink-0 text-brand-300" /> {x.k}
                        </dt>
                        <dd className="whitespace-nowrap text-xs font-semibold text-white">{x.v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              }
            />
            {/* Phones: specs sit below the photo so they never cover the car */}
            <dl className="mt-3 grid grid-cols-3 gap-1.5 sm:hidden">
              {specs.map((x) => (
                <div key={x.k} className="min-w-0 rounded-lg bg-ink-50 px-2 py-1.5 ring-1 ring-inset ring-ink-100">
                  <dt className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-ink-500">
                    <x.icon size={10} className="shrink-0 text-brand-600" /> {x.k}
                  </dt>
                  <dd className="truncate text-xs font-semibold text-ink-900">{x.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <aside className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            <div className="card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <h1 className="font-display text-xl font-extrabold leading-tight tracking-tight text-ink-900 sm:text-2xl">{title}</h1>
                {car.status !== "AVAILABLE" && (
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${sold ? "bg-ink-900 text-white" : "bg-brand-300 text-ink-900"}`}>
                    {sold ? "Sold" : "Booked"}
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  {car.oldPrice && car.oldPrice > car.price && (
                    <p className="mb-1 text-sm text-ink-400 line-through">{formatPrice(car.oldPrice)}</p>
                  )}
                  <p className="font-display text-2xl font-extrabold leading-none text-ink-900 sm:text-3xl">{formatPrice(car.price)}</p>
                </div>
                {!sold && (
                  <p className="text-right text-xs text-ink-500">
                    EMI from <span className="block font-display text-base font-bold text-brand-600">₹{emi(car.price).toLocaleString("en-IN")}/mo*</span>
                  </p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
                <a href={telHref(s.phone)} className="btn-dark min-w-0 !gap-1.5 !px-2.5 !py-2.5 max-[359px]:text-sm"><PhoneIcon size={17} className="shrink-0" /> Call</a>
                <a href={waHref(s.whatsapp, waText)} target="_blank" rel="noopener noreferrer" className="btn-wa min-w-0 !gap-1.5 !px-2.5 !py-2.5 max-[359px]:text-sm"><WhatsAppIcon size={17} className="shrink-0" /> WhatsApp</a>
                <ShareCarPdfButton car={pdfCar} dealer={pdfDealer} variant="icon" />
              </div>

              <div id="enquire" className="mt-4 scroll-mt-24 border-t border-ink-100 pt-4">
                {!sold ? (
                  <>
                    <p className="mb-2 text-sm font-bold text-ink-900">Get best price or book a test drive</p>
                    <EnquiryForm lockedCar={{ id: car.id, label: title }} whatsapp={s.whatsapp} dense />
                  </>
                ) : (
                  <div className="text-center">
                    <p className="text-sm font-semibold text-ink-900">This car has been sold.</p>
                    <Link href="/cars" className="btn-brand mt-3 !py-2.5 text-sm">See available cars</Link>
                  </div>
                )}
              </div>
              {!sold && <p className="mt-3 text-[10px] text-ink-400">*Indicative EMI at 9.5% p.a. for 60 months with 80% funding.</p>}
            </div>
          </aside>

            {(features.length > 0 || car.description) && (
              <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-2">
                {features.length > 0 && (
                  <section aria-labelledby="feat-h">
                    <h2 id="feat-h" className="text-xs font-bold uppercase tracking-wider text-ink-500">Features</h2>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {features.map((ft) => (
                        <li key={ft} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-100">
                          <CheckIcon size={12} className="shrink-0" /> {ft}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {car.description && (
                  <section aria-labelledby="desc-h">
                    <h2 id="desc-h" className="text-xs font-bold uppercase tracking-wider text-ink-500">About this car</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">{car.description}</p>
                  </section>
                )}
              </div>
            )}
        </div>
      </div>

      {!sold && (
        <section className="border-t border-slate-200/80 py-10 sm:py-14" aria-label="EMI calculator">
          <div className="container-x">
            <EmiCalculator price={car.price} carTitle={title} whatsapp={s.whatsapp} />
          </div>
        </section>
      )}

      {ad && (
        <section className="border-t border-slate-200/80 py-8 sm:py-12" aria-label="Offer">
          <div className="container-x">
            <AdSlide ad={{ ...ad, imageSrc: ad.image ? imageUrl(ad.image, 1200) : null, href: adClickHref(ad.id) }} />
          </div>
        </section>
      )}

      {similar.length > 0 && (
        <section className="border-t border-slate-200/80 bg-slate-50 py-10 sm:py-14" aria-label="Similar cars">
          <div className="container-x">
            <CarSectionSlider
              eyebrow="You may also like"
              title="Similar cars"
              subtitle={`Same brand or similar budget as this ${car.model}`}
              cars={similar}
              viewAllHref="/cars"
              viewAllText="View all cars"
              whatsapp={s.whatsapp}
            />
          </div>
        </section>
      )}
      <ViewBeacon id={car.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
