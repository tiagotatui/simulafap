// Rota /api/gerar do Gerador de Simulados (Cloudflare Pages Functions).
// Variáveis de ambiente (Configurações > Variáveis e segredos do projeto no Cloudflare):
//   GROQ_API_KEY  (obrigatória, tipo "Secret")  chave criada em console.groq.com
//   SENHA_ESCOLA  (opcional, tipo "Secret")     se definida, o site pede essa senha antes de gerar
//   GROQ_MODEL    (opcional)                    padrão: openai/gpt-oss-120b
//   GROQ_VISION_MODEL (opcional)                padrão: meta-llama/llama-4-scout-17b-16e-instruct (lê imagens)

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_PROMPT = 30000;

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

// Tira o JSON de dentro da resposta do modelo, mesmo que venha com texto ou ``` em volta.
function extrairJSON(txt) {
  if (!txt) return null;
  try { return JSON.parse(txt); } catch (e) {}
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(txt.slice(a, b + 1)); } catch (e) {} }
  return null;
}

export async function onRequestGet({ env }) {
  return json({ ok: true, senha: Boolean(env.SENHA_ESCOLA), modelo: env.GROQ_MODEL || 'openai/gpt-oss-120b' });
}

export async function onRequestPost({ request, env }) {
  if (!env.GROQ_API_KEY) return json({ erro: 'GROQ_API_KEY não configurada no Cloudflare.' }, 500);
  if (env.SENHA_ESCOLA && request.headers.get('x-senha') !== env.SENHA_ESCOLA) {
    return json({ erro: 'senha' }, 401);
  }

  let prompt = '', imagens = [];
  try { ({ prompt, imagens = [] } = await request.json()); } catch (e) {}
  if (!Array.isArray(imagens)) imagens = [];
  imagens = imagens.filter(u => typeof u === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(u) && u.length < 4_000_000).slice(0, 3);
  if (typeof prompt !== 'string' || !prompt.trim()) return json({ erro: 'pedido vazio' }, 400);
  if (prompt.length > MAX_PROMPT) return json({ erro: 'pedido grande demais' }, 413);

  const comImagem = imagens.length > 0;
  const modelo = comImagem ? (env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct') : (env.GROQ_MODEL || 'openai/gpt-oss-120b');
  const raciocina = /gpt-oss|qwen/i.test(modelo);
  const corpo = {
    model: modelo,
    messages: [
      { role: 'system', content: 'Você elabora questões de avaliação em português do Brasil. Responda somente com um objeto JSON válido, sem texto antes ou depois.' },
      { role: 'user', content: comImagem ? [{ type: 'text', text: prompt }, ...imagens.map(url => ({ type: 'image_url', image_url: { url } }))] : prompt },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.7,
    max_completion_tokens: 5000,
  };
  if (raciocina) { corpo.reasoning_effort = 'low'; corpo.include_reasoning = false; }

  let r;
  try {
    r = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    });
  } catch (e) {
    return json({ erro: 'não consegui falar com o Groq' }, 502);
  }

  if (r.status === 429) {
    const ra = parseFloat(r.headers.get('retry-after') || '');
    return json({ erro: 'limite', espera: Number.isFinite(ra) ? ra : 20 }, 429);
  }
  if (!r.ok) {
    const det = (await r.text()).slice(0, 300);
    return json({ erro: `Groq respondeu ${r.status}`, detalhe: det }, 502);
  }

  const d = await r.json();
  const txt = d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
  const obj = extrairJSON(txt);
  if (!obj) return json({ erro: 'resposta do modelo sem JSON válido' }, 502);
  const questoes = Array.isArray(obj) ? obj : (obj.questoes || []);
  return json({ questoes, uso: d.usage || null });
}
