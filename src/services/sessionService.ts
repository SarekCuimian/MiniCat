import type { ConnectionConfig, SessionInfo, SqlExecutionResponse } from '@/types/session'
import httpClient from './httpClient'

export async function createSession(config?: ConnectionConfig): Promise<SessionInfo> {
  const { data } = await httpClient.post<SessionInfo>(
    '/sessions',
    undefined,
    config
      ? {
          params: {
            host: config.host,
            port: config.port,
          },
        }
      : undefined,
  )
  return data
}

export async function executeSql(sessionId: string, sql: string): Promise<SqlExecutionResponse> {
  const { data } = await httpClient.post<SqlExecutionResponse>(`/sessions/${sessionId}/sql`, {
    sql,
  })
  return data
}

export async function closeSession(sessionId: string): Promise<void> {
  await httpClient.delete(`/sessions/${sessionId}`)
}
