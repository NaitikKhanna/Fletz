
import type { QuoteInput } from "./QuoteCard";
import { rgb, type RGB } from "pdf-lib";

// Builds a branded A4 quote PDF in the browser using pdf-lib.
// Standard PDF fonts have limited Unicode support, so unsupported
// characters are replaced with "?".
type PdfQuote = QuoteInput & { validTill?: string };

const safe = (s: string) =>
  String(s ?? "").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

function hexToRgb(hex: string): RGB | null {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex || "");

  if (!m) return null;

  const n = parseInt(m[1], 16);

  return rgb(
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255
  );
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const bin = atob(dataUrl.split(",")[1] || "");
  const out = new Uint8Array(bin.length);

  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }

  return out;
}

export async function buildQuotePdf(
  q: PdfQuote
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb: pdfRgb } =
    await import("pdf-lib");

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = 595.28;
  const H = 841.89;
  const M = 40;

  const brand =
    hexToRgb(q.brandColor || "") ??
    pdfRgb(0.059, 0.553, 0.431);

  const dark = pdfRgb(0.059, 0.09, 0.165);
  const grey = pdfRgb(0.4, 0.45, 0.52);
  const line = pdfRgb(0.88, 0.9, 0.93);
  const black = pdfRgb(0.1, 0.12, 0.16);

  const locale = q.currency === "INR" ? "en-IN" : "en-US";

  const money = (n: number) =>
    `${q.currency} ${new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(n) ? n : 0)}`;

  let page = doc.addPage([W, H]);
  let y = H;

  const text = (
    s: string,
    x: number,
    yy: number,
    size = 10,
    f = font,
    color = black
  ) => {
    page.drawText(safe(s), {
      x,
      y: yy,
      size,
      font: f,
      color,
    });
  };

  const textRight = (
    s: string,
    xRight: number,
    yy: number,
    size = 10,
    f = font,
    color = black
  ) => {
    const t = safe(s);

    page.drawText(t, {
      x: xRight - f.widthOfTextAtSize(t, size),
      y: yy,
      size,
      font: f,
      color,
    });
  };

  const wrap = (
    s: string,
    size: number,
    maxW: number,
    f = font
  ): string[] => {
    const out: string[] = [];

    for (const para of String(s ?? "")
      .split(/\r?\n/)
      .map(safe)) {
      let cur = "";

      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = cur ? `${cur} ${word}` : word;

        if (f.widthOfTextAtSize(test, size) > maxW && cur) {
          out.push(cur);
          cur = word;
        } else {
          cur = test;
        }
      }

      out.push(cur);
    }

    return out;
  };

  const ensure = (space: number) => {
    if (y - space < 60) {
      page = doc.addPage([W, H]);
      y = H - 50;
    }
  };

  // ----- Header -----

  const bandH = 92;

  page.drawRectangle({
    x: 0,
    y: H - bandH,
    width: W,
    height: bandH,
    color: dark,
  });

  let textX = M;

  if (q.logoDataUrl) {
    try {
      const bytes = dataUrlToBytes(q.logoDataUrl);

      const img = /^data:image\/png/i.test(q.logoDataUrl)
        ? await doc.embedPng(bytes)
        : await doc.embedJpg(bytes);

      const box = 52;
      const scale = Math.min(
        box / img.width,
        box / img.height
      );

      const w = img.width * scale;
      const h = img.height * scale;

      page.drawImage(img, {
        x: M + (box - w) / 2,
        y: H - bandH / 2 - h / 2,
        width: w,
        height: h,
      });

      textX = M + box + 14;
    } catch {
      // Unsupported or invalid logo format.
    }
  }

  const company = (q.companyName || "").trim();

  text(
    company || "Quotation",
    textX,
    H - 40,
    18,
    bold,
    pdfRgb(1, 1, 1)
  );

  const contactLines: string[] = [];

  if (q.gstNumber?.trim()) {
    contactLines.push(
      `${q.taxLabel} No: ${q.gstNumber.trim()}`
    );
  }

  if (q.companyPhone?.trim()) {
    contactLines.push(q.companyPhone.trim());
  }

  if (q.companyEmail?.trim()) {
    contactLines.push(q.companyEmail.trim());
  }

  for (const addrLine of wrap(
    q.companyAddress || "",
    8,
    W - textX - M
  )) {
    contactLines.push(addrLine);
  }

  contactLines.forEach((l, i) => {
    text(
      l,
      textX,
      H - 58 - i * 11,
      8,
      font,
      pdfRgb(0.8, 0.84, 0.9)
    );
  });

  textRight(
    "QUOTATION",
    W - M,
    H - 40,
    13,
    bold,
    brand
  );

  if (q.quoteNumber) {
    textRight(
      q.quoteNumber,
      W - M,
      H - 57,
      10,
      bold,
      pdfRgb(1, 1, 1)
    );
  }

  if (q.quoteDate) {
    textRight(
      `Date: ${q.quoteDate}`,
      W - M,
      H - 72,
      9,
      font,
      pdfRgb(0.8, 0.84, 0.9)
    );
  }

  y = H - bandH - 34;

  // ----- Customer details -----

  text("QUOTE FOR", M, y, 8, bold, grey);
  text(q.customerName, M, y - 16, 14, bold);

  if (q.validTill) {
    textRight("VALID UNTIL", W - M, y, 8, bold, grey);
    textRight(q.validTill, W - M, y - 16, 12, bold);
  }

  y -= 46;

  // ----- Shipment details -----

  const details: [string, string][] = [
    ["Route", `${q.pickup} to ${q.drop}`],
    ["Distance", `${q.distance} ${q.distanceUnit}`],
    ["Truck", q.truckType],
    [
      "Cargo size",
      `${q.length} x ${q.breadth} x ${q.height} m (volume ${q.volume.toFixed(2)} cubic meters)`,
    ],
  ];

  for (const [k, v] of details) {
    const lines = wrap(v, 10, W - 2 * M - 90);

    ensure(14 * lines.length + 6);

    text(k, M, y, 10, bold, grey);

    lines.forEach((l, i) => {
      text(l, M + 90, y - i * 14, 10);
    });

    y -= 14 * lines.length + 6;
  }

  y -= 10;

  // ----- Charges table -----

  ensure(60);

  page.drawRectangle({
    x: M,
    y: y - 6,
    width: W - 2 * M,
    height: 22,
    color: pdfRgb(0.95, 0.96, 0.98),
  });

  text("DESCRIPTION", M + 8, y + 1, 8, bold, brand);
  textRight("AMOUNT", W - M - 8, y + 1, 8, bold, brand);

  y -= 26;

  const rows: [string, number][] = (q.charges || []).map(
    (c) => [c.label, c.amount]
  );

  if (q.taxPercent > 0) {
    rows.push([
      `${q.taxLabel} (${q.taxPercent}%)`,
      q.taxAmount,
    ]);
  }

  for (const [label, amount] of rows) {
    ensure(24);

    text(label, M + 8, y, 10);
    textRight(money(amount), W - M - 8, y, 10);

    page.drawLine({
      start: { x: M, y: y - 8 },
      end: { x: W - M, y: y - 8 },
      thickness: 0.5,
      color: line,
    });

    y -= 24;
  }

  y -= 4;

  ensure(50);

  page.drawRectangle({
    x: M,
    y: y - 12,
    width: W - 2 * M,
    height: 34,
    color: brand,
  });

  text("TOTAL", M + 12, y - 1, 11, bold, pdfRgb(1, 1, 1));

  textRight(
    money(q.totalPrice),
    W - M - 12,
    y - 1,
    13,
    bold,
    pdfRgb(1, 1, 1)
  );

  y -= 50;

  // ----- Payment details -----

  const payment = (q.paymentDetails || "").trim();

  if (payment) {
    ensure(40);

    text("PAYMENT DETAILS", M, y, 8, bold, grey);
    y -= 16;

    for (const l of wrap(payment, 9, W - 2 * M)) {
      ensure(14);

      text(l, M, y, 9, font, pdfRgb(0.25, 0.3, 0.38));
      y -= 13;
    }

    y -= 8;
  }

  // ----- Terms and conditions -----

  const terms = (q.terms || "").trim();

  if (terms || (q.validityDays && q.validityDays > 0)) {
    ensure(40);

    text("TERMS & CONDITIONS", M, y, 8, bold, grey);
    y -= 16;

    const all: string[] = [];

    if (q.validityDays && q.validityDays > 0) {
      all.push(
        `This quote is valid for ${q.validityDays} days.`
      );
    }

    if (terms) {
      all.push(terms);
    }

    for (const l of wrap(all.join("\n"), 9, W - 2 * M)) {
      ensure(14);

      text(l, M, y, 9, font, pdfRgb(0.25, 0.3, 0.38));
      y -= 13;
    }
  }

  // ----- Footer on every page -----

  const footerName =
    (q.companyName || "").trim() || "Quotation";

  doc.getPages().forEach((p, i, all) => {
    p.drawText(safe(footerName), {
      x: M,
      y: 28,
      size: 8,
      font,
      color: grey,
    });

    const label = safe(`Page ${i + 1} of ${all.length}`);

    p.drawText(label, {
      x: W - M - font.widthOfTextAtSize(label, 8),
      y: 28,
      size: 8,
      font,
      color: grey,
    });
  });

  return doc.save();
}

// ----- Download PDF -----

export async function downloadQuotePdf(q: PdfQuote) {
  const bytes = await buildQuotePdf(q);

  const blob = new Blob([bytes as BlobPart], {
    type: "application/pdf",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  const name = (
    q.quoteNumber ||
    q.customerName ||
    "quote"
  ).replace(/[^a-z0-9-_]+/gi, "_");

  a.href = url;
  a.download = `Quote-${name}.pdf`;

  document.body.appendChild(a);
  a.click();
  a.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}
