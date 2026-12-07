import { put, list } from "@vercel/blob";

// VÉGLEGES VERZIÓ - FRIAS_DB token + Store ID
// Environment Variables (frias-secured-database projekt):
// - FRIAS_DB_STORE_ID
// - FRIAS_DB_READ_WRITE_TOKEN  <- ezt most hoztad létre a Blob Store-ban
// - FRIAS_DB_WEBHOOK_PUBLIC_KEY (webhook-hoz, nem kell az olvasáshoz)

const DEFAULT = { columns: ["Név", "Telefon", "Státusz"], rows: [] };
const PATH = "frias-fsdb.json";
const TOKEN = process.env.FRIAS_DB_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
const STORE_ID = process.env.FRIAS_DB_STORE_ID;

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  if (!TOKEN) {
    return res.status(500).json({
      error: "FRIAS_DB_READ_WRITE_TOKEN hiányzik",
      hint: "Másold be a Blob Store-ban létrehozott tokent: Vercel > frias-secured-database > Settings > Environment Variables > Add New > Key: FRIAS_DB_READ_WRITE_TOKEN, utána Redeploy.",
      hasToken: false, hasStoreId: !!STORE_ID,
    });
  }

  const opts = { token: TOKEN };
  if (STORE_ID) opts.storeId = STORE_ID;

  try {
    if (req.method === "GET") {
      const { blobs } = await list({ prefix: "frias-fsdb", ...opts });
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
        ...opts,
      });
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e), hasToken: true, hasStoreId: !!STORE_ID });
  }
}
