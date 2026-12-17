/**
 * 短剧知识库 DSH Host 插件
 * 职责：给所有 Agent 提供同一套入口（读取/检索/追加经验），并把知识库种子复制到本机可写目录。
 * 不访问网络、不执行模型、不读取密钥。
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))
const SEED_DIR = path.join(MODULE_DIR, 'kb')
const defaultRoot = path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'knowledge', 'short-drama-kb')
const OUTPUT = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args, value) => [{ type: 'text', text: String(value?.text ?? '') }],
}
const str = (description) => ({ type: 'string', description })
const REQUIRED_LEARN = ['title', 'kind', 'scope', 'evidence', 'trigger', 'cause', 'action', 'validation']
const REQUIRED_NOTE = ['title', 'scope', 'observation', 'question', 'nextCheck']

const clean = (value, max = 6000) => String(value ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max)
const nowIso = () => new Date().toISOString()
const localDay = () => {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let initializing
async function workspace(root) {
  if (!initializing) {
    initializing = (async () => {
      await fs.mkdir(path.dirname(root), { recursive: true })
      await fs.cp(SEED_DIR, root, { recursive: true, force: false, errorOnExist: false })
    })().catch((error) => { initializing = undefined; throw error })
  }
  await initializing
  const info = await fs.stat(path.join(root, 'README_总入口.md')).catch(() => null)
  if (!info?.isFile()) throw new Error(`知识库工作副本不完整：${root}`)
  return root
}
async function readText(file) { return (await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, '') }
async function headings(root, relative, prefix) {
  const text = await fs.readFile(path.join(root, relative), 'utf8').catch(() => '')
  return [...text.matchAll(new RegExp(`^## (${prefix}-\\d{8}-\\d{3})\\s*｜\\s*(.+)$`, 'gm'))].map((m) => ({ id: m[1], title: m[2].trim() }))
}
async function walk(dir, base = dir, out = []) {
  for (const item of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name)
    if (item.isDirectory()) await walk(full, base, out)
    else if (item.isFile() && /\.(md|txt)$/i.test(item.name)) out.push(path.relative(base, full).replaceAll('\\', '/'))
  }
  return out
}
async function withLock(root, fn) {
  const file = path.join(root, '_持续学习', '.plugin-write.lock')
  let handle
  for (let attempt = 0; attempt < 60 && !handle; attempt++) {
    try { handle = await fs.open(file, 'wx') } catch (error) {
      if (error?.code !== 'EEXIST') throw error
      await sleep(100)
    }
  }
  if (!handle) throw new Error('知识库写入锁被占用，请稍后重试；不要手工删除正在使用的锁。')
  try { return await fn() } finally {
    await handle.close().catch(() => {})
    await fs.unlink(file).catch(() => {})
  }
}
async function append(root, relative, prefix, title, lines) {
  const file = path.join(root, relative)
  return withLock(root, async () => {
    const old = await readText(file)
    if (old.split(/\r?\n/).some((line) => line.startsWith('## ') && line.endsWith(`｜ ${title}`))) throw new Error(`同标题条目已存在：${title}`)
    const day = localDay()
    const max = Math.max(0, ...(await headings(root, relative, prefix)).filter((x) => x.id.startsWith(`${prefix}-${day}-`)).map((x) => Number(x.id.slice(-3))))
    if (max >= 999) throw new Error('当天编号已满，请下一工作日再记录。')
    const id = `${prefix}-${day}-${String(max + 1).padStart(3, '0')}`
    const block = `\n## ${id} ｜ ${title}\n\n${lines.join('\n')}\n`
    await fs.appendFile(file, block, 'utf8')
    const metaFile = path.join(root, '知识库元数据.json')
    const meta = JSON.parse(await readText(metaFile))
    meta.revision = (Number(meta.revision) || 0) + 1
    meta.updated_at = nowIso()
    meta.counts = { 已验证经验: (await headings(root, '_持续学习/已验证经验.md', 'L')).length, 待验证观察: (await headings(root, '_持续学习/待验证观察.md', 'O')).length }
    await fs.writeFile(metaFile, JSON.stringify(meta, null, 2) + '\n', 'utf8')
    return id
  })
}

const tool = {
  name: 'short_drama_kb',
  description: '读写《短剧知识库（自动更新，不断学习）》。做短剧/漫剧的策划、分镜、提示词、声音、质检或 ComfyUI/Toonflow 工作流前，必须先 op=start 并 search/read 相关正文；任务中产生经实测、产物对比或用户确认的可复用经验，必须 op=learn 写入活页流水，再用文件工具把普适规则合并到对应正文（start 会返回本机路径）。猜测或单次未复测的观察用 op=note，不得写成已验证。不要写入密钥、账号、私人信息或项目流水账。',
  parameters: {
    type: 'object',
    properties: {
      op: { type: 'string', enum: ['start', 'search', 'read', 'learn', 'note'], description: 'start=开工总览；search=全文检索；read=读指定文档；learn=追加已验证经验；note=追加待验证观察。' },
      query: str('search 的检索词。支持空格分隔多个关键词，全部命中才返回；不区分大小写。'),
      path: str('read 的文档相对路径，例如 07_生成通道与本地家底.md 或 模板/风格基线模板.md。不得使用绝对路径或 ..。'),
      offset: { type: 'integer', description: 'read 的起始行号，1-based，默认 1。' },
      limit: { type: 'integer', description: 'read 最多返回多少行，默认 100，最大 240。' },
      title: str('learn/note：一句话标题，说清结论或观察，不重复已有条目。'),
      kind: str('learn：实测 / 踩坑 / 方法 / 用户纠正 / 否定结果 / 工具变更。'),
      scope: str('learn/note：适用范围与禁区；不要把单次条件外推到所有模型或项目。'),
      evidence: str('learn：可核验的证据，写清环境/版本、输入条件、实际产物结果或用户原话要点。'),
      trigger: str('learn：触发场景。'),
      cause: str('learn：根因或机制；不知道就写未确认。'),
      action: str('learn 专用：以后具体怎么做（可执行的方法/规避动作），不是操作类型。'),
      validation: str('learn：复测结果或证据强度。'),
      documentRef: str('learn：已合并或应合并到的正文/模板相对路径与章节。'),
      observation: str('note：实际看到了什么，是否只出现一次。'),
      question: str('note：尚待验证的问题。'),
      nextCheck: str('note：下一步怎么复测与判据。'),
      contributor: str('learn/note：记录者，例如 DSH Agent 名称。'),
    },
    required: ['op'],
  },
  output: OUTPUT,
  isConcurrencySafe: (args) => !['learn', 'note'].includes(args?.op),
  async execute(args) {
    try { return await run(args) }
    catch (error) { return { text: `短剧知识库操作失败：${error instanceof Error ? error.message : String(error)}` } }
  },
}

const rootConfig = { value: defaultRoot }
async function run(args) {
  const root = await workspace(rootConfig.value)
  const op = args?.op
  if (op === 'start') {
    const docs = (await fs.readdir(root)).filter((n) => /^\d\d_.*\.md$|^README_总入口\.md$|^AGENTS\.md$/.test(n)).sort()
    const verified = await headings(root, '_持续学习/已验证经验.md', 'L')
    const pending = await headings(root, '_持续学习/待验证观察.md', 'O')
    const recent = verified.slice(-3).reverse().map((x) => `${x.id} ${x.title}`).join('\n')
    return { text: `短剧知识库工作副本：${root}\n主产线：ComfyUI + Toonflow；本地优先、云端默认关闭。\n规则：先读 00_必读_自进化学习协议.md 与 _持续学习/已验证经验.md 最新条目；新经验已验证→learn，未复测→note。\n正文：${docs.join('、')}\n已验证经验 ${verified.length} 条；最近：${recent || '无'}\n待验证观察 ${pending.length} 条（不得当成规则）。\n下一步：用 op=search 或 op=read 读与当前任务相关的正文。` }
  }
  if (op === 'search') {
    const q = clean(args.query, 200).toLowerCase()
    if (!q) return { text: 'search 需要非空 query。' }
    const terms = q.split(/\s+/).filter(Boolean).slice(0, 6)
    const hits = []
    for (const rel of await walk(root)) {
      if (rel.startsWith('_归档/')) continue
      const lines = (await readText(path.join(root, rel))).split(/\r?\n/)
      let score = 0
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].toLowerCase()
        if (!terms.every((term) => line.includes(term))) continue
        score += (line.includes(q) ? 3 : 1)
        if (hits.length < 120) {
          const at = line.indexOf(terms[0])
          const snippet = lines[i].slice(Math.max(0, at - 35), Math.max(0, at - 35) + 210).trim()
          hits.push({ rel, line: i + 1, score, snippet })
        }
      }
    }
    hits.sort((a, b) => b.score - a.score || a.rel.localeCompare(b.rel) || a.line - b.line)
    const top = hits.slice(0, 8)
    if (!top.length) return { text: `未检索到：${q}。可换同义词、拆成更短的关键词，或 op=start 查看文档名。` }
    return { text: `检索「${q}」命中 ${hits.length}${hits.length >= 120 ? '+' : ''} 行，显示前 ${top.length} 条（按相关度）：\n` + top.map((h) => `${h.rel}:${h.line} ｜ ${h.snippet}`).join('\n') }
  }
  if (op === 'read') {
    const rel = String(args.path ?? '').replaceAll('\\', '/').trim()
    if (!rel || path.isAbsolute(rel) || rel.split('/').includes('..')) return { text: 'read 需要知识库内的相对路径，不能使用绝对路径或 ..。' }
    const target = path.resolve(root, rel)
    if (!target.startsWith(root + path.sep)) return { text: '路径越出知识库范围，已拒绝。' }
    let lines
    try { lines = (await readText(target)).split(/\r?\n/) } catch { return { text: `读不到文档：${rel}。先用 op=start 或 op=search 找路径。` } }
    const start = Math.max(1, Math.trunc(Number(args.offset) || 1))
    const count = Math.min(240, Math.max(1, Math.trunc(Number(args.limit) || 100)))
    const end = Math.min(lines.length, start + count - 1)
    if (start > lines.length) return { text: `${rel} 共 ${lines.length} 行；offset=${start} 超出文件。` }
    const body = lines.slice(start - 1, end).map((line, i) => `${start + i}: ${line}`).join('\n')
    return { text: `${rel}（${start}–${end} / 共 ${lines.length} 行${end < lines.length ? '，后文未显示' : ''}）\n${body}` }
  }
  if (op === 'learn') {
    const f = Object.fromEntries(REQUIRED_LEARN.map((key) => [key, clean(args[key])]))
    const missing = REQUIRED_LEARN.filter((key) => !f[key])
    if (missing.length) return { text: `learn 缺少必填字段：${missing.join('、')}。未验证的观察请改用 note。` }
    const title = clean(args.title, 160)
    const kind = clean(args.kind, 32)
    const contributor = clean(args.contributor, 80) || '未署名智能体'
    const docref = clean(args.documentRef, 400) || '未合并：只进入经验Feed'
    const stamp = nowIso()
    const id = await append(root, '_持续学习/已验证经验.md', 'L', title, [
      '- **状态**：已验证', `- **类型**：${kind}`, `- **适用范围**：${f.scope}`, `- **记录时间**：${stamp}`, `- **证据**：${f.evidence}`,
      `- **触发场景**：${f.trigger}`, `- **根因或解释**：${f.cause}`, `- **以后这样做**：${f.action}`, `- **复测或可信度**：${f.validation}`,
      `- **已同步文档**：${docref}`, `- **记录者**：${contributor}`, '',
    ])
    return { text: `已追加 ${id}：${title}\n可信度/复测：${f.validation}\n下一步：把普适规则合并到正文（${docref}）；此时不要当作已经合并。工作副本：${root}` }
  }
  if (op === 'note') {
    const f = Object.fromEntries(REQUIRED_NOTE.map((key) => [key, clean(args[key])]))
    const missing = REQUIRED_NOTE.filter((key) => !f[key])
    if (missing.length) return { text: `note 缺少必填字段：${missing.join('、')}。` }
    const title = clean(args.title, 160)
    const stamp = nowIso()
    const id = await append(root, '_持续学习/待验证观察.md', 'O', title, [
      '- **状态**：待验证观察（非定论）', `- **适用范围**：${f.scope}`, `- **记录时间**：${stamp}`, `- **初步观察**：${f.observation}`,
      `- **待验证问题**：${f.question}`, `- **下一步验证**：${f.nextCheck}`, `- **记录者**：${clean(args.contributor, 80) || '未署名智能体'}`, '',
    ])
    return { text: `已追加候选观察 ${id}：${title}\n注意：候选未验证，不得当作既定规则使用。` }
  }
  return { text: '未知 op。可用：start、search、read、learn、note。' }
}

export const name = 'short-drama-kb'
export const inject = ['tools', 'systemPrompt']
export function apply(ctx, config = {}) {
  const configured = clean(config?.knowledgeDir, 1000)
  rootConfig.value = configured ? path.resolve(configured) : defaultRoot
  ctx.effect(() => ctx.tools.register(tool), 'tool-short-drama-kb')
  if (ctx.systemPrompt?.section) {
    let order = 600
    try {
      const base = ctx.systemPrompt.getSectionOrder?.('TOOL_WEB_FETCH')
      if (Number.isFinite(base)) order = base + 1
    } catch {}
    ctx.systemPrompt.section({
      name: 'kb:short-drama',
      order,
      text: '当任务涉及短剧、漫剧、剧本、分镜、镜头、提示词、配音、质检、或本机 ComfyUI/Toonflow 制作，先调用 short_drama_kb（op=start）读取《短剧知识库（自动更新，不断学习）》，按需 search/read 正文再开工。任务后若有经实测、产物对比或用户确认的可复用经验，必须用 short_drama_kb op=learn 追加，并用文件工具把普适规则合并到相应正文；单次未复测的观察只能 op=note。不要写入密钥、私人信息或流水账。',
      retirement: '短剧知识库工具已不在本会话中；不要声称已读取或已写入。',
    })
  }
}

export const __test = { workspace, run, rootConfig, tool }
