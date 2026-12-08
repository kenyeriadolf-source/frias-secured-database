import { put, list } from "@vercel/blob";

const DEFAULTS = {
  fsdb: { columns: ["Név", "Telefon", "Státusz"], rows: [] },
  db2: { columns: ["Név", "Telefon", "Rendszám", "Szervezet"], rows: [] },
};
const FILES = { fsdb: "frias-fsdb.json", db2: "frias-db2.json" };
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
  const db = (req.query?.db === "db2" ? "db2" : "fsdb");
  const PATH = FILES[db];
  const DEFAULT = DEFAULTS[db];
  if (!TOKEN) return res.status(500).json({ error: "FRIAS_DB_READ_WRITE_TOKEN hiányzik" });
  const opts = { token: TOKEN };
  if (STORE_ID) opts.storeId = STORE_ID;
  try {
    if (req.method === "GET") {
      const { blobs } = await list({ prefix: PATH.replace(".json",""), ...opts });
      if (!blobs.length) return res.status(200).json(DEFAULT);
      const r = await fetch(blobs[0].url, { cache: "no-store" });
      if (!r.ok) return res.status(200).json(DEFAULT);
      const j = await r.json();
      if (!Array.isArray(j.columns) || !Array.isArray(j.rows)) return res.status(200).json(DEFAULT);
      return res.status(200).json(j);
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (!Array.isArray(body?.columns) || !Array.isArray(body?.rows)) return res.status(400).json({ error: "Invalid data" });
      await put(PATH, JSON.stringify({ columns: body.columns, rows: body.rows }), {
        access: "public", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, ...opts,
      });
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
