import { env } from '../config.js';

export const redact = (s) =>
  String(s)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email removed]')
    .replace(/\+?\d[\d\s-]{6,}\d/g, '[number removed]');

export const aiProvider = () => (env.GROQ_API_KEY ? 'groq' : env.ANTHROPIC_API_KEY ? 'anthropic' : null);

export async function askAI(system, messages, maxTokens = 450) {
  if (env.GROQ_API_KEY) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL,
        max_tokens: Math.max(maxTokens, 650),
        reasoning_effort: 'low',
        temperature: 0.4,
        messages: [{ role: 'system', content: system }, ...messages],
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) {
      throw Object.assign(new Error('The AI service is unavailable right now.'), { status: 502 });
    }
    const j = await r.json();
    return String(j.choices?.[0]?.message?.content || '').trim();
  }

  if (env.ANTHROPIC_API_KEY) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model: env.AI_MODEL, max_tokens: maxTokens, system, messages }),
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) throw Object.assign(new Error('The AI service is unavailable right now.'), { status: 502 });
    const j = await r.json();
    return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
  }

  throw Object.assign(new Error('AI assistant is not configured on this server.'), { status: 503 });
}
