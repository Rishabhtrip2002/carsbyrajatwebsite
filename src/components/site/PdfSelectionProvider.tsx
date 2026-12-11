"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CloseIcon,
  DocIcon,
  DownloadIcon,
  ShareIcon,
  TrashIcon,
  WhatsAppIcon,
} from "@/components/icons";
import {
  generateCarPdfBrochure,
  type PdfCarData,
  type PdfDealerInfo,
} from "@/lib/carPdf";
import { imageUrl } from "@/lib/format";
import { carTitle, formatPrice } from "@/lib/format";

export type SelectedPdfCar = {
  id?: string;
  slug: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number;
  price: number;
  kmDriven: number;
  fuel: string;
  transmission: string;
  bodyType?: string | null;
  owners: number;
  status: string;
  regState: string | null;
  images: { file: string; width?: number; height?: number }[];
};

type PdfSelectionContextValue = {
  selectedCars: SelectedPdfCar[];
  selectionMode: boolean;
  isSelected: (slug: string) => boolean;
  toggleCar: (car: SelectedPdfCar) => void;
  removeCar: (slug: string) => void;
  clearSelection: () => void;
  maxCars: number;
};

const MAX_PDF_CARS = 15;
const STORAGE_KEY = "cbr_pdf_selection";

const PdfSelectionContext = createContext<PdfSelectionContextValue>({
  selectedCars: [],
  selectionMode: false,
  isSelected: () => false,
  toggleCar: () => {},
  removeCar: () => {},
  clearSelection: () => {},
  maxCars: MAX_PDF_CARS,
});

export function usePdfSelection() {
  return useContext(PdfSelectionContext);
}

/** One generated PDF per car — never merged. */
type CarPdf = {
  slug: string;
  title: string;
  price: number;
  file: File;
  blobUrl: string;
  pageCount: number;
};

type Batch = { signature: string; pdfs: CarPdf[] };

const canShareFiles = (files: File[]) =>
  typeof navigator !== "undefined" &&
  typeof navigator.share === "function" &&
  typeof navigator.canShare === "function" &&
  navigator.canShare({ files });

const downloadPdf = (p: CarPdf) => {
  const a = document.createElement("a");
  a.href = p.blobUrl;
  a.download = p.file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Same-named cars (identical year/make/model/variant) get a numeric suffix so files don't overwrite each other. */
function uniqueFile(file: File, used: Set<string>) {
  let name = file.name;
  for (let n = 2; used.has(name); n++) name = file.name.replace(/\.pdf$/, `_${n}.pdf`);
  used.add(name);
  return name === file.name ? file : new File([file], name, { type: file.type });
}

function toPdfData(c: SelectedPdfCar): PdfCarData {
  return {
    id: c.id || c.slug,
    slug: c.slug,
    brand: c.brand,
    model: c.model,
    variant: c.variant,
    year: c.year,
    price: c.price,
    kmDriven: c.kmDriven,
    fuel: c.fuel,
    transmission: c.transmission,
    bodyType: c.bodyType ?? null,
    owners: c.owners,
    color: null,
    regState: c.regState,
    insurance: null,
    description: null,
    features: null,
    status: c.status,
    images: c.images,
  };
}

export function PdfSelectionProvider({
  children,
  dealer,
}: {
  children: ReactNode;
  dealer: PdfDealerInfo;
}) {
  const [selectedCars, setSelectedCars] = useState<SelectedPdfCar[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [listExpanded, setListExpanded] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const loading = progress !== null;

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSelectedCars(parsed.slice(0, MAX_PDF_CARS));
      }
    } catch {
      // ignore
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selectedCars));
    } catch {
      // ignore
    }
  }, [selectedCars, hydrated]);

  useEffect(() => {
    return () => batch?.pdfs.forEach((p) => URL.revokeObjectURL(p.blobUrl));
  }, [batch]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const isSelected = useCallback(
    (slug: string) => selectedCars.some((c) => c.slug === slug),
    [selectedCars]
  );

  const toggleCar = useCallback((car: SelectedPdfCar) => {
    setSelectedCars((prev) => {
      if (prev.some((c) => c.slug === car.slug)) return prev.filter((c) => c.slug !== car.slug);
      if (prev.length >= MAX_PDF_CARS) {
        setToast(`You can select up to ${MAX_PDF_CARS} cars at a time.`);
        return prev;
      }
      return [...prev, car];
    });
  }, []);

  const removeCar = useCallback((slug: string) => {
    setSelectedCars((prev) => prev.filter((c) => c.slug !== slug));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedCars([]);
    setListExpanded(false);
  }, []);

  const shareText = (pdfs: CarPdf[]) =>
    `Car details from Cars By Rajat, Nagpur:\n${pdfs
      .map((p, i) => `${i + 1}. ${p.title} (${formatPrice(p.price)})`)
      .join("\n")}\n\nExplore more: ${dealer.pageUrl}`;

  const buildPdfs = async (): Promise<CarPdf[]> => {
    const signature = selectedCars.map((c) => c.slug).join("|");
    if (batch?.signature === signature) return batch.pdfs;

    let fullCars: PdfCarData[] = [];
    try {
      const resp = await fetch("/api/cars/pdf-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slugs: selectedCars.map((c) => c.slug) }),
      });
      if (resp.ok) {
        const json = await resp.json();
        if (Array.isArray(json.cars)) fullCars = json.cars;
      }
    } catch {
      // fall back to card data below
    }
    const bySlug = new Map(fullCars.map((c) => [c.slug, c]));
    const cars = selectedCars.map((c) => bySlug.get(c.slug) ?? toPdfData(c));

    // One at a time keeps memory flat on low-end phones.
    const pdfs: CarPdf[] = [];
    const used = new Set<string>();
    setProgress({ done: 0, total: cars.length });
    for (const car of cars) {
      const res = await generateCarPdfBrochure(car, dealer);
      const file = uniqueFile(res.file, used);
      pdfs.push({
        slug: car.slug,
        title: carTitle(car),
        price: car.price,
        file,
        blobUrl: URL.createObjectURL(file),
        pageCount: res.pageCount,
      });
      setProgress({ done: pdfs.length, total: cars.length });
    }
    setBatch({ signature, pdfs });
    return pdfs;
  };

  /** Shares every PDF as its own attachment. Returns false if the browser refused. */
  const shareAll = async (pdfs: CarPdf[]) => {
    try {
      await navigator.share({ files: pdfs.map((p) => p.file), title: "Car Details", text: shareText(pdfs) });
      setToast(pdfs.length === 1 ? "PDF shared!" : `${pdfs.length} PDFs shared!`);
      return true;
    } catch (err) {
      // AbortError = user closed the share sheet; that's not a failure.
      return err instanceof Error && err.name === "AbortError";
    }
  };

  const downloadAll = async (pdfs: CarPdf[]) => {
    for (const [i, p] of pdfs.entries()) {
      if (i > 0) await wait(450); // browsers drop back-to-back downloads
      downloadPdf(p);
    }
  };

  /** Drawer buttons run on a fresh tap; if the browser still refuses (e.g. size limit), download instead. */
  const shareOrDownload = async (pdfs: CarPdf[]) => {
    if (await shareAll(pdfs)) return true;
    setToast("Sharing failed, downloading instead.");
    await downloadAll(pdfs);
    return false;
  };

  const handleShare = async () => {
    if (selectedCars.length === 0 || loading) return;
    let pdfs: CarPdf[];
    try {
      pdfs = await buildPdfs();
    } catch {
      setToast("Failed to create PDFs. Please try again.");
      return;
    } finally {
      setProgress(null);
    }

    const files = pdfs.map((p) => p.file);
    const supported = canShareFiles(files);
    setCanNativeShare(supported);

    // Building can outlast the tap's user-activation window; if share is refused, the drawer's button re-asks with a fresh tap.
    if (supported && (await shareAll(pdfs))) return;
    if (!supported) void downloadAll(pdfs);
    setDrawerOpen(true);
  };

  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Shortlisted Cars from Cars By Rajat, Nagpur:\n${selectedCars
      .map((c, i) => `${i + 1}. ${carTitle(c)} - ${formatPrice(c.price)} (${c.fuel}, ${c.transmission})`)
      .join("\n")}\n\nView all cars: ${dealer.pageUrl}`
  )}`;

  const n = selectedCars.length;

  return (
    <PdfSelectionContext.Provider
      value={{
        selectedCars,
        selectionMode: n > 0,
        isSelected,
        toggleCar,
        removeCar,
        clearSelection,
        maxCars: MAX_PDF_CARS,
      }}
    >
      {children}

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-48 lg:bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating selection dock */}
      <AnimatePresence>
        {n > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="fixed bottom-[72px] lg:bottom-6 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2"
          >
            <AnimatePresence>
              {listExpanded && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  className="mb-2 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"
                >
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Selected ({n}/{MAX_PDF_CARS}) · 1 PDF each
                    </span>
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700"
                    >
                      <TrashIcon size={12} /> Clear all
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {selectedCars.map((c) => (
                      <div key={c.slug} className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-200">
                          {c.images[0] && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={imageUrl(c.images[0].file, 480)} alt={carTitle(c)} className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900">{carTitle(c)}</p>
                          <p className="text-[11px] font-semibold text-brand-600">{formatPrice(c.price)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCar(c.slug)}
                          aria-label={`Remove ${carTitle(c)}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                        >
                          <CloseIcon size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800/80 bg-ink-950/95 px-3 py-2 text-white shadow-[0_18px_45px_-12px_rgba(11,13,18,0.65)] backdrop-blur-xl sm:px-4 sm:py-2.5">
              <button
                type="button"
                onClick={() => setListExpanded((v) => !v)}
                aria-expanded={listExpanded}
                className="flex min-h-11 min-w-0 items-center gap-2.5 text-left"
              >
                <div className="hidden sm:flex -space-x-2">
                  {selectedCars.slice(0, 3).map((c) => (
                    <span key={c.slug} className="inline-block h-8 w-8 overflow-hidden rounded-full border-2 border-ink-950 bg-slate-700">
                      {c.images[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl(c.images[0].file, 480)} alt="" className="h-full w-full object-cover" />
                      )}
                    </span>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold leading-tight sm:text-sm">
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1.5 text-[11px] font-extrabold text-ink-950">
                      {n}
                    </span>
                    <span className="truncate">
                      <span className="hidden sm:inline">{n === 1 ? "Car " : "Cars "}</span>Selected
                    </span>
                    <span className="text-[11px] font-semibold text-brand-300">{listExpanded ? "Hide" : "View"}</span>
                  </p>
                  <p className="hidden text-[11px] text-slate-400 sm:block">Each car is shared as its own PDF</p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={clearSelection}
                  aria-label="Clear selected cars"
                  className="min-h-11 rounded-xl border border-white/15 px-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  Clear
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={loading}
                  onClick={handleShare}
                  className="btn-shimmer inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-gradient px-3 text-xs font-extrabold text-ink-950 shadow-md transition disabled:opacity-70 sm:px-3.5 sm:text-sm"
                >
                  {progress ? (
                    <>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-950 border-t-transparent" />
                      <span>PDF {Math.min(progress.done + 1, progress.total)}/{progress.total}…</span>
                    </>
                  ) : (
                    <>
                      <ShareIcon size={15} />
                      <span className="sm:hidden">{n === 1 ? "Share PDF" : `Share ${n} PDFs`}</span>
                      <span className="hidden sm:inline">{n === 1 ? "Share PDF" : "Share Separate PDFs"}</span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick share drawer: one row per car PDF */}
      <AnimatePresence>
        {drawerOpen && batch && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Your car PDFs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                    <DocIcon size={20} />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {batch.pdfs.length} {batch.pdfs.length === 1 ? "PDF" : "Separate PDFs"} Ready
                    </h3>
                    <p className="text-xs text-slate-500">One file per car</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                  aria-label="Close"
                >
                  <CloseIcon size={20} />
                </button>
              </div>

              <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto px-4">
                {batch.pdfs.map((p) => (
                  <li key={p.file.name} className="flex items-center gap-3 py-2.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-[10px] font-extrabold text-rose-600">PDF</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-900">{p.file.name}</span>
                      <span className="text-[11px] text-slate-500">
                        {formatPrice(p.price)} · {p.pageCount} {p.pageCount === 1 ? "page" : "pages"} · {(p.file.size / 1048576).toFixed(1)} MB
                      </span>
                    </span>
                    {canNativeShare && (
                      <button
                        type="button"
                        onClick={() => void shareOrDownload([p])}
                        aria-label={`Share ${p.file.name}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
                      >
                        <ShareIcon size={17} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadPdf(p)}
                      aria-label={`Download ${p.file.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      <DownloadIcon size={17} />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="space-y-2 border-t border-slate-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {canNativeShare && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (await shareOrDownload(batch.pdfs)) setDrawerOpen(false);
                    }}
                    className="btn-shimmer flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-gradient px-4 text-sm font-bold text-ink-950 shadow-sm"
                  >
                    <ShareIcon size={18} />
                    <span>Share all {batch.pdfs.length} PDFs</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void downloadAll(batch.pdfs)}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <DownloadIcon size={18} />
                  <span>Download all {batch.pdfs.length} PDFs</span>
                </button>
                <a
                  href={waShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  <WhatsAppIcon size={18} />
                  <span>Send summary on WhatsApp</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PdfSelectionContext.Provider>
  );
}
