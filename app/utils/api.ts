export function extractApiErrorMessage(error: unknown, fallback = '请求失败，请稍后重试'): string {
  if (!error || typeof error !== 'object') return fallback
  const record = error as {
    data?: {
      data?: { error?: { message?: string }; message?: string }
      message?: string
      error?: { message?: string }
    }
    message?: string
    statusMessage?: string
  }
  return (
    record.data?.data?.error?.message ||
    record.data?.data?.message ||
    record.data?.error?.message ||
    record.data?.message ||
    record.statusMessage ||
    record.message ||
    fallback
  )
}

export async function apiRequest<T>(
  url: string,
  options: Parameters<typeof $fetch>[1] = {},
): Promise<T> {
  try {
    const response = await $fetch<{ data: T }>(url, options)
    return response.data
  } catch (error) {
    throw new Error(extractApiErrorMessage(error), { cause: error })
  }
}

export function downloadUrl(url: string): void {
  if (typeof window === 'undefined') return
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}
