function checkAuth(req) {
  const secret = (process.env.APP_SECRET || "").trim();
  if (!secret) return true;
  const provided = req.headers["x-app-secret"] || req.query?.secret || "";
  return provided === secret;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!checkAuth(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const token = (process.env.GITHUB_TOKEN || "").trim();
  const repo = (process.env.GITHUB_REPO || "neogedom/Livro").trim();
  const branch = (process.env.GITHUB_BRANCH || "main").trim();

  if (!token) {
    return res.status(500).json({ error: "GITHUB_TOKEN não configurado na Vercel." });
  }

  try {
    const url = `https://api.github.com/repos/${repo}/contents/docs/revisoes?ref=${encodeURIComponent(branch)}`;
    const ghRes = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "livro-decisoes-app"
      }
    });

    if (!ghRes.ok) {
      const txt = await ghRes.text();
      const status = ghRes.status === 401 ? 502 : ghRes.status;
      return res.status(status).json({
        error: `Erro ao listar docs/revisoes no GitHub (${ghRes.status}) em ${repo}@${branch}`,
        detail: txt
      });
    }

    const files = await ghRes.json();
    const rodadas = Array.isArray(files)
      ? files
          .map((f) => {
            const m = f.name && f.name.match(/^rodada-([a-zA-Z0-9_-]+)-cards\.json$/);
            return m ? m[1] : null;
          })
          .filter((n) => n !== null)
          .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      : [];

    return res.status(200).json({ rodadas, branch, repo });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
