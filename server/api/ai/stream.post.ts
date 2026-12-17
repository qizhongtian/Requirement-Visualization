import { apiError } from '../../utils/api'
import { requireUser } from '../../utils/auth'
import { streamPlainText } from '../../services/ai/client'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const body = (await readBody(event).catch(() => null)) as { system?: unknown; user?: unknown } | null
  const system = typeof body?.system === 'string' ? body.system.slice(0, 4_000) : ''
  const user = typeof body?.user === 'string' ? body.user.slice(0, 20_000) : ''
  if (!user.trim()) {
    throw apiError(400, 'INVALID_AI_STREAM_INPUT', '缺少要发送给 AI 的内容')
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const item of streamPlainText({ system, user })) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(item)}\n\n`))
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'AI 流式请求失败'
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', message })}\n\n`))
      } finally {
        controller.close()
      }
    },
  })

  setHeader(event, 'Content-Type', 'text/event-stream; charset=utf-8')
  setHeader(event, 'Cache-Control', 'no-cache, no-transform')
  setHeader(event, 'Connection', 'keep-alive')
  return stream
})
