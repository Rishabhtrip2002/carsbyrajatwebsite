"use client";

import { jsPDF } from "jspdf";
import { carTitle, emi, formatKm, formatPrice, ownerLabel } from "@/lib/format";

export type PdfCarData = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number;
  price: number;
  kmDriven: number;
  fuel: string;
  transmission: string;
  bodyType: string | null;
  owners: number;
  color: string | null;
  regState: string | null;
  insurance: string | null;
  description: string | null;
  features: string | null;
  status: string;
  images: { file: string; width?: number; height?: number }[];
};

export type PdfDealerInfo = {
  phone: string;
  whatsapp: string;
  address: string;
  pageUrl: string;
};

type LoadedImage = {
  dataUrl: string;
  width: number;
  height: number;
};

/** Replace characters outside standard WinAnsi range so jsPDF built-in Helvetica renders cleanly. */
function cleanPdfText(input: string): string {
  return input
    .replace(/₹/g, "Rs. ")
    .replace(/[—–]/g, "-")
    .replace(/[•·]/g, " | ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\n\r\t\xA0-\xFF]/g, "")
    .trim();
}

function pdfPrice(inr: number): string {
  return formatPrice(inr).replace("₹", "Rs. ");
}

async function loadImageAsJpeg(src: string, maxW = 1100, quality = 0.85): Promise<LoadedImage | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve({ dataUrl, width: w, height: h });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadCarImages(
  files: string[],
  maxW = 1100,
  quality = 0.85
): Promise<LoadedImage[]> {
  const loaded = await Promise.all(
    files.map(async (file) => {
      const hi = await loadImageAsJpeg(`/media/${file}-1200.webp`, maxW, quality);
      if (hi) return hi;
      return loadImageAsJpeg(`/media/${file}-480.webp`, maxW, quality);
    })
  );
  return loaded.filter((x): x is LoadedImage => x !== null);
}

function drawBrandHeader(
  doc: jsPDF,
  dealer: PdfDealerInfo,
  emblemImg: LoadedImage | null,
  options: { isCover: boolean; rightLabel?: string; subTitle?: string }
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const barH = options.isCover ? 24 : 16;

  doc.setFillColor(11, 13, 18); // #0b0d12
  doc.rect(0, 0, pageWidth, barH, "F");

  doc.setFillColor(249, 138, 12); // #f98a0c
  doc.rect(0, barH, pageWidth, 1.4, "F");

  if (options.isCover) {
    let textX = margin;
    if (emblemImg) {
      const logoH = 12;
      const logoW = (emblemImg.width / emblemImg.height) * logoH;
      doc.addImage(emblemImg.dataUrl, "JPEG", margin, 6, logoW, logoH);
      textX += logoW + 4;
    }
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("CARS BY RAJAT", textX, 12);

    doc.setTextColor(253, 186, 116);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(options.subTitle || "TRUSTED PRE-OWNED CARS  |  NAGPUR", textX, 17.5);

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(cleanPdfText(dealer.phone), pageWidth - margin, 11.5, { align: "right" });
    doc.setTextColor(180, 186, 198);
    doc.setFontSize(7.5);
    doc.text("140+ Checkpoints Inspected", pageWidth - margin, 16.5, { align: "right" });
  } else {
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(options.subTitle || "CARS BY RAJAT  |  NAGPUR", margin, 10.5);
    if (options.rightLabel) {
      doc.setTextColor(253, 186, 116);
      doc.setFontSize(8.5);
      doc.text(options.rightLabel, pageWidth - margin, 10.5, { align: "right" });
    }
  }
}

function drawShowroomCtaBox(
  doc: jsPDF,
  dealer: PdfDealerInfo,
  startY: number,
  listingUrl: string,
  linkLabel: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, startY, contentWidth, 24, 3, 3, "F");

  doc.setTextColor(253, 186, 116);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("BOOK A TEST DRIVE OR INSTANT FINANCE", margin + 5, startY + 6.5);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Call / WhatsApp: ${cleanPdfText(dealer.phone)}`, margin + 5, startY + 13);

  doc.setTextColor(203, 213, 225);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Showroom: ${cleanPdfText(dealer.address)}`, margin + 5, startY + 18.5);

  doc.setTextColor(253, 186, 116);
  doc.setFontSize(8);
  doc.textWithLink(linkLabel, pageWidth - margin - 5, startY + 13, {
    url: listingUrl,
    align: "right",
  });
}

function addPdfFooters(doc: jsPDF, dealer: PdfDealerInfo) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const totalPages = doc.getNumberOfPages();

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      cleanPdfText(`Cars By Rajat  |  Nagpur  |  ${dealer.phone}  |  *Indicative EMI at 9.5% p.a.`),
      margin,
      pageHeight - 7
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: "right" });
  }
}

function renderCarDetailsSection(
  doc: jsPDF,
  car: PdfCarData,
  validImages: LoadedImage[],
  dealer: PdfDealerInfo,
  startY: number,
  options?: { carIndexBadge?: string; heroMaxHeight?: number; galleryBoxHeight?: number }
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const footerReserved = 18;
  let y = startY;

  const title = cleanPdfText(carTitle(car));

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - footerReserved) {
      doc.addPage();
      drawBrandHeader(doc, dealer, null, {
        isCover: false,
        subTitle: `CARS BY RAJAT  |  ${title}`,
        rightLabel: pdfPrice(car.price),
      });
      y = 24;
    }
  };

  // Status badge (or Car #X badge)
  const statusText =
    car.status === "SOLD" ? "SOLD" : car.status === "BOOKED" ? "BOOKED" : "PRIME CERTIFIED & INSPECTED";
  const badgeText = options?.carIndexBadge ? `${options.carIndexBadge}  |  ${statusText}` : statusText;

  doc.setFillColor(
    car.status === "SOLD" ? 30 : car.status === "BOOKED" ? 245 : 239,
    car.status === "SOLD" ? 41 : car.status === "BOOKED" ? 158 : 246,
    car.status === "SOLD" ? 59 : car.status === "BOOKED" ? 11 : 255
  );
  const badgeW = Math.min(contentWidth, Math.max(58, badgeText.length * 1.9 + 8));
  doc.roundedRect(margin, y, badgeW, 6, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(car.status === "AVAILABLE" ? 29 : 255, car.status === "AVAILABLE" ? 78 : 255, car.status === "AVAILABLE" ? 216 : 255);
  doc.text(badgeText, margin + badgeW / 2, y + 4.1, { align: "center" });

  y += 10;

  // Title + Price Box
  const priceBoxW = 54;
  const titleMaxW = contentWidth - priceBoxW - 6;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  const wrappedTitle = doc.splitTextToSize(title, titleMaxW);
  doc.text(wrappedTitle, margin, y + 4);

  const titleHeight = wrappedTitle.length * 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    cleanPdfText(`${formatKm(car.kmDriven)}  •  ${car.fuel}  •  ${car.transmission}  •  ${ownerLabel(car.owners)}`),
    margin,
    y + titleHeight + 3
  );

  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(253, 186, 116);
  doc.roundedRect(pageWidth - margin - priceBoxW, y - 3, priceBoxW, 21, 2.5, 2.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(194, 85, 10);
  doc.text("OFFER PRICE", pageWidth - margin - priceBoxW / 2, y + 2.5, { align: "center" });

  doc.setFontSize(14.5);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfPrice(car.price), pageWidth - margin - priceBoxW / 2, y + 9.5, { align: "center" });

  if (car.status !== "SOLD") {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `EMI from Rs. ${emi(car.price).toLocaleString("en-IN")}/mo*`,
      pageWidth - margin - priceBoxW / 2,
      y + 15,
      { align: "center" }
    );
  }

  y += Math.max(titleHeight + 10, 22);

  // Hero Photo
  if (validImages.length > 0) {
    const heroImg = validImages[0];
    const maxImgH = options?.heroMaxHeight ?? 90;
    const ratio = heroImg.width / heroImg.height;
    let drawW = contentWidth;
    let drawH = drawW / ratio;
    if (drawH > maxImgH) {
      drawH = maxImgH;
      drawW = drawH * ratio;
    }
    ensureSpace(drawH + 6);
    const drawX = margin + (contentWidth - drawW) / 2;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, drawH + 3, 2.5, 2.5, "FD");
    doc.addImage(heroImg.dataUrl, "JPEG", drawX, y + 1.5, drawW, drawH);
    y += drawH + 8;
  }

  // Specifications Grid
  const specs: { label: string; value: string }[] = [
    { label: "Registration Year", value: String(car.year) },
    { label: "Kilometres Driven", value: cleanPdfText(formatKm(car.kmDriven)) },
    { label: "Fuel Type", value: cleanPdfText(car.fuel) },
    { label: "Transmission", value: cleanPdfText(car.transmission) },
    { label: "Ownership", value: cleanPdfText(ownerLabel(car.owners)) },
    ...(car.bodyType ? [{ label: "Body Type", value: cleanPdfText(car.bodyType) }] : []),
    ...(car.regState ? [{ label: "Registration / RTO", value: cleanPdfText(car.regState) }] : []),
    ...(car.insurance ? [{ label: "Insurance", value: cleanPdfText(car.insurance) }] : []),
    ...(car.color ? [{ label: "Exterior Colour", value: cleanPdfText(car.color) }] : []),
  ];

  ensureSpace(40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Vehicle Specifications", margin, y);
  doc.setFillColor(249, 138, 12);
  doc.rect(margin, y + 1.8, 16, 0.8, "F");
  y += 6.5;

  const cols = 3;
  const colGap = 3.5;
  const cellW = (contentWidth - colGap * (cols - 1)) / cols;
  const cellH = 13.5;

  for (let i = 0; i < specs.length; i += cols) {
    ensureSpace(cellH + 3);
    for (let c = 0; c < cols; c++) {
      const spec = specs[i + c];
      if (!spec) continue;
      const cx = margin + c * (cellW + colGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(cx, y, cellW, cellH, 2, 2, "FD");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      doc.text(spec.label.toUpperCase(), cx + 3.2, y + 4.9);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.2);
      doc.setTextColor(15, 23, 42);
      const valText = doc.splitTextToSize(spec.value, cellW - 6.5)[0] || spec.value;
      doc.text(valText, cx + 3.2, y + 10.4);
    }
    y += cellH + 3;
  }

  y += 3.5;

  // Description
  if (car.description && cleanPdfText(car.description)) {
    const descLines = doc.splitTextToSize(cleanPdfText(car.description), contentWidth);
    ensureSpace(15);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text("About This Car", margin, y);
    doc.setFillColor(249, 138, 12);
    doc.rect(margin, y + 1.8, 16, 0.8, "F");
    y += 6.5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    doc.setTextColor(51, 65, 85);

    for (const line of descLines) {
      ensureSpace(5.5);
      doc.text(line, margin, y);
      y += 4.6;
    }
    y += 4.5;
  }

  // Features
  const features = (car.features || "")
    .split(/[\n,]/)
    .map((f) => cleanPdfText(f))
    .filter(Boolean);

  if (features.length > 0) {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Key Features & Highlights", margin, y);
    doc.setFillColor(249, 138, 12);
    doc.rect(margin, y + 1.8, 16, 0.8, "F");
    y += 6.5;

    const fColW = (contentWidth - 6) / 2;
    for (let i = 0; i < features.length; i += 2) {
      ensureSpace(6.5);
      const left = features[i];
      const right = features[i + 1];

      doc.setFillColor(16, 185, 129);
      doc.circle(margin + 1.8, y - 1.1, 1.1, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      doc.setTextColor(30, 41, 59);
      doc.text(doc.splitTextToSize(left, fColW - 6)[0] || left, margin + 5, y);

      if (right) {
        const rx = margin + fColW + 6;
        doc.setFillColor(16, 185, 129);
        doc.circle(rx + 1.8, y - 1.1, 1.1, "F");
        doc.setTextColor(30, 41, 59);
        doc.text(doc.splitTextToSize(right, fColW - 6)[0] || right, rx + 5, y);
      }
      y += 5.4;
    }
    y += 4.5;
  }

  // Photo Gallery
  if (validImages.length > 1) {
    const galleryImages = validImages.slice(1);
    const gBoxH = options?.galleryBoxHeight ?? 54;
    ensureSpace(gBoxH + 14);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Car Photo Gallery (${validImages.length} Photos)`, margin, y);
    doc.setFillColor(249, 138, 12);
    doc.rect(margin, y + 1.8, 16, 0.8, "F");
    y += 6.5;

    const gColW = (contentWidth - 4) / 2;

    for (let i = 0; i < galleryImages.length; i += 2) {
      ensureSpace(gBoxH + 6);
      for (let c = 0; c < 2; c++) {
        const gImg = galleryImages[i + c];
        if (!gImg) continue;
        const gx = margin + c * (gColW + 4);
        const photoIdx = i + c + 2;

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(gx, y, gColW, gBoxH, 2, 2, "FD");

        const ratio = gImg.width / gImg.height;
        const innerMaxW = gColW - 2;
        const innerMaxH = gBoxH - 6.5;
        let iw = innerMaxW;
        let ih = iw / ratio;
        if (ih > innerMaxH) {
          ih = innerMaxH;
          iw = ih * ratio;
        }
        const ix = gx + (gColW - iw) / 2;
        const iy = y + 1 + (innerMaxH - ih) / 2;
        doc.addImage(gImg.dataUrl, "JPEG", ix, iy, iw, ih);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`Photo ${photoIdx} of ${validImages.length}`, gx + 3, y + gBoxH - 2);
      }
      y += gBoxH + 4;
    }
    y += 3;
  }

  return y;
}

/** "2022_Tata_Nexon_XZ_Plus.pdf" */
export function pdfFileName(car: { year: number; brand: string; model: string; variant: string | null }) {
  const base = carTitle(car)
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 90);
  return `${base || "Car"}.pdf`;
}

/**
 * Generates a complete branded Car Profile PDF brochure with specifications,
 * features, description, and all photos. Returns a File ready for Web Share or download.
 */
export async function generateCarPdfBrochure(
  car: PdfCarData,
  dealer: PdfDealerInfo
): Promise<{ file: File; blob: Blob; pageCount: number; imageCount: number }> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageHeight = doc.internal.pageSize.getHeight();

  const [validImages, emblemImg] = await Promise.all([
    loadCarImages(car.images.map((i) => i.file)),
    loadImageAsJpeg("/images/emblem.webp"),
  ]);

  drawBrandHeader(doc, dealer, emblemImg, { isCover: true });
  let y = renderCarDetailsSection(doc, car, validImages, dealer, 32);

  if (y + 28 > pageHeight - 18) {
    doc.addPage();
    drawBrandHeader(doc, dealer, null, {
      isCover: false,
      subTitle: `CARS BY RAJAT  |  ${cleanPdfText(carTitle(car))}`,
      rightLabel: pdfPrice(car.price),
    });
    y = 24;
  }

  drawShowroomCtaBox(doc, dealer, y, dealer.pageUrl, "View Online Listing ->");
  addPdfFooters(doc, dealer);

  const blob = doc.output("blob");
  const file = new File([blob], pdfFileName(car), { type: "application/pdf" });

  return {
    file,
    blob,
    pageCount: doc.getNumberOfPages(),
    imageCount: validImages.length,
  };
}
