/* api/mark.js — Função serverless da Vercel usada SOMENTE pelo assistente Mark Kvothe (modo Mestre).
   Ela guarda a chave da API no servidor (variável de ambiente) para que ela nunca apareça no navegador.

   Variáveis de ambiente (Vercel → Settings → Environment Variables):
     ANTHROPIC_API_KEY  (obrigatória)  chave da API da Anthropic
     MARK_PASSWORD      (obrigatória)  senha que o mestre digita no painel do Mark; sem ela ninguém consegue usar sua chave
     MARK_MODEL         (opcional)     modelo; padrão claude-sonnet-5-5

   O servidor NÃO executa nada do que a IA devolve: apenas repassa a resposta. Quem executa (e valida) é o navegador. */
const buckets = new Map(); // limite simples por IP (best-effort; cada instância tem a sua memória)

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const key = process.env.ANTHROPIC_API_KEY, pass = process.env.MARK_PASSWORD;
  if (!key || !pass) return res.status(503).json({ error: 'Servidor sem configuração: defina ANTHROPIC_API_KEY e MARK_PASSWORD na Vercel.' });
  if (req.headers['x-mark-password'] !== pass) return res.status(401).json({ error: 'Senha incorreta.' });

  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim(), now = Date.now();
  const b = (buckets.get(ip) || []).filter(t => now - t < 60000);
  if (b.length >= 20) return res.status(429).json({ error: 'Muitas ordens seguidas.' });
  b.push(now); buckets.set(ip, b);
  if (buckets.size > 500) buckets.clear();

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch (e) { body = null } }
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Pedido inválido.' });
  if (JSON.stringify(body).length > 120000) return res.status(413).json({ error: 'Pedido grande demais.' });

  const text = v => typeof v === 'string' ? v.slice(0, 20000) : '';
  const messages = (Array.isArray(body.messages) ? body.messages : []).slice(-10)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: text(m.content) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'Pedido inválido.' });
  const tools = (Array.isArray(body.tools) ? body.tools : []).slice(0, 30)
    .filter(t => t && /^[a-z_]{1,40}$/.test(t.name) && t.input_schema && typeof t.input_schema === 'object')
    .map(t => ({ name: t.name, description: text(t.description).slice(0, 1500), input_schema: t.input_schema }));

  const payload = {
    model: process.env.MARK_MODEL || 'claude-sonnet-5-5',
    max_tokens: Math.min(+body.max_tokens || 3500, 4000),
    system: 'Você só ajuda com tarefas do jogo PokeRPG dentro do site. Recuse qualquer outro uso.\n' + text(body.system),
    messages
  };
  if (tools.length) { payload.tools = tools; payload.tool_choice = { type: 'auto' } }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(payload)
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status >= 500 ? 502 : r.status).json({ error: (data.error && data.error.message) || 'A API recusou o pedido.' });
    return res.status(200).json({ content: data.content || [], stop_reason: data.stop_reason });
  } catch (e) {
    return res.status(502).json({ error: 'Não consegui falar com a IA.' });
  }
};
