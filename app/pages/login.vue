<script setup lang="ts">
import { NInput, useMessage } from 'naive-ui'
import { ArrowRight, Blocks, FileCode2, LockKeyhole, ScanSearch, ShieldCheck } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { apiRequest } from '~/utils/api'

definePageMeta({ layout: false })

const authStore = useAuthStore()
const route = useRoute()
const message = useMessage()

const email = ref('owner@studio.local')
const accessCode = ref('')
const submitting = ref(false)
const appConfig = ref<{
  aiConfigured: boolean
  storageMode: string
} | null>(null)

onMounted(async () => {
  try {
    appConfig.value = await apiRequest<{ aiConfigured: boolean; storageMode: string }>('/api/config')
  } catch {
    appConfig.value = null
  }
})

async function submitLogin() {
  if (!email.value.trim() || !accessCode.value.trim()) {
    message.warning('请输入邮箱和工作区访问口令')
    return
  }
  submitting.value = true
  try {
    await authStore.login(email.value.trim(), accessCode.value)
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') && !route.query.redirect.startsWith('//')
      ? route.query.redirect
      : '/'
    await navigateTo(redirect)
  } catch (error) {
    message.error(error instanceof Error ? error.message : '登录失败')
  } finally {
    submitting.value = false
  }
}

const flowSteps = [
  { label: '原始 HTML', detail: '隔离保存与预览', icon: FileCode2 },
  { label: '结构化需求', detail: '证据可追溯', icon: ScanSearch },
  { label: '交互原型', detail: 'JSON 驱动组件', icon: Blocks },
]
</script>

<template>
  <main class="login-page">
    <header class="login-header">
      <div class="login-brand">
        <span class="login-brand-mark">P</span>
        <span>
          <strong>Prototype Studio</strong>
          <small>AI requirement visualization</small>
        </span>
      </div>
      <div class="login-status">
        <span class="status-dot" :class="{ 'is-ready': appConfig?.aiConfigured }" />
        {{ appConfig?.aiConfigured ? 'AI 服务已连接' : '本地解析引擎可用' }}
      </div>
    </header>

    <section class="login-grid">
      <div class="login-story">
        <span class="eyebrow">从需求文档到可点击评审</span>
        <h1>让开发人员少读冗长文字，直接看懂页面、交互和规则。</h1>
        <p class="login-lead">
          导入原始 HTML 需求文档，由 AI 提炼结构化需求与来源证据，生成可交互的 Vue 页面原型，并在画布上完成关键区域标注。
        </p>

        <div class="flow-proof" aria-label="产品处理流程">
          <template v-for="(step, index) in flowSteps" :key="step.label">
            <div class="flow-step">
              <span class="flow-icon"><component :is="step.icon" :size="18" /></span>
              <span>
                <strong>{{ step.label }}</strong>
                <small>{{ step.detail }}</small>
              </span>
            </div>
            <ArrowRight v-if="index < flowSteps.length - 1" class="flow-arrow" :size="16" />
          </template>
        </div>

        <div class="assurance-list">
          <div class="assurance-item">
            <ShieldCheck :size="17" />
            <span>原始 HTML 独立保存，脚本在隔离 iframe 中禁用</span>
          </div>
          <div class="assurance-item">
            <LockKeyhole :size="17" />
            <span>AI API Key 只在服务端读取，不进入浏览器</span>
          </div>
        </div>
      </div>

      <div class="login-card-wrap">
        <div class="login-card">
          <div class="login-card-head">
            <span class="login-card-kicker">Workspace access</span>
            <h2>进入原型工作区</h2>
            <p>项目、需求版本、原型页面与标注均持久化保存。</p>
          </div>

          <form class="login-form" @submit.prevent="submitLogin">
            <label class="login-field">
              <span>工作邮箱</span>
              <n-input
                v-model:value="email"
                size="large"
                placeholder="name@company.com"
                autocomplete="email"
                :disabled="submitting"
              />
            </label>
            <label class="login-field">
              <span>工作区访问口令</span>
              <n-input
                v-model:value="accessCode"
                type="password"
                show-password-on="click"
                size="large"
                placeholder="输入访问口令"
                autocomplete="current-password"
                :disabled="submitting"
                @keyup.enter="submitLogin"
              />
            </label>

            <button type="submit" class="login-submit" :disabled="submitting">
              <span>{{ submitting ? '正在验证工作区…' : '进入工作区' }}</span>
              <ArrowRight :size="16" />
            </button>
          </form>

          <div class="login-hint">
            <strong>本地演示提示</strong>
            <span>默认访问口令为 <code>demo</code>。部署前请通过 <code>STUDIO_ACCESS_CODE</code> 修改。</span>
          </div>

          <div class="login-meta">
            <span>存储：{{ appConfig?.storageMode === 'postgres' ? 'PostgreSQL' : appConfig?.storageMode === 's3' ? '本地 + S3' : '本地持久化' }}</span>
            <span>·</span>
            <span>版本 0.1</span>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  padding: 22px clamp(20px, 4vw, 56px) 36px;
  background:
    radial-gradient(circle at 1px 1px, rgba(32, 31, 28, 0.07) 1px, transparent 0) 0 0 / 24px 24px,
    linear-gradient(135deg, #fbfaf7 0%, #f4f2ec 60%, #f7f1eb 100%);
}

.login-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  max-width: 1320px;
  margin: 0 auto;
}

.login-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.login-brand-mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--ink-950);
  color: #fff;
  font-weight: 800;
  box-shadow: var(--shadow-sm);
}

.login-brand strong,
.login-brand small {
  display: block;
}

.login-brand strong {
  font-size: 14px;
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.login-brand small {
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.login-status {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border: 1px solid var(--ink-100);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  color: var(--ink-600);
  font-size: 11px;
  font-weight: 650;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ink-400);
}

.status-dot.is-ready {
  background: var(--good-500);
  box-shadow: 0 0 0 3px rgba(45, 138, 93, 0.14);
}

.login-grid {
  width: 100%;
  max-width: 1320px;
  min-height: calc(100vh - 100px);
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(380px, 0.85fr);
  align-items: center;
  gap: clamp(40px, 7vw, 104px);
}

.login-story {
  max-width: 710px;
  padding: 24px 0 48px;
}

.login-story h1 {
  max-width: 13ch;
  margin-top: 16px;
  font-size: clamp(40px, 5.4vw, 72px);
  font-weight: 760;
  line-height: 1.02;
  letter-spacing: -0.045em;
  text-wrap: balance;
}

.login-lead {
  max-width: 60ch;
  margin-top: 22px;
  color: var(--ink-600);
  font-size: clamp(15px, 1.3vw, 17px);
  line-height: 1.72;
}

.flow-proof {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 640px;
  margin-top: 34px;
  padding: 14px;
  border: 1px solid var(--ink-100);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.7);
  box-shadow: var(--shadow-sm);
}

.flow-step {
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 4px;
}

.flow-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 9px;
  background: var(--ink-50);
  color: var(--ink-700);
}

.flow-step:last-of-type .flow-icon {
  background: var(--accent-50);
  color: var(--accent-600);
}

.flow-step strong,
.flow-step small {
  display: block;
}

.flow-step strong {
  font-size: 12px;
  font-weight: 700;
}

.flow-step small {
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 10px;
  white-space: nowrap;
}

.flow-arrow {
  flex: none;
  color: var(--ink-300);
}

.assurance-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
  margin-top: 24px;
}

.assurance-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ink-600);
  font-size: 12px;
  font-weight: 550;
}

.assurance-item svg {
  color: var(--good-500);
}

.login-card-wrap {
  display: flex;
  justify-content: flex-end;
}

.login-card {
  width: min(100%, 430px);
  padding: 30px;
  border: 1px solid var(--ink-100);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--shadow-lg);
  backdrop-filter: blur(16px);
}

.login-card-kicker {
  display: block;
  color: var(--accent-600);
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

.login-card h2 {
  margin-top: 8px;
  font-size: 25px;
  line-height: 1.2;
  letter-spacing: -0.025em;
}

.login-card-head p {
  margin-top: 8px;
  color: var(--ink-500);
  font-size: 13px;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 24px;
}

.login-field > span {
  display: block;
  margin-bottom: 7px;
  color: var(--ink-700);
  font-size: 12px;
  font-weight: 650;
}

.login-submit {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 44px;
  margin-top: 4px;
  padding: 0 14px 0 16px;
  border: 0;
  border-radius: 9px;
  background: var(--ink-950);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 8px 18px rgba(23, 22, 20, 0.18);
  transition: background-color 150ms ease, transform 150ms ease;
}

.login-submit:hover:not(:disabled) {
  background: var(--ink-800);
  transform: translateY(-1px);
}

.login-submit:disabled {
  cursor: not-allowed;
  opacity: 0.58;
}

.login-hint {
  margin-top: 18px;
  padding: 11px 12px;
  border: 1px solid #eedcc1;
  border-radius: 9px;
  background: #fff8ec;
  color: var(--warn-700);
  font-size: 11px;
  line-height: 1.55;
}

.login-hint strong {
  display: block;
  font-size: 11px;
}

.login-hint span {
  display: block;
  margin-top: 2px;
}

.login-hint code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(131, 83, 13, 0.1);
  font-family: var(--font-mono);
  font-size: 10px;
}

.login-meta {
  display: flex;
  justify-content: center;
  gap: 7px;
  margin-top: 18px;
  color: var(--ink-400);
  font-size: 10px;
}

@media (max-width: 920px) {
  .login-grid {
    grid-template-columns: 1fr;
    gap: 24px;
    padding: 44px 0;
  }

  .login-story {
    padding-bottom: 0;
  }

  .login-story h1 {
    max-width: 16ch;
    font-size: clamp(36px, 10vw, 52px);
  }

  .login-card-wrap {
    justify-content: flex-start;
  }

  .login-card {
    width: 100%;
    max-width: 100%;
  }
}

@media (max-width: 560px) {
  .login-status {
    display: none;
  }

  .flow-proof {
    align-items: stretch;
    flex-direction: column;
  }

  .flow-arrow {
    display: none;
  }

  .login-card {
    padding: 22px;
  }
}
</style>
