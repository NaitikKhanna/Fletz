// Vercel serverless function: reads a messy rate sheet with Claude and returns clean rates.
// Environment Variables needed on Vercel: ANTHROPIC_API_KEY, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
// (ANTHROPIC_API_KEY must NOT start with VITE_, or it would be exposed in the browser.)
declare const process: any;
const MODEL = "claude-haiku-5-5";
const MAX_TEXT = 60000; // characters of text sent to the AI per request

const INSTRUCTION =
  "Extract every road-freight rate from this rate sheet. For each rate give: " +
  "from (origin city), to (destination city), truckType (as written, e.g. 14ft, 20ft, 32ft MXL, Tata Ace; empty if not given), " +
  "rate (a plain number in the sheet's currency: 62k = 62000, 1.2L = 120000, remove commas and currency signs), " +
  "carrier (transporter name if shown), note (short, e.g. 'incl. toll'). " +
  "If one row lists several truck types with different prices, make one entry per truck type. " +
  "Skip headers, totals, contact details and terms. Never invent data. Call the save_rates tool with the result.";

// Reading a big PDF can take longer than Vercel's default 10 seconds
export const config = { maxDuration: 60 };

export default async function handler(req: any, res: any) {
  // Allow the app running on your computer (localhost) to call this while testing
  const origin = String(req.headers.origin || "");
  if (/^http:\/\/localhost:\d+$/.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "AI reading is not set up yet (missing key)." });

  // 1. Only logged-in users can use it (protects your credits)
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const supaUrl = process.env.VITE_SUPABASE_URL;
  const anon = process.env.VITE_SUPABASE_ANON_KEY;
  if (!token || !supaUrl || !anon) return res.status(401).json({ error: "Please log in to use AI reading" });
  const who = await fetch(`${supaUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: anon },
  });
  if (!who.ok) return res.status(401).json({ error: "Please log in again" });

  // 2. Build the message for Claude
  const { kind, text, pdfBase64, imageBase64 } = req.body || {};
  let content: any[];
  if (kind === "pdf" && typeof pdfBase64 === "string" && pdfBase64.length > 0) {
    content = [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfBase64 } },
      { type: "text", text: INSTRUCTION },
    ];
  } else if (kind === "image" && typeof imageBase64 === "string" && imageBase64.length > 0) {
    content = [
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageBase64 } },
      { type: "text", text: INSTRUCTION },
    ];
  } else if (typeof text === "string" && text.trim() !== "") {
    content = [{ type: "text", text: `${INSTRUCTION}\n\n${text.slice(0, MAX_TEXT)}` }];
  } else {
    return res.status(400).json({ error: "Nothing to read" });
  }

  // 3. Ask Claude and force a structured answer
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": String(process.env.ANTHROPIC_API_KEY || ""),
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 8000,
      tools: [
        {
          name: "save_rates",
          description: "Save the freight rates found in the sheet",
          input_schema: {
            type: "object",
            properties: {
              rates: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    from: { type: "string" },
                    to: { type: "string" },
                    truckType: { type: "string" },
                    rate: { type: "number" },
                    carrier: { type: "string" },
                    note: { type: "string" },
                  },
                  required: ["from", "to", "rate"],
                },
              },
            },
            required: ["rates"],
          },
        },
      ],
      tool_choice: { type: "tool", name: "save_rates" },
      messages: [{ role: "user", content }],
    }),
  });
  if (!r.ok) {
    const why = r.status === 401 || r.status === 403 ? "key problem" : r.status === 400 ? "no credit or bad file" : "busy";
    return res.status(502).json({ error: `AI reading failed (${why}, code ${r.status}). Try again later.` });
  }

  const data: any = await r.json();
  const block = (data.content || []).find((b: any) => b.type === "tool_use");
  const rates = Array.isArray(block?.input?.rates) ? block.input.rates : [];
  return res.status(200).json({ rates });
}
