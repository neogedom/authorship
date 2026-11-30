function checkAuth(req) {
  const secret = (process.env.APP_SECRET || "").trim();
  if (!secret) return true;
  const provided = req.headers["x-app-secret"] || req.query?.secret || "";
  return provided === secret;
}

function ghHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "livro-decisoes-app"
  };
}

async function getGitHubFile(repo, path, branch, token) {
  const url = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { headers: ghHeaders(token) });
  if (res.status === 404) return null;
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`GitHub GET ${path} (${res.status}): ${txt}`);
  }
  const data = await res.json();
  const decoded = Buffer.from(data.content, "base64").toString("utf-8");
  return { sha: data.sha, json: JSON.parse(decoded) };
}

async function putGitHubFile(repo, path, branch, token, contentObj, message, sha) {
  const url = `https://api.github.com/repos/${repo}/contents/${path}`;
  const encoded = Buffer.from(JSON.stringify(contentObj, null, 2) + "\n", "utf-8").toString("base64");
  const body = { message, content: encoded, branch };
  if (sha) body.sha = sha;
  return fetch(url, {
    method: "PUT",
    headers: ghHeaders(token),
    body: JSON.stringify(body)
  });
}

export default async function handler(req, res) {
  if (!checkAuth(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const token = (process.env.GITHUB_TOKEN || "").trim();
  const repo = (process.env.GITHUB_REPO || "neogedom/Livro").trim();
  const branch = (process.env.GITHUB_BRANCH || "main").trim();

  if (!token) {
    return res.status(500).json({ error: "GITHUB_TOKEN não configurado na Vercel." });
  }

  const rawCap = String(req.query?.cap || "").trim();
  const cap = /^[a-zA-Z0-9_-]+$/.test(rawCap) ? rawCap : "";
  if (!cap) {
    return res.status(400).json({ error: "Parâmetro ?cap=NN obrigatório." });
  }

  const cardsPath = `docs/revisoes/rodada-${cap}-cards.json`;
  const decisionsPath = `docs/revisoes/rodada-${cap}-decisoes.json`;
  const capValue = /^\d+$/.test(cap) ? Number(cap) : cap;

  if (req.method === "GET") {
    try {
      const [cardsFile, decisionsFile] = await Promise.all([
        getGitHubFile(repo, cardsPath, branch, token),
        getGitHubFile(repo, decisionsPath, branch, token)
      ]);
      if (!cardsFile) {
        return res.status(404).json({ error: `Rodada ${cap} não encontrada (${cardsPath}).` });
      }
      const decisions = decisionsFile?.json || {
        rodada: cardsFile.json.rodada,
        capitulo: capValue,
        updatedAt: null,
        choices: {},
        notes: {}
      };
      return res.status(200).json({
        cards: cardsFile.json,
        decisions,
        branch
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      const choices = body?.choices && typeof body.choices === "object" ? body.choices : {};
      const notes = body?.notes && typeof body.notes === "object" ? body.notes : {};
      const rodada = body?.rodada || `c${cap}`;
      const updatedAt = new Date().toISOString();
      const payload = {
        rodada,
        capitulo: capValue,
        updatedAt,
        choices,
        notes
      };

      const total = Number(body?.total || 0);
      const marked = Object.keys(choices).length;
      const commitMsg = total
        ? `decisoes: rodada ${cap} (${marked}/${total} marcados)`
        : `decisoes: rodada ${cap} (${marked} marcados)`;

      let existing = await getGitHubFile(repo, decisionsPath, branch, token);
      let putRes = await putGitHubFile(repo, decisionsPath, branch, token, payload, commitMsg, existing?.sha);

      // Retry once on 409 SHA conflict (rapid concurrent clicks)
      if (putRes.status === 409) {
        existing = await getGitHubFile(repo, decisionsPath, branch, token);
        putRes = await putGitHubFile(repo, decisionsPath, branch, token, payload, commitMsg, existing?.sha);
      }

      if (!putRes.ok) {
        const txt = await putRes.text();
        return res.status(putRes.status).json({ error: "Erro ao salvar no GitHub", detail: txt });
      }

      return res.status(200).json({ ok: true, updatedAt, marked });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
