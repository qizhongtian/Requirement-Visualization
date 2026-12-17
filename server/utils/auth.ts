import { createHmac, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import type { H3Event } from 'h3'
import type { AuthUser } from '../../shared/types/studio'
import { getRepository } from '../services/repository'
import { apiError } from './api'

const COOKIE_NAME = 'studio_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

interface SessionPayload {
  uid: string
  exp: number
}

let cachedSecret: string | null = null

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url')
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8')
}

async function resolveSessionSecret(): Promise<string> {
  if (cachedSecret) return cachedSecret
  const config = useRuntimeConfig()
  if (config.sessionSecret && config.sessionSecret.length >= 24) {
    cachedSecret = config.sessionSecret
    return cachedSecret
  }
  const secretPath = resolve(process.cwd(), '.data', '.session-secret')
  try {
    const stored = (await readFile(secretPath, 'utf8')).trim()
    if (stored.length >= 32) {
      cachedSecret = stored
      return stored
    }
  } catch {
    // Generate below.
  }
  const generated = crypto.randomUUID() + crypto.randomUUID()
  await mkdir(dirname(secretPath), { recursive: true })
  await writeFile(secretPath, generated, { encoding: 'utf8', mode: 0o600 })
  cachedSecret = generated
  return generated
}

async function sign(payload: string, secret: string): Promise<string> {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export async function createSessionToken(userId: string): Promise<string> {
  const secret = await resolveSessionSecret()
  const payload = base64UrlEncode(
    JSON.stringify({
      uid: userId,
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    } satisfies SessionPayload),
  )
  const signature = await sign(payload, secret)
  return `${payload}.${signature}`
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  const secret = await resolveSessionSecret()
  const expected = await sign(payload, secret)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as SessionPayload
    if (!parsed.uid || parsed.exp < Math.floor(Date.now() / 1000)) return null
    return parsed
  } catch {
    return null
  }
}

export async function setSessionCookie(event: H3Event, user: AuthUser): Promise<void> {
  const token = await createSessionToken(user.id)
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NUXT_SECURE_COOKIES === 'true',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

export async function getSessionUser(event: H3Event): Promise<AuthUser | null> {
  const token = getCookie(event, COOKIE_NAME)
  if (!token) return null
  const payload = await verifySessionToken(token)
  if (!payload) return null
  const user = await getRepository().getUser(payload.uid)
  if (!user) return null
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  }
}

export async function requireUser(event: H3Event): Promise<AuthUser> {
  const user = await getSessionUser(event)
  if (!user) {
    throw apiError(401, 'UNAUTHENTICATED', '请先登录工作区')
  }
  return user
}

export function verifyAccessCode(input: string): boolean {
  const config = useRuntimeConfig()
  const expected = String(config.accessCode || process.env.STUDIO_ACCESS_CODE || 'demo')
  const a = Buffer.from(input)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
