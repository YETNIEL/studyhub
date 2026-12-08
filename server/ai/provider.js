/**
 * The one and only place StudyHub talks to a language model.
 *
 * Public API:
 *   generateAI({ system, prompt, temperature, maxTokens, timeoutMs }) -> { text, model }
 *   aiStatus() -> { configured, model }
 *   AiNotConfiguredError
 *
 * Transport: the OpenAI-compatible Chat Completions endpoint
 * (`POST {baseUrl}/chat/completions`), which OpenAI, OpenRouter, Groq, Together,
 * LM Studio and Ollama all expose. Nothing vendor-specific is assumed beyond
 * that documented shape. Configure it with three server-side variables:
 *
 *   AI_API_KEY   the key (never shipped to the browser)
 *   AI_BASE_URL  default https://api.openai.com/v1
 *   AI_MODEL     default gpt-4o-mini
 *
 * With no key, generateAI throws AiNotConfiguredError and the API answers 503;
 * the rest of the app keeps working offline.
 */
import { config } from '../config.js'

export class AiNotConfiguredError extends Error {
  constructor() {
    super('AI is not configured. Add AI_API_KEY to .env on the server, then restart.')
    this.name = 'AiNotConfiguredError'
  }
}

export function aiStatus() {
  const configured = Boolean(config.ai.apiKey)
  return { configured, model: configured ? config.ai.model : null }
}

/**
 * @param {{system?: string, prompt: string, temperature?: number, maxTokens?: number, timeoutMs?: number}} input
 * @returns {Promise<{text: string, model: string}>}
 */
export async function generateAI({ system, prompt, temperature = 0.3, maxTokens = 700, timeoutMs = 30_000 } = {}) {
  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw new TypeError('generateAI: prompt must be a non-empty string')
  }
  if (!config.ai.apiKey) throw new AiNotConfiguredError()

  const messages = []
  if (typeof system === 'string' && system.trim()) messages.push({ role: 'system', content: system })
  messages.push({ role: 'user', content: prompt })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(1000, Number(timeoutMs) || 30_000))

  try {
    const response = await fetch(`${config.ai.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.ai.apiKey}`,
      },
      body: JSON.stringify({
        model: config.ai.model,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      throw new Error(`AI provider responded ${response.status}: ${detail.slice(0, 300)}`)
    }

    const data = await response.json()
    const text = data?.choices?.[0]?.message?.content
    if (typeof text !== 'string' || !text.trim()) throw new Error('AI provider returned an empty answer')

    return { text: text.trim(), model: typeof data?.model === 'string' ? data.model : config.ai.model }
  } finally {
    clearTimeout(timer)
  }
}
