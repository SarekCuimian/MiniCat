<script setup lang="ts">
import { reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import SessionSidebar from '@/components/sidebar/SessionSidebar.vue'
import SqlWorkspace from '@/components/workspace/SqlWorkspace.vue'
import { useSessionStore } from '@/stores/session'

const sessionStore = useSessionStore()
const { currentSession, executions, isCreating, isClosing, isRunning, connectionConfig } =
  storeToRefs(sessionStore)


const connectDialogVisible = ref(false)
const connectFormRef = ref<FormInstance>()
const connectionForm = reactive({
  host: connectionConfig.value.host,
  port: connectionConfig.value.port,
})

const connectionRules: FormRules<typeof connectionForm> = {
  host: [
    { required: true, message: '请输入 MiniSQL 地址', trigger: 'blur' },
    { min: 3, message: '地址长度至少 3 个字符', trigger: 'blur' },
  ],
  port: [
    { required: true, message: '请输入端口', trigger: 'change' },
    {
      type: 'number',
      min: 1,
      max: 65535,
      message: '端口需在 1 ~ 65535 之间',
      trigger: 'change',
    },
  ],
}

const handleCreate = () => {
  connectionForm.host = connectionConfig.value.host
  connectionForm.port = connectionConfig.value.port
  connectDialogVisible.value = true
}

const handleSubmitConnection = async () => {
  if (!connectFormRef.value) return
  try {
    await connectFormRef.value.validate()
  } catch {
    return
  }

  try {
    await sessionStore.createSession({
      host: connectionForm.host.trim(),
      port: Number(connectionForm.port) || 3306,
    })
    connectDialogVisible.value = false
    ElMessage.success('会话已创建')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '会话创建失败')
  }
}

const handleClose = async () => {
  try {
    await sessionStore.closeSession()
    ElMessage.info('会话已关闭')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '关闭失败')
  }
}

const handleRunSql = async ({ sql }: { sql: string }) => {
  try {
    const result = await sessionStore.runSql(sql)
    if (result.status === 'success') {
      ElMessage.success('执行成功')
    } else {
      ElMessage.error(result.error ?? '执行失败')
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '执行失败')
  }
}

</script>

<template>
  <div class="desktop-shell">
    <header class="window-bar"></header>
    <div class="app-shell">
      <SessionSidebar
        :session="currentSession"
        :executions="executions"
        :is-creating="isCreating"
        :is-closing="isClosing"
        :connection-host="connectionConfig.host"
        :connection-port="connectionConfig.port"
        @create="handleCreate"
        @close="handleClose"
      />
      <SqlWorkspace
        :session="currentSession"
        :executions="executions"
        :is-running="isRunning"
        @run="handleRunSql"
      />
    </div>
    <el-dialog
      v-model="connectDialogVisible"
      title="连接 MiniSQL"
      width="420px"
      class="connect-dialog"
    >
      <p class="dialog-description">
        请输入 MiniSQL 服务的主机地址与端口，系统将基于该配置创建新的数据库会话。
      </p>
      <el-form
        ref="connectFormRef"
        :model="connectionForm"
        :rules="connectionRules"
        label-width="90px"
        status-icon
      >
        <el-form-item label="主机地址" prop="host">
          <el-input
            v-model="connectionForm.host"
            placeholder="例如 127.0.0.1"
            autocomplete="off"
          />
        </el-form-item>
        <el-form-item label="端口" prop="port">
          <el-input-number
            v-model="connectionForm.port"
            :min="1"
            :max="65535"
            :controls="false"
            placeholder="9999"
            class="port-input"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="connectDialogVisible = false">取消</el-button>
          <el-button
            type="primary"
            :loading="isCreating"
            @click="handleSubmitConnection"
          >
            连接
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.desktop-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 0;
  background: radial-gradient(circle at top, rgba(35, 64, 142, 0.4), transparent 55%),
    linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(8, 13, 21, 0.95) 100%);
}

.window-bar {
  height: 38px;
  background: #0a1324;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  position: sticky;
  top: 0;
  z-index: 20;
  -webkit-user-select: none;
  -webkit-app-region: drag;
}


.app-shell {
  flex: 1;
  display: flex;
  gap: 24px;
  padding: 0 32px 32px;
  box-sizing: border-box;
}

@media (max-width: 960px) {
  .app-shell {
    flex-direction: column;
    padding: 0 16px 24px;
  }
}

.dialog-description {
  margin: 0 0 12px;
  color: #7f8db3;
  font-size: 14px;
  line-height: 1.6;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.port-input {
  width: 100%;
}

.connect-dialog :deep(.el-dialog) {
  background: rgba(8, 13, 21, 0.98);
  border: 1px solid rgba(64, 111, 255, 0.25);
  border-radius: 24px;
  box-shadow: 0 24px 60px rgba(7, 14, 34, 0.7);
}

.connect-dialog :deep(.el-dialog__title) {
  color: #f3f6ff;
  font-weight: 600;
}

.connect-dialog :deep(.el-dialog__body) {
  color: #c2cdee;
}

.connect-dialog :deep(.el-dialog__headerbtn .el-dialog__close) {
  color: #7f8db3;
}

.connect-dialog :deep(.el-form-item__label) {
  color: #9fb2da;
}

.connect-dialog :deep(.el-input__wrapper),
.connect-dialog :deep(.el-input-number .el-input__wrapper) {
  background: rgba(11, 18, 32, 0.9);
  border-radius: 14px;
  border: 1px solid rgba(64, 111, 255, 0.3);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.02);
}

.connect-dialog :deep(.el-input__wrapper:focus),
.connect-dialog :deep(.el-input__wrapper.is-focus),
.connect-dialog :deep(.el-input-number .is-focus) {
  box-shadow: 0 0 0 2px rgba(64, 239, 192, 0.25);
  border-color: rgba(64, 239, 192, 0.4);
}

.port-input :deep(.el-input__inner) {
  text-align: left;
}

.dialog-footer :deep(.el-button--primary) {
  background: linear-gradient(135deg, #4fc3ff, #2f6bff);
  border: none;
  color: #fff;
  box-shadow: 0 10px 24px rgba(47, 107, 255, 0.35);
}

.dialog-footer :deep(.el-button) {
  border-radius: 999px;
  min-width: 120px;
}
</style>
