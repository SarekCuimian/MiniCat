<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Codemirror } from 'vue-codemirror'
import { sql as sqlLanguage } from '@codemirror/lang-sql'
import { EditorView, keymap } from '@codemirror/view'
import { Prec } from '@codemirror/state'
import { defaultKeymap, historyKeymap, insertNewline } from '@codemirror/commands'
import { oneDark } from '@codemirror/theme-one-dark'
import { ElMessage } from 'element-plus'
import { Tickets, Timer, RefreshRight } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import type { SessionInfo, SqlExecutionEntry } from '@/types/session'
import { useSessionStore } from '@/stores/session'

const props = defineProps<{
  session: SessionInfo | null
  executions: SqlExecutionEntry[]
  isRunning: boolean
}>()

const emit = defineEmits<{
  (e: 'run', payload: { sql: string }): void
}>()

const sessionStore = useSessionStore()
const { sqlHistory, historyIndex } = storeToRefs(sessionStore)
const sqlText = ref(sqlHistory.value[0] ?? 'select 1;')
const draftSql = ref(sqlText.value)
const applyingHistory = ref(false)
const latestExecution = computed(() => props.executions[0] ?? null)
const activeTab = ref('result')

watch(historyIndex, (nextIndex, previousIndex) => {
  if (nextIndex === null) {
    if (previousIndex !== null) {
      applyingHistory.value = true
      sqlText.value = draftSql.value
      nextTick(() => {
        applyingHistory.value = false
      })
    }
    return
  }

  if (previousIndex === null) {
    draftSql.value = sqlText.value
  }

  applyingHistory.value = true
  sqlText.value = sqlHistory.value[nextIndex] ?? ''
  nextTick(() => {
    applyingHistory.value = false
  })
})

watch(sqlText, (value) => {
  if (!applyingHistory.value && historyIndex.value === null) {
    draftSql.value = value
  }
})

const handleRun = () => {
  const sql = sqlText.value.trim()
  if (!sql) {
    ElMessage.warning('SQL 内容不能为空')
    return
  }
  emit('run', { sql: sqlText.value })
}

const handleReset = () => {
  sqlText.value = ''
  sessionStore.setHistoryIndex(null)
}

const handleHistoryKey = (direction: 'previous' | 'next', view: EditorView) => {
  if (!sqlHistory.value.length) return false
  const selection = view.state.selection.main
  if (!selection.empty) return false

  if (direction === 'previous') {
    if (!isCursorAtPromptStart(view)) return false
    const target = (historyIndex.value ?? -1) + 1
    if (target >= sqlHistory.value.length) return false
    sessionStore.setHistoryIndex(target)
    return true
  }

  if (!isCursorAtPromptEnd(view)) return false
  if (historyIndex.value === null) return false
  const target = historyIndex.value - 1
  sessionStore.setHistoryIndex(target < 0 ? null : target)
  return true
}

const isCursorAtPromptStart = (view: EditorView) => {
  const selection = view.state.selection.main
  const line = view.state.doc.lineAt(selection.head)
  return selection.empty && line.number === 1 && selection.head === line.from
}

const isCursorAtPromptEnd = (view: EditorView) => {
  const selection = view.state.selection.main
  const line = view.state.doc.lineAt(selection.head)
  return selection.empty && line.number === view.state.doc.lines && selection.head === line.to
}

const handleEditorReady = (payload: { view: EditorView }) => {
  payload.view.dispatch({
    selection: { anchor: payload.view.state.doc.length },
  })
}

const sqlKeymap = keymap.of([
  {
    key: 'Enter',
    run: () => {
      handleRun()
      return true
    },
  },
  {
    key: 'Mod-Enter',
    run: () => {
      handleRun()
      return true
    },
  },
  {
    key: 'Shift-Enter',
    run: (view) => insertNewline(view),
  },
  {
    key: 'ArrowUp',
    run: (view) => handleHistoryKey('previous', view),
  },
  {
    key: 'ArrowDown',
    run: (view) => handleHistoryKey('next', view),
  },
])

const editorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'rgba(7, 12, 22, 0.9)',
      borderRadius: '18px',
      border: '1px solid #1f2d45',
    },
    '.cm-content': {
      padding: '16px',
      fontFamily: "'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace",
      fontSize: '14px',
    },
    '.cm-scroller': {
      fontFamily: "'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace",
    },
    '.cm-line': {
      paddingLeft: '60px',
      position: 'relative',
    },
    '.cm-line::before': {
      content: "'sql>'",
      color: '#43c6ac',
      position: 'absolute',
      left: '16px',
      opacity: 0.9,
      fontWeight: 600,
    },
    '&.cm-focused': {
      outline: 'none',
      borderColor: '#2f6bff',
      boxShadow: '0 0 0 2px rgba(47, 107, 255, 0.3)',
    },
    '.cm-placeholder': {
      color: '#5f6f97',
      fontStyle: 'normal',
    },
  },
  { dark: true },
)

const editorExtensions = computed(() => [
  Prec.highest(sqlKeymap),
  sqlLanguage(),
  oneDark,
  EditorView.lineWrapping,
  editorTheme,
  keymap.of([...defaultKeymap, ...historyKeymap]),
])

const editorPlaceholder = computed(() =>
  props.session ? '输入 SQL，使用 ⌘/Ctrl + Enter 执行' : '请先在左侧创建会话',
)
</script>

<template>
  <section class="workspace">
    <div class="workspace-toolbar">
      <div>
        <p class="workspace-title">SQL 工作台</p>
        <p class="workspace-subtitle">
          {{
            session
              ? `会话 ${session.sessionId} · 建立于 ${dayjs(session.createdAt).format('HH:mm:ss')}`
              : '请先在左侧创建会话'
          }}
        </p>
      </div>
      <div class="toolbar-actions">
        <el-button
          type="primary"
          size="large"
          :disabled="!session"
          :loading="isRunning"
          @click="handleRun"
        >
          <el-icon><Tickets /></el-icon>
          <span>{{ session ? '执行 (⌘/Ctrl + Enter)' : '等待会话' }}</span>
        </el-button>
        <el-button plain size="large" :disabled="!sqlText" @click="handleReset">
          <el-icon><RefreshRight /></el-icon>
          <span>清空</span>
        </el-button>
      </div>
    </div>

    <div class="editor-shell">
      <Codemirror
        v-model="sqlText"
        :extensions="editorExtensions"
        :placeholder="editorPlaceholder"
        :disabled="!session"
        class="sql-editor"
        @ready="handleEditorReady"
      />
      <div class="editor-hint">
        <el-icon><Timer /></el-icon>
        <span>执行历史共 {{ executions.length }} 条</span>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="result-tabs">
      <el-tab-pane label="执行结果" name="result">
        <div v-if="!latestExecution" class="result-empty">
          <p>暂无结果</p>
          <small>执行 SQL 后将在此展示格式化文本。</small>
        </div>
        <div v-else class="result-panel">
          <div class="result-header" :data-status="latestExecution.status">
            <span>
              {{ latestExecution.status === 'success' ? '执行成功' : '执行失败' }}
            </span>
            <small>
              {{ dayjs(latestExecution.executedAt).format('HH:mm:ss') }} · {{ latestExecution.durationMs }}ms
            </small>
          </div>
          <pre class="result-surface">
{{ latestExecution.status === 'success' ? (latestExecution.resultText || '无返回结果') : (latestExecution.error || '未知错误') }}
          </pre>
        </div>
      </el-tab-pane>
      <el-tab-pane label="执行日志" name="logs">
        <div class="logs-panel">
          <div
            v-for="item in executions"
            :key="item.id"
            class="log-row"
          >
            <span class="log-time">
              {{ dayjs(item.executedAt).format('HH:mm:ss') }}
            </span>
            <span class="log-status" :data-status="item.status">
              {{ item.status === 'success' ? '成功' : '失败' }}
            </span>
            <span class="log-sql">{{ item.sql }}</span>
            <span class="log-duration">{{ item.durationMs }}ms</span>
          </div>
          <p v-if="executions.length === 0" class="logs-empty">暂无日志</p>
        </div>
      </el-tab-pane>
    </el-tabs>
  </section>
</template>

<style scoped>
.workspace {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px 32px;
}

.workspace-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  background: rgba(8, 13, 21, 0.8);
  border: 1px solid #1f2d45;
  border-radius: 16px;
  padding: 18px 24px;
}

.workspace-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.workspace-subtitle {
  margin: 4px 0 0;
  color: #9ba8c9;
}

.toolbar-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.editor-shell {
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sql-editor {
  position: relative;
  border-radius: 18px;
  padding: 2px;
  background: radial-gradient(circle at top, rgba(64, 239, 192, 0.18), transparent 55%);
}

.sql-editor :deep(.cm-editor) {
  min-height: 240px;
  background: rgba(4, 10, 20, 0.95);
  border-radius: 16px;
  border: 1px solid rgba(31, 45, 69, 0.9);
  overflow: hidden;
}

.sql-editor :deep(.cm-editor.cm-disabled) {
  opacity: 0.5;
}

.editor-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #93a1c7;
  font-size: 13px;
}

.result-tabs :deep(.el-tabs__item) {
  color: #b0bddf;
}

.result-tabs :deep(.el-tabs__item.is-active) {
  color: #fff;
}

.result-tabs :deep(.el-tabs__nav-wrap::after) {
  background-color: transparent;
}

.result-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(64, 239, 192, 0.08);
  border-radius: 12px;
  padding: 12px 16px;
  border: 1px solid rgba(64, 239, 192, 0.3);
  color: #40efc0;
}

.result-header[data-status='error'] {
  background: rgba(255, 107, 107, 0.08);
  border-color: rgba(255, 107, 107, 0.4);
  color: #ff6b6b;
}

.result-empty {
  text-align: center;
  color: #96a0c6;
  padding: 40px 12px;
  background: rgba(7, 12, 22, 0.7);
  border-radius: 16px;
  border: 1px dashed rgba(255, 255, 255, 0.1);
}

.logs-panel {
  max-height: 240px;
  overflow: auto;
  background: rgba(8, 13, 21, 0.8);
  border: 1px solid #1f2d45;
  border-radius: 16px;
  padding: 12px 0;
}

.log-row {
  display: grid;
  grid-template-columns: 90px 70px 1fr 80px;
  gap: 12px;
  padding: 10px 24px;
  font-size: 13px;
  align-items: center;
  color: #c5d2f0;
}

.log-row + .log-row {
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.log-status[data-status='success'] {
  color: #40efc0;
}

.log-status[data-status='error'] {
  color: #ff6b6b;
}

.log-sql {
  font-family: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.logs-empty {
  text-align: center;
  color: #96a0c6;
  padding: 24px;
}

@media (max-width: 960px) {
  .workspace-toolbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .toolbar-actions {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .log-row {
    grid-template-columns: 90px 1fr;
    grid-auto-rows: auto;
  }
}
</style>
