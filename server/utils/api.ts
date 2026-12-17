export function apiError(
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return createError({
    statusCode,
    statusMessage: message,
    message,
    data: {
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    },
  })
}

export function ok<T>(data: T): { data: T } {
  return { data }
}

export function getRouteParam(event: import('h3').H3Event, name: string): string {
  const value = getRouterParam(event, name)
  if (!value) {
    throw apiError(400, 'INVALID_ROUTE_PARAM', `缺少路由参数：${name}`)
  }
  return value
}
