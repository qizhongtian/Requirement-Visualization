import { expect, test } from '@playwright/test'

const SAMPLE_HTML = `<!doctype html>
<html lang="zh-CN">
<head><title>E2E 售后工单管理系统</title></head>
<body>
  <h1>售后工单管理系统</h1>
  <h2>工单管理</h2>
  <p>工单列表必须按创建时间倒序展示，每页最多显示 20 条。</p>
  <table>
    <caption>工单列表</caption>
    <thead><tr><th>工单编号</th><th>客户名称</th><th>状态</th></tr></thead>
    <tbody><tr><td>WO-001</td><td>澄明科技</td><td>待处理</td></tr></tbody>
  </table>
  <form aria-label="新建工单">
    <label>客户名称</label><input name="customer" />
    <label>问题描述</label><textarea name="description"></textarea>
    <button type="button">提交</button>
  </form>
  <button type="button">查询</button>
  <button type="button">导出工单</button>
  <p>如果接口超时，页面应提示“数据加载失败，请稍后重试”。</p>
</body>
</html>`

test('login, import HTML, extract requirements, generate prototype, annotate and save', async ({ page }) => {
  const email = `e2e-${Date.now()}@studio.local`

  await page.goto('/login')
  await expect(page.getByRole('heading', { name: /让开发人员少读冗长文字/ })).toBeVisible()
  await page.getByPlaceholder('name@company.com').fill(email)
  await page.getByPlaceholder('输入访问口令').fill('demo')
  await page.getByRole('button', { name: /进入工作区/ }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: /把需求变成可以点击评审的原型/ })).toBeVisible()

  await page.getByRole('button', { name: '新建项目', exact: true }).click()
  await expect(page.getByRole('heading', { name: '创建原型项目' })).toBeVisible()
  await page.getByPlaceholder('例如：售后工单管理后台').fill('E2E 售后工单项目')
  await page.getByPlaceholder('说明需求来源、目标用户或本次原型评审范围').fill('端到端测试项目')
  await page.getByRole('button', { name: /创建并进入项目/ }).click()
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]+/)

  await page.getByRole('button', { name: '粘贴源码' }).click()
  await page.getByPlaceholder(/粘贴完整 HTML 源码/).fill(SAMPLE_HTML)
  await page.getByRole('button', { name: /保存原始文件并导入/ }).click()
  await expect(page.locator('iframe[title="原始 HTML 安全预览"]')).toBeVisible()
  await expect(page.getByText('E2E 售后工单管理系统', { exact: false }).first()).toBeVisible()

  await page.getByRole('button', { name: /AI 提炼需求/ }).click()
  await expect(page.getByText('已解析').first()).toBeVisible({ timeout: 20_000 })

  await page.locator('.project-pipeline').getByRole('button', { name: /结构化需求/ }).click()
  await expect(page.getByRole('heading', { name: 'E2E 售后工单管理系统' })).toBeVisible()
  await expect(page.getByText('工单列表必须按创建时间倒序展示').first()).toBeVisible()

  await page.locator('.project-pipeline').getByRole('button', { name: /交互原型/ }).click()
  await page.getByRole('button', { name: /生成页面原型/ }).click()
  await expect(page).toHaveURL(/\/editor/)
  await expect(page.getByText('编辑', { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: '添加标注' }).click()
  const surface = page.locator('.prototype-page-surface').first()
  await expect(surface).toBeVisible()
  const box = await surface.boundingBox()
  if (!box) throw new Error('Prototype surface is not visible')
  await page.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.46)
  await expect(page.locator('.annotation-pin')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: /标注 #1/ })).toBeVisible()

  await page.locator('.editor-inspector input').first().fill('订单主列表说明')
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.locator('.save-state')).toContainText('已保存', { timeout: 15_000 })
})
