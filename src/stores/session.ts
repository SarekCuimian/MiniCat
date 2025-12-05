import axios, { type AxiosError } from 'axios'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import * as sessionService from '@/services/sessionService'
import { setHttpClientBaseURL } from '@/services/httpClient'
import type { ConnectionConfig, SessionInfo, SqlExecutionEntry } from '@/types/session'

const STORAGE_KEY = 'minicat_session_state'

interface PersistedState {
  session: SessionInfo | null
  executions: SqlExecutionEntry[]
  connectionConfig: ConnectionConfig
  sqlHistory: string[]
}

export const useSessionStore = defineStore('session', () => {
  const persisted = loadPersistedState()
  const currentSession = ref<SessionInfo | null>(persisted?.session ?? null)
  const isCreating = ref(false)
  const isClosing = ref(false)
  const isRunning = ref(false)
  const executions = ref<SqlExecutionEntry[]>(persisted?.executions ?? [])
  const lastError = ref<string | null>(null)
  const connectionConfig = ref<ConnectionConfig>(
    persisted?.connectionConfig ?? {
      host: '127.0.0.1',
      port: 9906,
    },
  )
  syncHttpClientBase(connectionConfig.value)
  const sqlHistory = ref<string[]>(persisted?.sqlHistory ?? ['select 1;'])
  const historyIndex = ref<number | null>(null)

  const hasSession = computed(() => Boolean(currentSession.value))
  const lastExecution = computed(() => executions.value[0] ?? null)

  async function createSession(config?: ConnectionConfig) {
    if (isCreating.value) return currentSession.value
    isCreating.value = true
    lastError.value = null

    try {
      const payload = config ?? connectionConfig.value
      updateConnectionConfig(payload)
      const session = await sessionService.createSession(payload)
      currentSession.value = session
      executions.value = []
      return session
    } catch (error) {
      const message = resolveErrorMessage(error)
      lastError.value = message
      throw new Error(message)
    } finally {
      isCreating.value = false
    }
  }

  async function runSql(sql: string) {
    if (!currentSession.value) {
      const message = '请先创建会话'
      lastError.value = message
      throw new Error(message)
    }

    const executionId = crypto.randomUUID()
    const started = performance.now()
    pushHistory(sql)

    isRunning.value = true
    lastError.value = null

    try {
      const response = await sessionService.executeSql(currentSession.value.sessionId, sql)
      const entry: SqlExecutionEntry = {
        id: executionId,
        sql,
        executedAt: Date.now(),
        durationMs: Math.max(1, Math.round(performance.now() - started)),
        status: response.success ? 'success' : 'error',
        resultText: response.data,
        error: response.success ? undefined : response.error ?? 'SQL 执行失败',
      }

      executions.value = [entry, ...executions.value]

      if (!response.success) {
        lastError.value = entry.error ?? 'SQL 执行失败'
      }

      return entry
    } catch (error) {
      const message = resolveErrorMessage(error)
      const entry: SqlExecutionEntry = {
        id: executionId,
        sql,
        executedAt: Date.now(),
        durationMs: Math.max(1, Math.round(performance.now() - started)),
        status: 'error',
        error: message,
      }
      executions.value = [entry, ...executions.value]
      lastError.value = message

      if (isSessionMissing(error)) {
        resetSession()
      }

      throw new Error(message)
    } finally {
      isRunning.value = false
    }
  }

  async function closeSession(options?: { silent?: boolean }) {
    if (!currentSession.value) return
    if (!options?.silent) {
      isClosing.value = true
    }

    try {
      await sessionService.closeSession(currentSession.value.sessionId)
    } catch (error) {
      if (!isSessionMissing(error)) {
        const message = resolveErrorMessage(error)
        lastError.value = message
        throw new Error(message)
      }
    } finally {
      resetSession()
      isClosing.value = false
    }
  }

  function updateConnectionConfig(config: ConnectionConfig) {
    const normalized: ConnectionConfig = {
      host: config.host,
      port: Number(config.port) || 3306,
    }
    connectionConfig.value = normalized
    syncHttpClientBase(normalized)
  }

  function persistState() {
    if (typeof window === 'undefined') return
    const payload: PersistedState = {
      session: currentSession.value,
      executions: executions.value,
      connectionConfig: connectionConfig.value,
      sqlHistory: sqlHistory.value,
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch (error) {
      console.warn('无法持久化会话状态', error)
    }
  }

  if (typeof window !== 'undefined') {
    watch(
      () => ({
        session: currentSession.value,
        executions: executions.value,
        connectionConfig: connectionConfig.value,
        sqlHistory: sqlHistory.value,
      }),
      () => persistState(),
      { deep: true, immediate: true },
    )
  }

  function resetSession() {
    currentSession.value = null
    executions.value = []
    historyIndex.value = null
  }

  function pushHistory(sql: string) {
    const normalized = sql.trim()
    if (!normalized) return
    const existingIndex = sqlHistory.value.findIndex((item) => item === normalized)
    if (existingIndex >= 0) {
      sqlHistory.value.splice(existingIndex, 1)
    }
    sqlHistory.value.unshift(normalized)
    if (sqlHistory.value.length > 50) {
      sqlHistory.value.pop()
    }
    historyIndex.value = null
  }

  function setHistoryIndex(index: number | null) {
    historyIndex.value = index
  }

  return {
    currentSession,
    executions,
    lastExecution,
    lastError,
    connectionConfig,
    hasSession,
    isCreating,
    isClosing,
    isRunning,
    sqlHistory,
    historyIndex,
    createSession,
    runSql,
    closeSession,
    updateConnectionConfig,
    setHistoryIndex,
  }
})

function resolveErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ error?: string }>
    if (axiosError.response?.data?.error) {
      return axiosError.response.data.error
    }
    if (axiosError.response?.status === 503) {
      return '数据库连接暂不可用，请稍后再试'
    }
    if (axiosError.response?.status === 404) {
      return '会话已失效，请重新创建'
    }
  }

  if (error instanceof Error) {
    return error.message
  }

  return '未知错误，请稍后再试'
}

function isSessionMissing(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 404
}

  function loadPersistedState(): PersistedState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistedState
    return {
      session: parsed.session ?? null,
      executions: parsed.executions ?? [],
      connectionConfig: parsed.connectionConfig ?? {
        host: '127.0.0.1',
        port: 9906,
      },
      sqlHistory: parsed.sqlHistory ?? ['select 1;'],
    }
  } catch (error) {
    console.warn('读取持久化会话失败', error)
    return null
  }
}

function buildBaseURL(config: ConnectionConfig) {
  const protocol = import.meta.env.VITE_MINISQL_PROTOCOL || 'http'
  const basePath = import.meta.env.VITE_MINISQL_BASE_PATH || '/api'

  if (import.meta.env.DEV && !import.meta.env.VITE_DEFAULT_BASE_URL) {
    return '/api'
  }

  return `${protocol}://${config.host}:${config.port}${basePath}`
}

function syncHttpClientBase(config: ConnectionConfig) {
  setHttpClientBaseURL(buildBaseURL(config))
}
