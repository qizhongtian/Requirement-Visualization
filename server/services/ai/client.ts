import { z } from 'zod'

export type AiProviderKind = 'openai' | 'compatible'

export interface AiRuntimeConfig {
  apiKey: string
  baseUrl: string
  model: string
  apiStyle: 'responses' | 'chat'
  maxRetries: number
  timeoutMs: number
  provider: AiProviderKind
}

export interface StructuredGenerationRequest<T> {
  schema: z.ZodType<T>
  schemaName: string
  schemaDescription: string
  system: string
  user: string
  signal?: AbortSignal
}

export interface StructuredGenerationResult<T> {
  data: T
  provider: AiProviderKind
  model: string
  usage?: Record<string, unknown>
}

export interface AiStreamEvent {
  type: 'delta' | 'done'
  delta?: string
  provider?: AiProviderKind
}

export function getAiRuntimeConfig(): AiRuntimeConfig | null {
  const config = useRuntimeConfig()
  const apiKey = String(config.aiApiKey || process.env.AI_API_KEY || '').trim()
  if (!apiKey) return null
  const baseUrl = String(config.aiBaseUrl || process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')
  const provider: AiProviderKind = /api\.openai\.com/i.test(baseUrl) ? 'openai' : 'compatible'
  const apiStyle = String(config.aiApiStyle || process.env.AI_API_STYLE || 'responses') === 'chat' ? 'chat' : 'responses'
  return {
    apiKey,
    baseUrl,
    model: String(config.aiModel || process.env.AI_MODEL || 'gpt-4.1-mini'),
    apiStyle,
    maxRetries: Math.max(0, Math.min(5, Number(config.aiMaxRetries || process.env.AI_MAX_RETRIES || 2))),
    timeoutMs: Math.max(5_000, Math.min(180_000, Number(config.aiTimeoutMs || process.env.AI_TIMEOUT_MS || 45_000))),
    provider,
  }
}

function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const zodWithJson = z as unknown as {
    toJSONSchema?: (input: z.ZodType, options?: Record<string, unknown>) => Record<string, unknown>
  }
  if (typeof zodWithJson.toJSONSchema !== 'function') {
    throw new Error('当前 Zod 版本不支持 JSON Schema 导出，请使用 Zod 4+')
  }
  const jsonSchema = zodWithJson.toJSONSchema(schema, { target: 'draft-7' })
  const copy = { ...jsonSchema }
  delete copy.$schema
  return copy
}

function combineSignals(timeoutMs: number, external?: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('AI_REQUEST_TIMEOUT')), timeoutMs)
  const onAbort = () => controller.abort(external?.reason ?? new Error('AI_REQUEST_ABORTED'))
  if (external) {
    if (external.aborted) onAbort()
    else external.addEventListener('abort', onAbort, { once: true })
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      external?.removeEventListener('abort', onAbort)
    },
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function shouldRetry(status: number): boolean {
  return status === 408 || status === 409 || status === 429 || status >= 500
}

class NonRetryableAiError extends Error {
  readonly nonRetryable = true
}

function extractErrorMessage(bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string } }
    if (parsed.error?.message) return parsed.error.message.slice(0, 400)
  } catch {
    // Fall through.
  }
  return bodyText.slice(0, 400) || '未知 AI 服务错误'
}

function extractResponsesText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const data = payload as Record<string, unknown>
  if (typeof data.output_text === 'string') return data.output_text
  if (typeof data.output_parsed === 'object' && data.output_parsed) {
    return JSON.stringify(data.output_parsed)
  }
  const output = data.output
  if (!Array.isArray(output)) return ''
  const chunks: string[] = []
  for (const item of output) {
    if (!item || typeof item !== 'object') continue
    const content = (item as { content?: unknown }).content
    if (!Array.isArray(content)) continue
    for (const part of content) {
      if (!part || typeof part !== 'object') continue
      const record = part as Record<string, unknown>
      if (typeof record.text === 'string') chunks.push(record.text)
      else if (typeof record.delta === 'string') chunks.push(record.delta)
    }
  }
  return chunks.join('')
}

function extractChatText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const choices = (payload as { choices?: unknown }).choices
  if (!Array.isArray(choices) || choices.length === 0) return ''
  const message = (choices[0] as { message?: { content?: unknown; parsed?: unknown } }).message
  if (!message) return ''
  if (message.parsed && typeof message.parsed === 'object') return JSON.stringify(message.parsed)
  if (typeof message.content === 'string') return message.content
  if (Array.isArray(message.content)) {
    return message.content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text
        }
        return ''
      })
      .join('')
  }
  return ''
}

export function parseJsonText<T>(text: string, schema: z.ZodType<T>): T {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  let candidate = cleaned
  if (!candidate.startsWith('{') && !candidate.startsWith('[')) {
    const start = candidate.indexOf('{')
    const end = candidate.lastIndexOf('}')
    if (start >= 0 && end > start) candidate = candidate.slice(start, end + 1)
  }
  const parsed: unknown = JSON.parse(candidate)
  return schema.parse(parsed)
}

async function requestJson(
  url: string,
  init: RequestInit,
  maxRetries: number,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Record<string, unknown>> {
  let lastError: Error | null = null
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const combined = combineSignals(timeoutMs, externalSignal)
    try {
      const response = await fetch(url, { ...init, signal: combined.signal })
      const text = await response.text()
      if (response.ok) {
        return JSON.parse(text) as Record<string, unknown>
      }
      const message = extractErrorMessage(text)
      const errorMessage = `AI_HTTP_${response.status}: ${message}`
      if (!shouldRetry(response.status) || attempt === maxRetries) {
        throw new NonRetryableAiError(errorMessage)
      }
      lastError = new Error(errorMessage)
    } catch (error) {
      if (error instanceof NonRetryableAiError) throw error
      const normalized = error instanceof Error ? error : new Error(String(error))
      if (normalized.name === 'AbortError' || normalized.message.includes('AI_REQUEST_ABORTED')) throw normalized
      if (attempt === maxRetries) throw normalized
      lastError = normalized
    } finally {
      combined.cleanup()
    }
    await sleep(350 * 2 ** attempt + Math.floor(Math.random() * 150))
  }
  throw lastError ?? new Error('AI_REQUEST_FAILED')
}

export async function generateStructured<T>(
  request: StructuredGenerationRequest<T>,
): Promise<StructuredGenerationResult<T>> {
  const config = getAiRuntimeConfig()
  if (!config) {
    throw new Error('AI_NOT_CONFIGURED')
  }

  const jsonSchema = toJsonSchema(request.schema)
  const tryResponses = async () => {
    const payload = await requestJson(
      `${config.baseUrl}/responses`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: config.model,
          input: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user },
          ],
          text: {
            format: {
              type: 'json_schema',
              name: request.schemaName,
              description: request.schemaDescription,
              schema: jsonSchema,
              strict: false,
            },
          },
        }),
      },
      config.maxRetries,
      config.timeoutMs,
      request.signal,
    )
    const outputText = extractResponsesText(payload)
    if (!outputText) throw new Error('AI_EMPTY_RESPONSE')
    return { outputText, usage: payload.usage as Record<string, unknown> | undefined }
  }

  const tryChat = async () => {
    const payload = await requestJson(
      `${config.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: request.schemaName,
              description: request.schemaDescription,
              schema: jsonSchema,
              strict: false,
            },
          },
        }),
      },
      config.maxRetries,
      config.timeoutMs,
      request.signal,
    )
    const outputText = extractChatText(payload)
    if (!outputText) throw new Error('AI_EMPTY_RESPONSE')
    return { outputText, usage: payload.usage as Record<string, unknown> | undefined }
  }

  let result: { outputText: string; usage?: Record<string, unknown> }
  if (config.apiStyle === 'chat') {
    result = await tryChat()
  } else {
    try {
      result = await tryResponses()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (/AI_HTTP_(400|404|405)/.test(message)) {
        result = await tryChat()
      } else {
        throw error
      }
    }
  }

  const data = parseJsonText(result.outputText, request.schema)
  return {
    data,
    provider: config.provider,
    model: config.model,
    usage: result.usage,
  }
}

export async function* streamPlainText(request: {
  system: string
  user: string
  signal?: AbortSignal
}): AsyncGenerator<AiStreamEvent> {
  const config = getAiRuntimeConfig()
  if (!config) throw new Error('AI_NOT_CONFIGURED')
  const combined = combineSignals(config.timeoutMs, request.signal)
  try {
    if (config.apiStyle === 'chat') {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          model: config.model,
          stream: true,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user },
          ],
        }),
        signal: combined.signal,
      })
      if (!response.ok || !response.body) {
        throw new Error(`AI_HTTP_${response.status}: ${extractErrorMessage(await response.text())}`)
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data:')) continue
          const data = line.slice(5).trim()
          if (!data || data === '[DONE]') continue
          try {
            const event = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> }
            const delta = event.choices?.[0]?.delta?.content
            if (delta) yield { type: 'delta', delta }
          } catch {
            // Ignore malformed provider events.
          }
        }
      }
      yield { type: 'done', provider: config.provider }
      return
    }

    const response = await fetch(`${config.baseUrl}/responses`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model: config.model,
        stream: true,
        input: [
          { role: 'system', content: request.system },
          { role: 'user', content: request.user },
        ],
      }),
      signal: combined.signal,
    })
    if (!response.ok || !response.body) {
      throw new Error(`AI_HTTP_${response.status}: ${extractErrorMessage(await response.text())}`)
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data || data === '[DONE]') continue
        try {
          const event = JSON.parse(data) as { type?: string; delta?: string }
          if (event.type === 'response.output_text.delta' && event.delta) {
            yield { type: 'delta', delta: event.delta }
          }
        } catch {
          // Ignore keep-alive or malformed events.
        }
      }
    }
    yield { type: 'done', provider: config.provider }
  } finally {
    combined.cleanup()
  }
}
