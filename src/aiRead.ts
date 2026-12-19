// Reads a carrier's PDF or photo of a rate sheet with AI (through your own /api/read-rates function).
import { supabase } from "./supabase";

// While testing on your computer, use the live site's function
const BASE = import.meta.env.DEV ? "https://fletz.vercel.app" : "";

export type AiRate = {
  from: string;
  to: string;
  truckType?: string;
  rate: number;
  carrier?: string;
  note?: string;
};

const MAX_PDF_BYTES = 3 * 1024 * 1024; // keeps the request under Vercel's 4.5 MB limit

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

// Phone photos are big: shrink to 1800 px wide/high before sending
async function imageToBase64(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1] || "";
}

export async function readRatesWithAI(file: File): Promise<{ rates: AiRate[]; error?: string }> {
  try {
    if (!supabase) return { rates: [], error: "Please log in to use AI reading." };
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { rates: [], error: "Please log in to use AI reading." };

    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const isImage = file.type.startsWith("image/");
    if (!isPdf && !isImage) return { rates: [], error: "Choose a PDF or a photo (JPG or PNG)." };

    let body: Record<string, string>;
    if (isPdf) {
      if (file.size > MAX_PDF_BYTES) {
        return { rates: [], error: "This PDF is over 3 MB. Send only the pages with rates, or take a photo of them." };
      }
      body = { kind: "pdf", pdfBase64: await fileToBase64(file) };
    } else {
      body = { kind: "image", imageBase64: await imageToBase64(file) };
    }

    const res = await fetch(`${BASE}/api/read-rates`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { rates: [], error: json.error || "AI reading failed. Try again later." };
    const rates: AiRate[] = (Array.isArray(json.rates) ? json.rates : []).filter(
      (r: AiRate) => r && typeof r.rate === "number" && r.rate > 0 && r.from && r.to
    );
    return { rates };
  } catch {
    return { rates: [], error: "Could not read this file. Check your internet and try again." };
  }
}
