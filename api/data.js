import { put, list } from "@vercel/blob";

// VISSZAÁLLÍTOTT, EGYSZERŰ VERZIÓ
// Csak a Store ID-t használja - token NEM kell.
// A Vercel a deploy-olt Function-ben automatikusan ad OIDC tokent,
// ha a Blob Store össze van kötve a projekttel.
// Environment Variables-ben elég ez a kettő:
// - FRIAS_DB_STORE_ID (kötelező)
// - FRIAS_DB_WEBHOOK_PUBLIC_KEY (a Blob webhook-hoz, olvasáshoz nem kell)

const DEFAULT = { columns: ["Név", "Telefon", "Státusz"], rows: [] };
const PATH = "frias-fsdb.json";
const STORE_ID = process.env.FRIAS_DB_STORE_ID;

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  if (!STORE_ID) {
    return res.status(500).json({
      error: "BLOB_NOT_CONFIGURED",
      hint: "FRIAS_DB_STORE_ID hiányzik. Vercel > frias-secured-database > Settings > Environment Variables-ben kell lennie.",
      hasStoreId: false,
    });
  }

  try {
    if (req.method === "GET") {
      const { blobs } = await list({ prefix: "frias-fsdb", storeId: STORE_ID });
      if (!blobs.length) return res.status(200).json(DEFAULT);
      const r = await fetch(blobs[0].url, { cache: "no-store" });
      if (!r.ok) return res.status(200).json(DEFAULT);
      return res.status(200).json(await r.json());
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (!Array.isArray(body?.columns) || !Array.isArray(body?.rows)) {
        return res.status(400).json({ error: "Invalid data" });
      }
      await put(PATH, JSON.stringify({ columns: body.columns, rows: body.rows }), {
        access: "public",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true,
        storeId: STORE_ID,
      });
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({
      error: String(e?.message || e),
      hint: "Ha ez 'token' hibát ír, akkor a Blob Store nincs rendesen összekötve. Storage > Blob Store > Connected Projects > frias-secured-database kell legyen, utána Redeploy.",
      hasStoreId: true,
    });
  }
}
