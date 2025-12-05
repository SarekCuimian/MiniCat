export interface SessionInfo {
  sessionId: string
  createdAt: number
}

export interface SqlExecutionResponse {
  success: boolean
  data?: string
  error?: string
}

export interface ConnectionConfig {
  host: string
  port: number
}

export type ExecutionStatus = 'success' | 'error' | 'info'

export interface SqlExecutionEntry {
  id: string
  sql: string
  executedAt: number
  durationMs: number
  status: ExecutionStatus
  resultText?: string
  error?: string
}
