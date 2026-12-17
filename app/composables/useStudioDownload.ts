export function useStudioDownload() {
  const exporting = ref<string | null>(null)

  function filenameFromDisposition(header: string | null, fallback: string): string {
    if (!header) return fallback
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1]
    if (utf8) {
      try {
        return decodeURIComponent(utf8)
      } catch {
        return fallback
      }
    }
    return /filename="([^"]+)"/i.exec(header)?.[1] || fallback
  }

  async function download(endpoint: string, fallbackName: string, loadingKey = endpoint): Promise<void> {
    exporting.value = loadingKey
    try {
      const response = await fetch(endpoint, { credentials: 'include' })
      if (!response.ok) {
        let errorMessage = `导出失败（${response.status}）`
        try {
          const payload = (await response.json()) as {
            data?: { error?: { message?: string } }
            message?: string
          }
          errorMessage = payload.data?.error?.message || payload.message || errorMessage
        } catch {
          // Keep status fallback.
        }
        throw new Error(errorMessage)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filenameFromDisposition(response.headers.get('content-disposition'), fallbackName)
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } finally {
      exporting.value = null
    }
  }

  return { exporting, download }
}
