import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_FREE_OPENROUTER_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'deepseek/deepseek-r1:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'mistralai/mistral-7b-instruct:free',
];

function buildOfflineDomainQuestions(topic: string) {
  const cleanTopic = (topic || 'New Business Venture').trim();
  return [
    {
      prompt: `What specific problem does "${cleanTopic}" solve, and who is the first paying customer?`,
      category: 'Business Model',
      type: 'long_text',
      helperTip: 'Keep it concrete: name the customer segment, pricing in PHP first, and first 90-day goal.',
    },
    {
      prompt: `How much capital (PHP) is already allocated or committed to "${cleanTopic}" right now?`,
      category: 'Capital & Runway',
      type: 'capital_php',
      helperTip: 'List cash on hand, equipment, or domain/site assets already paid for.',
    },
    {
      prompt: 'What level of day-to-day participation do you want in this venture?',
      category: 'Participation',
      type: 'participation',
      helperTip: 'Clarify weekly hours, operational ownership, or silent/advisory involvement early.',
    },
    {
      prompt: 'Are there other investors, silent partners, or lenders involved or expected?',
      category: 'Cap Table & Investors',
      type: 'investor_check',
      helperTip: 'Disclose existing pledges, equity expectations, or family/angel commitments.',
    },
    {
      prompt: 'What milestones or revenue benchmarks would prove this partnership is working after 6 months?',
      category: 'Milestones',
      type: 'long_text',
      helperTip: 'Define measurable checkpoints and an exit/pause rule if milestones are missed.',
    },
  ];
}

let neonPool: Pool | null = null;
function getNeonPool(): Pool | null {
  const url = process.env.NEON_DATABASE_URL;
  if (!url) return null;
  if (!neonPool) {
    neonPool = new Pool({
      connectionString: url,
      ssl: url.includes('localhost') ? false : { rejectUnauthorized: false },
    });
  }
  return neonPool;
}

async function ensureNeonTable(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS merqato_e2ee_vaults (
      vault_id TEXT PRIMARY KEY,
      ciphertext TEXT NOT NULL,
      iv TEXT NOT NULL,
      salt TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      openRouterConfigured: Boolean(process.env.OPENROUTER_API_KEY),
      neonConfigured: Boolean(process.env.NEON_DATABASE_URL),
      cloudflareConfigured: Boolean(process.env.CLOUDFLARE_SYNC_URL),
      allowedModels: ALLOWED_FREE_OPENROUTER_MODELS,
    });
  });

  app.post('/api/openrouter/suggest', async (req, res) => {
    const { topic, model, existingQuestions } = req.body || {};
    const safeTopic = typeof topic === 'string' ? topic.slice(0, 300).trim() : '';
    if (!safeTopic) {
      return res.status(400).json({ error: 'Please enter a short business or project topic first.' });
    }

    const selectedModel = ALLOWED_FREE_OPENROUTER_MODELS.includes(model)
      ? model
      : ALLOWED_FREE_OPENROUTER_MODELS[0];

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return res.json({
        source: 'local-template',
        model: 'built-in-alignment-pack',
        message:
          'OPENROUTER_API_KEY is not configured in server secrets yet. Generated curated open-source alignment questions locally.',
        questions: buildOfflineDomainQuestions(safeTopic),
      });
    }

    try {
      const existingText = Array.isArray(existingQuestions)
        ? existingQuestions.slice(0, 12).join('\n- ')
        : '';

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'https://merqato.digital/',
          'X-Title': 'MerQato Align Open-Source Q&A',
        },
        body: JSON.stringify({
          model: selectedModel,
          temperature: 0.4,
          messages: [
            {
              role: 'system',
              content:
                'You are an open-source business alignment facilitator. Output ONLY a valid JSON array of 4 to 5 objects with keys: prompt (string), category (string), type (one of: "long_text", "capital_php", "participation", "investor_check"), helperTip (string). Focus on clarity, capital in PHP, role expectations, and risk alignment.',
            },
            {
              role: 'user',
              content: `Project idea: "${safeTopic}".\nAvoid repeating existing questions:\n- ${existingText || 'None yet'}\nReturn JSON array only.`,
            },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return res.status(502).json({
          error: `OpenRouter returned ${response.status}. Falling back to local alignment questions.`,
          details: errText.slice(0, 200),
          questions: buildOfflineDomainQuestions(safeTopic),
          source: 'local-fallback',
        });
      }

      const data = await response.json();
      const rawContent: string = data?.choices?.[0]?.message?.content || '';
      const jsonMatch = rawContent.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        return res.json({
          source: 'local-fallback',
          model: selectedModel,
          message: 'Model returned unstructured text; using structured fallback questions.',
          questions: buildOfflineDomainQuestions(safeTopic),
        });
      }

      const parsed = JSON.parse(jsonMatch[0]);
      if (!Array.isArray(parsed)) {
        throw new Error('Parsed response is not an array');
      }

      const normalized = parsed.slice(0, 6).map((q: Record<string, unknown>) => ({
        prompt: String(q.prompt || '').trim(),
        category: String(q.category || 'Alignment').trim(),
        type: ['long_text', 'capital_php', 'participation', 'investor_check'].includes(String(q.type))
          ? String(q.type)
          : 'long_text',
        helperTip: String(q.helperTip || 'Be concrete and attach supporting links or files if helpful.').trim(),
      })).filter((q) => q.prompt.length > 5);

      return res.json({
        source: 'openrouter',
        model: selectedModel,
        questions: normalized.length > 0 ? normalized : buildOfflineDomainQuestions(safeTopic),
      });
    } catch (err) {
      return res.json({
        source: 'local-fallback',
        model: selectedModel,
        message: err instanceof Error ? err.message : 'OpenRouter request failed; using local pack.',
        questions: buildOfflineDomainQuestions(safeTopic),
      });
    }
  });

  app.post('/api/openrouter/summarize', async (req, res) => {
    const { proposalTitle, qaItems, model } = req.body || {};
    const items = Array.isArray(qaItems) ? qaItems : [];
    const selectedModel = ALLOWED_FREE_OPENROUTER_MODELS.includes(model)
      ? model
      : ALLOWED_FREE_OPENROUTER_MODELS[0];

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      const answered = items.filter((item: { answerCount?: number }) => (item.answerCount || 0) > 0).length;
      return res.json({
        source: 'local-summary',
        summary: `${proposalTitle || 'Proposal'}: ${answered} of ${items.length} alignment questions have responses. Review capital commitments, participation roles, and investor disclosures with your partner before finalizing.`,
      });
    }

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'https://merqato.digital/',
          'X-Title': 'MerQato Align Open-Source Q&A',
        },
        body: JSON.stringify({
          model: selectedModel,
          temperature: 0.3,
          messages: [
            {
              role: 'system',
              content:
                'Summarize partner alignment and open gaps in 3 concise plain-English sentences. Highlight any unanswered questions about capital, participation, or investors.',
            },
            {
              role: 'user',
              content: JSON.stringify({ proposalTitle, items }).slice(0, 8000),
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenRouter status ${response.status}`);
      }
      const data = await response.json();
      const summary = data?.choices?.[0]?.message?.content?.trim();
      return res.json({
        source: 'openrouter',
        model: selectedModel,
        summary: summary || 'Summary unavailable.',
      });
    } catch {
      const answered = items.filter((item: { answerCount?: number }) => (item.answerCount || 0) > 0).length;
      return res.json({
        source: 'local-summary',
        summary: `${proposalTitle || 'Proposal'}: ${answered} of ${items.length} questions answered. Confirm open items and share encrypted package updates with partners.`,
      });
    }
  });

  // Zero-knowledge encrypted vault sync for Neon Free Plan
  app.post('/api/storage/neon/push', async (req, res) => {
    const pool = getNeonPool();
    if (!pool) {
      return res.status(400).json({ error: 'NEON_DATABASE_URL is not configured on the server.' });
    }
    const { vaultId, ciphertext, iv, salt } = req.body || {};
    if (!vaultId || !ciphertext || !iv || !salt) {
      return res.status(400).json({ error: 'Missing encrypted vault payload fields.' });
    }
    try {
      await ensureNeonTable(pool);
      await pool.query(
        `INSERT INTO merqato_e2ee_vaults (vault_id, ciphertext, iv, salt, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (vault_id)
         DO UPDATE SET ciphertext = EXCLUDED.ciphertext, iv = EXCLUDED.iv, salt = EXCLUDED.salt, updated_at = NOW()`,
        [String(vaultId), String(ciphertext), String(iv), String(salt)]
      );
      return res.json({ ok: true, syncedAt: new Date().toISOString() });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Neon sync failed.' });
    }
  });

  app.get('/api/storage/neon/pull/:vaultId', async (req, res) => {
    const pool = getNeonPool();
    if (!pool) {
      return res.status(400).json({ error: 'NEON_DATABASE_URL is not configured on the server.' });
    }
    try {
      await ensureNeonTable(pool);
      const result = await pool.query(
        `SELECT vault_id, ciphertext, iv, salt, updated_at FROM merqato_e2ee_vaults WHERE vault_id = $1`,
        [req.params.vaultId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'No encrypted vault found for this ID on Neon.' });
      }
      return res.json({ ok: true, vault: result.rows[0] });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Neon pull failed.' });
    }
  });

  // Zero-knowledge encrypted vault sync for Cloudflare Workers / KV
  app.post('/api/storage/cloudflare/push', async (req, res) => {
    const endpoint = process.env.CLOUDFLARE_SYNC_URL;
    if (!endpoint) {
      return res.status(400).json({ error: 'CLOUDFLARE_SYNC_URL is not configured on the server.' });
    }
    const { vaultId, ciphertext, iv, salt } = req.body || {};
    if (!vaultId || !ciphertext || !iv || !salt) {
      return res.status(400).json({ error: 'Missing encrypted vault payload fields.' });
    }
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (process.env.CLOUDFLARE_SYNC_TOKEN) {
        headers.Authorization = `Bearer ${process.env.CLOUDFLARE_SYNC_TOKEN}`;
      }
      const cfRes = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ vaultId, ciphertext, iv, salt, updatedAt: new Date().toISOString() }),
      });
      if (!cfRes.ok) {
        return res.status(502).json({ error: `Cloudflare worker returned ${cfRes.status}` });
      }
      return res.json({ ok: true, syncedAt: new Date().toISOString() });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Cloudflare sync failed.' });
    }
  });

  app.get('/api/storage/cloudflare/pull/:vaultId', async (req, res) => {
    const endpoint = process.env.CLOUDFLARE_SYNC_URL;
    if (!endpoint) {
      return res.status(400).json({ error: 'CLOUDFLARE_SYNC_URL is not configured on the server.' });
    }
    try {
      const headers: Record<string, string> = {};
      if (process.env.CLOUDFLARE_SYNC_TOKEN) {
        headers.Authorization = `Bearer ${process.env.CLOUDFLARE_SYNC_TOKEN}`;
      }
      const url = `${endpoint.replace(/\/$/, '')}?vaultId=${encodeURIComponent(req.params.vaultId)}`;
      const cfRes = await fetch(url, { headers });
      if (!cfRes.ok) {
        return res.status(cfRes.status).json({ error: `Cloudflare worker returned ${cfRes.status}` });
      }
      const payload = await cfRes.json();
      return res.json({ ok: true, vault: payload });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Cloudflare pull failed.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MerQato Align server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
