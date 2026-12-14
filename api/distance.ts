// Vercel serverless function: finds the driving distance with Google Routes API.
// Environment Variables needed on Vercel: GOOGLE_MAPS_KEY (NOT starting with VITE_), VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
declare const process: { env: Record<string, string | undefined> };
export default async function handler(req: any, res: any) {
  // Lets your local app (localhost) call the live function while you test
  const origin = String(req.headers.origin || "");
  if (/^http:\/\/localhost:\d+$/.test(origin) || origin === "https://fletz.vercel.app") {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  // Only logged-in users can use it (protects your Google quota)
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const supaUrl = process.env.VITE_SUPABASE_URL;
  const anon = process.env.VITE_SUPABASE_ANON_KEY;
  const key = process.env.GOOGLE_MAPS_KEY;
  if (!key) return res.status(500).json({ error: "Distance is not set up" });
  if (!token || !supaUrl || !anon) return res.status(401).json({ error: "Please log in" });
  const who = await fetch(`${supaUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anon } });
  if (!who.ok) return res.status(401).json({ error: "Please log in again" });

  const { from, to, country } = req.body || {};
  if (typeof from !== "string" || typeof to !== "string" || !from.trim() || !to.trim()) {
    return res.status(400).json({ error: "Need from and to" });
  }
  const body: any = {
    origin: { address: from.trim().slice(0, 200) },
    destination: { address: to.trim().slice(0, 200) },
    travelMode: "DRIVE",
  };
  if (country === "India") body.regionCode = "IN";

  try {
    const r = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "routes.distanceMeters",
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) return res.status(200).json({ km: null });
    const data: any = await r.json();
    const meters = data.routes?.[0]?.distanceMeters;
    if (typeof meters !== "number") return res.status(200).json({ km: null });
    return res.status(200).json({ km: Math.round(meters / 100) / 10 });
  } catch {
    return res.status(200).json({ km: null });
  }
}