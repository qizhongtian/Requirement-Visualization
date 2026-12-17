import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'

function getS3Settings() {
  const config = useRuntimeConfig()
  return {
    endpoint: String(config.s3Endpoint || process.env.S3_ENDPOINT || ''),
    region: String(config.s3Region || process.env.S3_REGION || 'us-east-1'),
    bucket: String(config.s3Bucket || process.env.S3_BUCKET || ''),
    accessKeyId: String(config.s3AccessKeyId || process.env.S3_ACCESS_KEY_ID || ''),
    secretAccessKey: String(config.s3SecretAccessKey || process.env.S3_SECRET_ACCESS_KEY || ''),
    forcePathStyle:
      process.env.S3_FORCE_PATH_STYLE === 'true' || Boolean(config.s3ForcePathStyle),
  }
}

function isS3Enabled(): boolean {
  const settings = getS3Settings()
  return Boolean(settings.bucket && settings.endpoint)
}

function getS3Client(): S3Client {
  const settings = getS3Settings()
  return new S3Client({
    region: settings.region,
    endpoint: settings.endpoint,
    forcePathStyle: settings.forcePathStyle,
    credentials: {
      accessKeyId: settings.accessKeyId,
      secretAccessKey: settings.secretAccessKey,
    },
  })
}

function resolveLocalKey(storageKey: string): string {
  const root = resolve(process.cwd(), '.data', 'files')
  const target = resolve(root, storageKey)
  if (target !== root && !target.startsWith(`${root}${sep}`)) {
    throw new Error('INVALID_STORAGE_KEY')
  }
  return target
}

export function buildDocumentStorageKey(projectId: string, documentId: string): string {
  return `documents/${projectId}/${documentId}/original.html`
}

export async function putTextObject(storageKey: string, content: string, contentType: string): Promise<void> {
  if (isS3Enabled()) {
    const settings = getS3Settings()
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: settings.bucket,
        Key: storageKey,
        Body: Buffer.from(content, 'utf8'),
        ContentType: contentType,
      }),
    )
    return
  }

  const target = resolveLocalKey(storageKey)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, content, 'utf8')
}

export async function getTextObject(storageKey: string): Promise<string> {
  if (isS3Enabled()) {
    const settings = getS3Settings()
    const response = await getS3Client().send(
      new GetObjectCommand({
        Bucket: settings.bucket,
        Key: storageKey,
      }),
    )
    if (!response.Body) throw new Error('OBJECT_NOT_FOUND')
    return response.Body.transformToString('utf8')
  }

  return readFile(resolveLocalKey(storageKey), 'utf8')
}

export function getStorageMode(): 's3' | 'local' {
  return isS3Enabled() ? 's3' : 'local'
}
