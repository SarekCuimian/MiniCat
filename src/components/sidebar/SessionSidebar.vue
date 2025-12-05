<script setup lang="ts">
import { computed } from 'vue'
import dayjs from 'dayjs'
import { Connection, SwitchButton } from '@element-plus/icons-vue'
import type { SessionInfo, SqlExecutionEntry } from '@/types/session'

const props = defineProps<{
  session: SessionInfo | null
  executions: SqlExecutionEntry[]
  isCreating: boolean
  isClosing: boolean
  connectionHost: string
  connectionPort: number
}>()

const emit = defineEmits(['create', 'close'])

const sessionStatusText = computed(() => {
  if (!props.session) return '未连接'
  return '已连接'
})

const sessionStatusColor = computed(() => {
  if (!props.session) return '#ffb74d'
  return '#40efc0'
})
</script>

<template>
  <aside class="session-sidebar">
    <header class="sidebar-header">
      <div class="brand">
        <div class="brand-logo">MC</div>
        <div>
          <p class="brand-title">MiniCat Studio</p>
          <p class="brand-subtitle">数据库会话控制</p>
        </div>
      </div>
      <div class="status-chip">
        <span class="status-dot" :style="{ background: sessionStatusColor }" />
        {{ sessionStatusText }}
      </div>
    </header>

    <section class="session-panel">
      <p class="panel-label">当前会话</p>
      <p class="connection-target">
        目标：{{ connectionHost }}:{{ connectionPort }}
      </p>
      <div class="session-meta" v-if="session">
        <p>ID: {{ session.sessionId }}</p>
        <p>创建时间：{{ dayjs(session.createdAt).format('YYYY-MM-DD HH:mm:ss') }}</p>
      </div>
      <div v-else class="session-empty">
        暂无会话，点击下方按钮创建与 MiniSQL 的连接。
      </div>
      <div class="session-actions">
        <el-button
          type="primary"
          round
          :loading="isCreating"
          @click="emit('create')"
        >
          <el-icon><Connection /></el-icon>
          <span>新建会话</span>
        </el-button>
        <el-button
          type="danger"
          plain
          round
          :disabled="!session"
          :loading="isClosing"
          @click="emit('close')"
        >
          <el-icon><SwitchButton /></el-icon>
          <span>关闭会话</span>
        </el-button>
      </div>
    </section>

    <section class="history-panel">
      <div class="panel-label">执行历史</div>
      <el-scrollbar class="history-scroll">
        <div v-if="executions.length === 0" class="history-empty">
          <p>还没有执行记录</p>
          <small>创建会话后，输入 SQL 并执行可查看历史。</small>
        </div>
        <ul v-else class="history-list">
          <li
            v-for="item in executions"
            :key="item.id"
            class="history-item"
          >
            <div class="history-item__status" :data-status="item.status" />
            <div class="history-item__content">
              <p class="history-sql">
                {{ item.sql.trim() || '空语句' }}
              </p>
              <small>
                {{ dayjs(item.executedAt).format('HH:mm:ss') }} · {{ item.durationMs }}ms
              </small>
            </div>
            <el-tag
              size="small"
              :type="item.status === 'success' ? 'success' : 'danger'"
              effect="dark"
            >
              {{ item.status === 'success' ? '成功' : '失败' }}
            </el-tag>
          </li>
        </ul>
      </el-scrollbar>
    </section>
  </aside>
</template>

<style scoped>
.session-sidebar {
  width: 300px;
  background: rgba(8, 13, 21, 0.92);
  border-right: 1px solid #1f2d45;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  color: #e8eefc;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-logo {
  width: 40px;
  height: 40px;
  background: linear-gradient(180deg, #2f6bff, #40efc0);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: #0b1020;
}

.brand-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.brand-subtitle {
  margin: 0;
  font-size: 12px;
  opacity: 0.6;
}

.status-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  font-size: 12px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #ffb74d;
}

.session-panel,
.history-panel {
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid #1e2f4f;
  border-radius: 16px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-label {
  font-size: 13px;
  letter-spacing: 0.08em;
  opacity: 0.7;
  text-transform: uppercase;
  margin: 0;
}

.connection-target {
  margin: 0;
  font-size: 13px;
  color: #8aa1ce;
}

.session-meta {
  padding: 12px;
  background: rgba(10, 16, 28, 0.9);
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.6;
  word-break: break-all;
}

.session-empty {
  padding: 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  font-size: 13px;
  color: #b8c5e5;
}

.session-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}

.session-actions :deep(.el-button) {
  width: 100%;
  justify-content: center;
  height: 48px;
  font-size: 15px;
  font-weight: 600;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
}

.session-actions :deep(.el-button .el-icon) {
  margin-right: 0;
  font-size: 18px;
}

.session-actions :deep(.el-button.el-button--primary) {
  background: linear-gradient(135deg, #4fc3ff, #2f6bff);
  box-shadow: 0 6px 18px rgba(47, 107, 255, 0.35);
}

.session-actions :deep(.el-button.el-button--danger.is-plain) {
  background: #ffe2ea;
  color: #ff6b6b;
  border: none;
  box-shadow: inset 0 0 0 1px rgba(255, 107, 107, 0.15);
}

.session-actions :deep(.el-button.is-disabled),
.session-actions :deep(.el-button.is-disabled:hover) {
  opacity: 0.7;
  box-shadow: none;
}

.session-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

.history-scroll {
  max-height: 40vh;
}

.history-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(10, 16, 28, 0.85);
  border-radius: 12px;
  padding: 10px 12px;
  border: 1px solid transparent;
  transition: border-color 0.2s;
}

.history-item:hover {
  border-color: rgba(64, 239, 192, 0.4);
}

.history-item__status {
  width: 12px;
  height: 12px;
  border-radius: 999px;
  flex-shrink: 0;
  background: #4a5568;
}

.history-item__status[data-status='success'] {
  background: #40efc0;
}

.history-item__status[data-status='error'] {
  background: #ff6b6b;
}

.history-item__content {
  flex: 1;
}

.history-sql {
  margin: 0 0 4px;
  font-size: 13px;
  line-height: 1.4;
  color: #e5ecff;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.history-item small {
  color: #9ba8c9;
}

.history-empty {
  text-align: center;
  color: #96a0c6;
  padding: 20px 12px;
}

.history-empty p {
  margin-bottom: 8px;
  font-weight: 500;
}
</style>
