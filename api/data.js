import { put, list, head } from "@vercel/blob";

const DEFAULT = { columns: ["Név", "Telefon", "Státusz"], rows: [] };
const PATH = "frias-fsdb.json";

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method === "GET") {
      // Find the latest blob file
      const { blobs } = await list({ prefix: "frias-fsdb" });
      if (!blobs.length) return res.status(200).json(DEFAULT);
      const url = blobs[0].url;
      const r = await fetch(url, { cache: "no-store" });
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
      });
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({
      error: String(e?.message || e),
      hint: "BLOB_NOT_CONFIGURED? Create a Blob Store in Vercel Dashboard > Storage > Blob, Connect it to this project, then Redeploy."
    });
  }
}
