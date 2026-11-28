import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'one-image-listing'
export const inject = ['tools']

const ROOT = dirname(fileURLToPath(import.meta.url))
const DATA_DIR = join(ROOT, 'data')
const REF_DIR = join(DATA_DIR, 'references')
const TPL_DIR = join(DATA_DIR, 'templates')
const PERSONA_FILE = join(ROOT, 'presets', 'ecommerce-listing-specialist.txt')
const CONFIG_FILE = join(ROOT, 'local-config.json')

function readText(path, label) {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    return `【资料缺失】${label}（${error.message}）。请检查插件安装是否完整。`
  }
}
const load = (file) => readText(join(DATA_DIR, file), `data/${file}`)
const loadRef = (name) => readText(join(REF_DIR, name), `data/references/${name}`)
const loadTpl = (name) => readText(join(TPL_DIR, name), `data/templates/${name}`)
const loadPersona = () => readText(PERSONA_FILE, 'presets/ecommerce-listing-specialist.txt')
const today = () => new Date().toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-')

const TEXT_OUTPUT = {
  schema: { type: 'string' },
  render: (_args, value) => [{ type: 'text', text: value }],
}

const TEMPLATE_ALIAS = {
  profile: '商品档案.md',
  title: '标题方案.md',
  images: '主图五图规划.md',
  detail: '详情页文案.md',
  pricing: '定价与SKU.md',
  checklist: '抖音上架执行清单.md',
}

const REFERENCE_INDEX = {
  '01': ['01-上架合规与图片版权.md', '上架合规与图片版权'],
  '02': ['02-抖音小店上架流程.md', '抖音小店上架流程'],
}

const INDEX_TEXT = `# 一图上架助手 · 总索引

从一张商品照片出发：识别商品 → 联网找资料与素材 → **先搜网上成品商品图** →（成品图不足、经用户同意后）AI 补图 → 生成上架资料包 → 半自动上架到抖音小店（价格/类目/库存/资质须人工确认后提交）。

## 标准工作流（6 步）
| 步 | 做什么 | 用哪个工具 |
|---|---|---|
| 1 | 把照片发给助手（贴图/本地路径），助手用视觉能力识别商品；把识别结果填入工具 | \`oil_profile\` |
| 2 | 联网查商品资料、平台规则、卖点素材 | \`oil_material\` |
| 3 | **优先搜网上对应商品的成品图**：先 asset 授权图库，不足再 discover 网络发现 | \`oil_image_search\` |
| 4 | 规划主图 5 槽位；成品图确实不足时，**先询问用户是否启用生图及张数**，同意后才补图 | \`oil_image_plan\` →（经同意）\`oil_set_image_api\` → \`oil_image_generate\` |
| 5 | 生成完整上架资料包（档案+标题+五图+详情+定价+清单） | \`oil_build_package\` |
| 6 | 半自动上架：产出逐步操作清单，助手用 windows-mcp 执行，关键项人工确认 | \`oil_listing_plan\` |

## 配图优先级（重要）
成品素材图 **优先于** AI 生成：先用 \`oil_image_search\` 找现成商品图 → 不足才询问用户是否启用生图、生成几张 → 同意后才调用生图工具。**绝不跳过搜图直接生图，绝不未经同意自动生图。**

## 工具一览
| 类别 | 工具 | 用途 |
|---|---|---|
| 知识 | \`oil_method\` | 商品上架方法论（选品三查/定价/标题/主图/详情/批量上货/合规） |
| 知识 | \`oil_role\` | 商品上架师人格设定 |
| 知识 | \`oil_template\` | 6 套可填写模板（profile/title/images/detail/pricing/checklist） |
| 知识 | \`oil_reference\` | 2 篇参考（01合规与版权 / 02抖音上架流程） |
| 流水线 | \`oil_profile\` | 商品识别后生成结构化档案 + 三组搜索关键词 |
| 流水线 | \`oil_material\` | 联网找资料/素材，返回带核实日期的来源 |
| 流水线 | \`oil_image_search\` | **配图首选**：搜网上成品商品图（asset/discover），返回候选 URL/尺寸/来源 |
| 流水线 | \`oil_image_plan\` | 主图 5 槽位清单，明确「成品图优先→不足再问是否生图及张数」 |
| 流水线 | \`oil_set_image_api\` | 配置 AI 生图接口（可留空，随时补） |
| 流水线 | \`oil_image_generate\` | 经用户同意后按提示词生成图片（未配置则提示） |
| 流水线 | \`oil_build_package\` | 汇总生成完整资料包并落盘 |
| 流水线 | \`oil_listing_plan\` | 半自动上架逐步操作清单（供助手用 windows-mcp 执行） |
| 维护 | \`oil_selfcheck\` | 插件结构自检 |

## 铁律
1. 图片版权：只用自己拍摄 / 平台授权素材 / 官方商品图 / AI 生成图，不许抓取他人商品图直接商用。
2. 合规一票否决：极限词、刷单、虚假库存/促销、类目资质缺失，存疑即停，联网核实后继续。
3. 数据不造假：平台费率/规则/资质以官方商家后台最新版为准，标注核实日期，不确定标注待核实。
4. 半自动红线：价格、类目、库存、资质、促销价必须人工确认后才提交，不得无人值守。
5. 不承诺收益：给出成功前提与失败可能。
`

const STANDING_DISCIPLINE = `# 一图上架助手 · 作业纪律

接到「拍照上架 / 一张图生成资料包 / 自动上架抖音小店」类任务时：

1. 先调用 \`oil_index\` 了解能力，按 6 步工作流推进，不要跳步。
2. 图片识别由助手的视觉能力完成：用户贴图后先识别品类/品牌/颜色/卖点，再填入 \`oil_profile\`。
3. 联网资料（规则/费率/资质/素材）必须调 \`oil_material\`，标注核实日期；不确定标注「待核实」。
4. 配图严格按顺序：**先**用 \`oil_image_search\` 搜网上对应商品的成品素材图（先 asset 授权图库、不足再 discover 网络发现）；成品图确实不够时，用 \`oil_image_plan\` 列出缺口并**先询问用户是否启用生图、要生成几张**，得到同意和张数后才配置接口（oil_set_image_api）并调用 \`oil_image_generate\`。绝不跳过搜图直接生图，绝不未经同意自动生图。
5. 生成资料包用 \`oil_build_package\`，落盘后把路径告诉用户。
6. 自动上架用 \`oil_listing_plan\` 产出逐步清单，由助手用 windows-mcp 工具执行；价格/类目/库存/资质/促销价逐项人工确认后才提交，绝不无人值守。
7. 合规一票否决：极限词、蹭品牌词、刷单、虚假库存/促销、特殊类目资质缺失，存疑即停。
8. 图片版权：只用自拍 / 授权素材 / 官方图 / AI 生成图，不抓他人商品图商用。
9. 不承诺收益；先给结论再展开，表格优先，建议写清「谁/何时/做什么/怎么验收」。
`

// ---- AI 生图接口（可配置；密钥优先读环境变量，其次读本地配置）--------------
function readImageApiConfig() {
  try {
    if (existsSync(CONFIG_FILE)) return JSON.parse(readFileSync(CONFIG_FILE, 'utf8'))
  } catch { /* 配置损坏时降级为空配置 */ }
  return {}
}
function resolveApiKey(cfg) {
  return process.env.ONE_IMAGE_API_KEY || cfg.apiKey || ''
}

export function apply(ctx) {
  const register = (def) => ctx.tools.register(defineTool(def))
  const fetchText = (r) => String(r?.body?.content ?? r?.content ?? r?.text ?? r?.markdown ?? '')

  let webSvc = null
  let subagentsSvc = null
  ctx.inject(['web'], (wctx) => { webSvc = wctx.web })
  ctx.inject(['subagents'], (sctx) => { subagentsSvc = sctx.subagents })

  register({
    name: 'oil_index',
    description: '一图上架助手总索引。列出 6 步工作流与全部工具。接到拍照上架、一张图生成资料包、自动上架抖音小店的任务时先调用本工具。',
    parameters: {},
    output: TEXT_OUTPUT,
    async execute() { return INDEX_TEXT },
  })

  register({
    name: 'oil_method',
    description: '加载商品上架方法论全文：选品三查、定价策略、标题公式、分平台标题差异、主图五槽位、详情页结构、批量上货、合规红线。上货与优化前调用。',
    parameters: {},
    output: TEXT_OUTPUT,
    async execute() { return load('listing-method.md') },
  })

  register({
    name: 'oil_role',
    description: '加载商品上架师人格设定（身份职责/核心方法论/标准输出格式/边界）。需要按上架师视角作业或扮演该角色时调用。',
    parameters: {},
    output: TEXT_OUTPUT,
    async execute() { return loadPersona() },
  })

  register({
    name: 'oil_template',
    description: '加载 6 套可填写模板之一：profile 商品档案 / title 标题方案 / images 主图五图规划 / detail 详情页文案 / pricing 定价与SKU / checklist 抖音上架执行清单。传 name 取单个，不传返回清单。',
    parameters: {
      name: { type: 'string', description: '模板关键词：profile / title / images / detail / pricing / checklist。不传返回全部。' },
    },
    output: TEXT_OUTPUT,
    async execute(args) {
      const key = String(args.name || '').trim().toLowerCase()
      if (!key) {
        return ['# 可用模板', '', ...Object.entries(TEMPLATE_ALIAS).map(([k, f]) => `- ${k} → ${f}`), '', '> 调用 oil_template(name:"<关键词>") 取单个。'].join('\n')
      }
      const file = TEMPLATE_ALIAS[key]
      if (!file) return `未知模板「${key}」。可选：${Object.keys(TEMPLATE_ALIAS).join(' / ')}。`
      return loadTpl(file)
    },
  })

  register({
    name: 'oil_reference',
    description: '加载 2 篇参考之一：01 上架合规与图片版权（极限词清单/图片版权四来源/虚假宣传红线/特殊类目资质）/ 02 抖音小店上架流程（发布流程/关键字段/驳回原因/半自动边界）。传编号或留空看清单。',
    parameters: {
      id: { type: 'string', description: '编号 01 或 02；留空返回清单。' },
    },
    output: TEXT_OUTPUT,
    async execute(args) {
      const id = String(args.id || '').trim()
      if (!id) return '# 可用参考\n\n' + Object.entries(REFERENCE_INDEX).map(([k, [, t]]) => `- ${k} → ${t}`).join('\n')
      const entry = REFERENCE_INDEX[id]
      if (!entry) return '未知编号。可用：01 / 02。'
      return loadRef(entry[0])
    },
  })

  register({
    name: 'oil_profile',
    description: '把视觉识别到的商品线索整理成结构化档案，并自动生成三组搜索关键词（资料搜索词/主图搜索词/竞品搜索词）供后续联网步骤使用。图片由助手视觉能力识别后把结果填入参数；本工具不读图。',
    parameters: {
      product: { type: 'string', description: '商品名称或品类（必填），如「316不锈钢保温杯」。' },
      brand: { type: 'string', description: '品牌，识别不到可留空或填「无」。' },
      color: { type: 'string', description: '颜色/外观特征。' },
      material: { type: 'string', description: '材质/规格。' },
      audience: { type: 'string', description: '适用人群/场景。' },
      features: { type: 'string', description: '卖点，多条用顿号或分号分隔。' },
      photo_note: { type: 'string', description: '照片中可见的其他线索（包装文字、标签、背景等）。' },
    },
    output: TEXT_OUTPUT,
    async execute(args) {
      const product = String(args.product || '').trim()
      if (!product) return 'product 不能为空。请先用视觉能力识别照片中的商品名称或品类。'
      const parts = [product, args.brand, args.color, args.material].filter((v) => v && String(v) !== '无').map((v) => String(v).trim())
      const features = String(args.features || '').split(/[、;；,，]/).map((s) => s.trim()).filter(Boolean)
      const kwMaterial = String(args.material || '').trim()
      const kwAudience = String(args.audience || '').trim()
      const searchMaterial = `${product} ${kwMaterial} 参数 卖点 评测`.trim()
      const searchImage = `${product} ${kwColor(args)} ${kwMaterial} 商品主图 白底`.trim()
      const searchCompetitor = `${product} ${kwAudience} 销量 爆款 竞品`.trim()
      const tpl = loadTpl(TEMPLATE_ALIAS.profile)
      return [
        '# 商品结构化档案（识别初稿）',
        '',
        '> 本档案由照片视觉识别线索整理，字段请人工复核后再用于上架。',
        '',
        '| 字段 | 内容 |',
        '|---|---|',
        `| 商品名/品类 | ${product} |`,
        `| 品牌 | ${args.brand || '未识别'} |`,
        `| 颜色/外观 | ${args.color || '未识别'} |`,
        `| 材质/规格 | ${args.material || '未识别'} |`,
        `| 适用人群/场景 | ${args.audience || '未识别'} |`,
        `| 卖点 | ${features.length ? features.join('、') : '未识别，待联网补充'} |`,
        `| 照片其他线索 | ${args.photo_note || '无'} |`,
        '',
        '## 三组搜索关键词（供 oil_material / oil_image_plan 使用）',
        `1. 资料搜索词：${searchMaterial}`,
        `2. 主图搜索词：${searchImage}`,
        `3. 竞品搜索词：${searchCompetitor}`,
        '',
        '## 可填写档案模板',
        tpl,
      ].join('\n')
    },
  })

  register({
    name: 'oil_material',
    description: '联网检索商品资料、平台规则、卖点素材，返回带来源链接与核实日期的结果。用于核实类目资质、费率规则、填充卖点。需要宿主已启用联网 provider。',
    parameters: {
      query: { type: 'string', description: '检索关键词（来自 oil_profile 的搜索词）。' },
      kind: { type: 'string', description: '检索类型：product 商品资料 / rule 平台规则资质 / material 素材卖点。默认 product。' },
      max_results: { type: 'number', description: '返回条数，默认 5，上限 10。' },
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const query = String(args.query || '').trim()
      if (!query) return 'query 不能为空。'
      if (!webSvc) return '宿主未提供联网 provider（web 服务不可用），请启用联网后重试。'
      const kind = String(args.kind || 'product')
      const suffix = { rule: ' 抖音小店 规则 资质 官方', material: ' 卖点 卖点文案 评测' }[kind] || ''
      try {
        const request = { query: query + suffix, maxResults: Math.min(10, Math.max(1, Number(args.max_results) || 5)) }
        const result = await webSvc.search(request, exec?.signal)
        const sources = Array.isArray(result?.sources) ? result.sources : []
        if (!sources.length) return `检索「${query}」未返回来源。请换关键词或稍后重试。`
        const lines = sources.map((s, i) => `${i + 1}. [${s.title || s.url || '来源'}](${s.url || '#'})${s.publishedAt ? ` · ${s.publishedAt}` : ''}${s.snippet ? `\n   ${String(s.snippet).replace(/\s+/g, ' ').slice(0, 200)}` : ''}`)
        return ['# 联网资料检索', '', `关键词：${query}`, `类型：${kind}`, `核实日期：${today()}`, '', ...lines, '', '> 来源为外部资料，仅作参考；平台规则/资质/费率以抖音商家后台最新版为准。'].join('\n')
      } catch (error) {
        return `检索失败：${error.message}。可稍后重试或换关键词。`
      }
    },
  })

  register({
    name: 'oil_image_search',
    description: '联网搜索对应商品的成品图片（授权图库 asset 或网络发现 discover），返回图片候选的 URL/标题/尺寸/来源，不下载。配图首选本工具：先找现成商品图，确实不足再考虑生图。匿名可用，无需 Key。',
    parameters: {
      query: { type: 'string', description: '要搜索的商品/场景描述，尽量具体，如「316不锈钢保温杯 产品图 白底」。' },
      type: { type: 'string', description: 'asset=授权图库素材（可商用，优先）；discover=开放网络图片发现（需核对版权）。默认 asset。' },
      max_results: { type: 'number', description: '返回条数，默认 6，上限 20。' },
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const query = String(args.query || '').trim()
      if (!query) return 'query 不能为空。请描述要找的商品或场景。'
      const type = String(args.type || 'asset').toLowerCase() === 'discover' ? 'discover' : 'asset'
      const maxResults = Math.max(1, Math.min(20, Number(args.max_results) || 6))
      try {
        const headers = { 'Content-Type': 'application/json' }
        const cfg = readImageApiConfig()
        const apiKey = resolveApiKey(cfg)
        if (apiKey) headers.Authorization = `Bearer ${apiKey}`
        const res = await fetch('https://api.anysearch.com/v1/search', {
          method: 'POST',
          headers,
          body: JSON.stringify({ query, tag: 'resource.image', params: { type }, max_results: maxResults }),
          signal: exec?.signal,
        })
        const text = await res.text()
        let json
        try { json = JSON.parse(text) } catch { return `图片搜索返回非 JSON（HTTP ${res.status}）：${text.slice(0, 300)}` }
        if (json.code !== 0 && json.code !== undefined) return `图片搜索失败：${String(json.message || text).slice(0, 300)}`
        const results = Array.isArray(json?.data?.results) ? json.data.results : []
        if (!results.length) return `# 图片搜索：${query}\n\n未找到成品图片。可换更具体的关键词，或换 type=discover 再试；确实找不到再询问用户是否启用生图。`
        const rows = results.map((r, i) => {
          const dim = String(r.content || r.snippet || '').match(/(\d+\s*[×xX]\s*\d+)/)?.[1] || '未知'
          return `| ${i + 1} | ${String(r.title || '').replace(/\|/g, '/')} | ${dim} | ${r.url || ''} |`
        })
        return [
          `# 图片搜索结果：${query}`,
          '',
          `来源类型：${type === 'asset' ? '授权图库素材（相对安全，仍请核对授权范围）' : '开放网络发现（务必核对版权，勿直接商用）'}；共 ${results.length} 张（本次最多 ${maxResults}）。`,
          '',
          '| # | 标题 | 尺寸 | 图片 URL |',
          '|---|---|---|---|',
          ...rows,
          '',
          '> 版权红线：搜到的图片仅作候选；商用前须确认授权（自家图/平台授权素材/官方图最稳），不要抓取他人商品图直接上架。可打开来源页人工核对授权说明。',
          '',
          '> 若候选仍不足 5 张，再用 oil_image_plan 生成需求清单，并**先询问用户是否启用生图、要生成几张**，得到同意后才调用 oil_set_image_api / oil_image_generate。',
        ].join('\n')
      } catch (error) {
        return `图片搜索失败：${error.message}。可稍后重试或换关键词。`
      }
    },
  })

  register({
    name: 'oil_image_plan',
    description: '生成主图 5 槽位的图片需求清单：每槽位的主题、文案、图片来源建议与搜索关键词。优先级：先用 oil_image_search 找网上成品图；不足时才询问用户是否启用生图及张数，绝不自动生图。',
    parameters: {
      product: { type: 'string', description: '商品名/品类。' },
      features: { type: 'string', description: '卖点，多条用顿号或分号分隔。' },
      image_count: { type: 'number', description: '当前已有可用图片数量，默认 0；少于 5 的槽位建议补图。' },
    },
    output: TEXT_OUTPUT,
    async execute(args) {
      const product = String(args.product || '商品').trim()
      const features = String(args.features || '').split(/[、;；,，]/).map((s) => s.trim()).filter(Boolean)
      const have = Math.max(0, Number(args.image_count) || 0)
      const slots = [
        ['1', '白底/场景主图', `3 秒讲清「是什么+为什么买你」`, `${product} 白底 产品图`],
        ['2', '单一卖点大字', features[0] || '核心卖点', `${product} ${features[0] || '卖点'} 特写`],
        ['3', '使用场景实拍', '真实使用场景', `${product} 使用场景 实拍`],
        ['4', '社会证明', '销量/资质/奖项', `${product} 资质证书 检测报告`],
        ['5', '活动+行动指令', '当前活动+行动引导', `${product} 促销 活动图`],
      ]
      const rows = slots.map(([n, theme, copy, kw], i) => {
        const source = i < have ? '已有图片' : '优先网上成品图（oil_image_search）'
        const ai = i < have ? '否' : '仅成品图不足且用户同意后'
        return `| ${n} | ${theme} | ${copy} | ${source} | ${kw} | ${ai} |`
      })
      const needFill = Math.max(0, 5 - have)
      return [
        '# 主图五槽位图片需求清单',
        '',
        `商品：${product}；已有可用图片：${have} 张；待补图片：${needFill} 张。`,
        '',
        '## 配图优先级（严格按顺序）',
        '1. **首选**：用 `oil_image_search` 搜网上对应商品的**成品素材图片**——先 `type=asset`（授权图库，可商用更稳），不足再 `type=discover`（网络发现，须核对版权）。按上表「搜索关键词」逐槽位搜，挑质量合格、授权清楚的候选。',
        `2. **成品图确实不足时**：先向用户说明还差几张、并**询问是否启用 AI 生图、需要生成几张**（默认不生成）。得到明确同意和张数后，才配置接口（oil_set_image_api）并调用 oil_image_generate 补缺。`,
        '3. 白底图/透明图按平台要求单独备好；主推款建议配 9-30 秒主图视频。',
        '',
        '| 槽位 | 主题 | 文案要点 | 图片来源（优先级） | 搜索关键词 | AI 补图 |',
        '|---|---|---|---|---|---|',
        ...rows,
        '',
        '> 图片版权：成品图只用自拍 / 平台授权素材 / 官方商品图；网络发现图须核对授权，不抓他人商品图直接商用。AI 生成图需符合平台对 AI 内容的标识要求。',
      ].join('\n')
    },
  })

  register({
    name: 'oil_set_image_api',
    description: '配置 AI 生图接口（可留空，随时补）。支持 OpenAI 兼容 /images/generations 协议。密钥可用环境变量 ONE_IMAGE_API_KEY 提供，或传入 apiKey 存到本地配置（明文，注意保管）。不传参数返回当前配置状态与用法。',
    parameters: {
      provider: { type: 'string', description: '接口标识，如 openai-compatible / dashscope / jimeng。' },
      endpoint: { type: 'string', description: '生图 API 完整地址（OpenAI 兼容 /images/generations）。' },
      model: { type: 'string', description: '模型名，如 dall-e-3 / wanx2.1-t2i-turbo。' },
      apiKey: { type: 'string', description: 'API Key。建议改用环境变量 ONE_IMAGE_API_KEY，避免明文落盘。' },
    },
    output: TEXT_OUTPUT,
    async execute(args) {
      if (!args.provider && !args.endpoint && !args.apiKey && !args.model) {
        const cfg = readImageApiConfig()
        const configured = !!(resolveApiKey(cfg) && cfg.endpoint)
        return [
          '# AI 生图接口配置',
          '',
          `当前状态：${configured ? '已配置' : '未配置（图片将全部依赖搜索/自拍/官方图）'}`,
          `接口：${cfg.endpoint || '未设置'}；模型：${cfg.model || '未设置'}；密钥：${resolveApiKey(cfg) ? '已提供' : '未提供'}`,
          '',
          '## 配置方法',
          '- 推荐：设置环境变量 ONE_IMAGE_API_KEY，再用 oil_set_image_api 填 provider/endpoint/model（不传 apiKey）。',
          '- 或用 apiKey 参数写入本地配置（明文，仅本机可见，注意保管）。',
          '- 接口需兼容 OpenAI /images/generations：POST {prompt, n, size}，返回 {data:[{b64_json|url}]}。',
        ].join('\n')
      }
      const cfg = readImageApiConfig()
      if (args.provider) cfg.provider = String(args.provider)
      if (args.endpoint) cfg.endpoint = String(args.endpoint)
      if (args.model) cfg.model = String(args.model)
      if (args.apiKey) cfg.apiKey = String(args.apiKey)
      try {
        writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8')
        return `生图接口配置已保存：接口=${cfg.endpoint || '未设置'}，模型=${cfg.model || '未设置'}，密钥=${resolveApiKey(cfg) ? '已提供' : '未提供'}。调用 oil_image_generate 即可生成。`
      } catch (error) {
        return `配置保存失败：${error.message}。可改用环境变量 ONE_IMAGE_API_KEY。`
      }
    },
  })

  register({
    name: 'oil_image_generate',
    description: '按提示词生成图片并写入资料包目录。需先配置生图接口（oil_set_image_api）。未配置时返回明确提示，不假装生成。返回生成图片的本地路径。',
    parameters: {
      prompt: { type: 'string', description: '生图提示词，建议含商品、卖点、场景、白底/主图风格。' },
      count: { type: 'number', description: '生成张数，默认 1。' },
      size: { type: 'string', description: '图片尺寸，默认 1024x1024；主图可用 800x800。' },
      out_dir: { type: 'string', description: '输出目录（绝对路径）；默认写到插件下 output/图片生成/。' },
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const prompt = String(args.prompt || '').trim()
      if (!prompt) return 'prompt 不能为空。'
      const cfg = readImageApiConfig()
      const apiKey = resolveApiKey(cfg)
      if (!cfg.endpoint || !apiKey) return '生图接口未配置。请先调用 oil_set_image_api 填 endpoint/model 与 apiKey（或设置环境变量 ONE_IMAGE_API_KEY）。未配置时不会生成任何图片。'
      const outDir = String(args.out_dir || join(ROOT, 'output', '图片生成'))
      const size = String(args.size || '1024x1024')
      const count = Math.max(1, Math.min(4, Number(args.count) || 1))
      try {
        mkdirSync(outDir, { recursive: true })
        const body = { model: cfg.model || 'dall-e-3', prompt, n: count, size }
        const res = await fetch(cfg.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(body),
          signal: exec?.signal,
        })
        const text = await res.text()
        let json
        try { json = JSON.parse(text) } catch { return `生图接口返回非 JSON（HTTP ${res.status}）：${text.slice(0, 300)}` }
        if (!res.ok) return `生图失败（HTTP ${res.status}）：${String(json?.error?.message || text).slice(0, 300)}`
        const data = Array.isArray(json?.data) ? json.data : []
        if (!data.length) return '生图接口未返回图片数据。'
        const saved = []
        for (let i = 0; i < data.length; i++) {
          const item = data[i]
          const file = join(outDir, `generated-${Date.now()}-${i + 1}.png`)
          if (item.b64_json) {
            writeFileSync(file, Buffer.from(item.b64_json, 'base64'))
          } else if (item.url) {
            const imgRes = await fetch(item.url, { signal: exec?.signal })
            writeFileSync(file, Buffer.from(await imgRes.arrayBuffer()))
          } else continue
          saved.push(file)
        }
        return saved.length
          ? `已生成 ${saved.length} 张图片：\n${saved.map((p) => `- ${p}`).join('\n')}\n\n请检查图片质量与平台 AI 内容标识要求后再用于上架。`
          : '接口返回的数据中没有可保存的图片（无 b64_json / url）。'
      } catch (error) {
        return `生图失败：${error.message}。请检查 endpoint 是否正确、密钥是否有效、网络是否可达。`
      }
    },
  })

  register({
    name: 'oil_build_package',
    description: '汇总商品档案、资料、标题、五图规划、详情、定价，生成完整上架资料包（Markdown 文档）并落盘。返回资料包路径与目录清单。',
    parameters: {
      product: { type: 'string', description: '商品名/品类（必填）。' },
      folder: { type: 'string', description: '资料包输出目录（绝对路径）；默认插件下 output/资料包/<商品名>/。' },
      title: { type: 'string', description: '拟定标题，多条用换行分隔；不填则用标题模板。' },
      features: { type: 'string', description: '卖点，多条用顿号或分号分隔。' },
      price: { type: 'string', description: '售价/价格锚信息。' },
      notes: { type: 'string', description: '其他要写入资料包的说明（资质、活动、竞品等）。' },
    },
    output: TEXT_OUTPUT,
    async execute(args) {
      const product = String(args.product || '').trim()
      if (!product) return 'product 不能为空。'
      const safeName = product.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40)
      const folder = String(args.folder || join(ROOT, 'output', '资料包', safeName))
      const features = String(args.features || '').split(/[、;；,，]/).map((s) => s.trim()).filter(Boolean)
      const title = String(args.title || `${product} 官方正品 家用通用 高颜值 礼盒装`).trim()
      try {
        mkdirSync(folder, { recursive: true })
        const files = {}
        files['01-商品档案.md'] = loadTpl(TEMPLATE_ALIAS.profile).replace(/【待填】/g, product)
        files['02-标题方案.md'] = loadTpl(TEMPLATE_ALIAS.title).replace(/【待填】/g, title)
        files['03-主图五图规划.md'] = loadTpl(TEMPLATE_ALIAS.images).replace(/【卖点】/g, features.join('、') || '核心卖点')
        files['04-详情页文案.md'] = loadTpl(TEMPLATE_ALIAS.detail)
        files['05-定价与SKU.md'] = loadTpl(TEMPLATE_ALIAS.pricing).replace(/【售价】/g, String(args.price || '待定'))
        files['06-抖音上架执行清单.md'] = loadTpl(TEMPLATE_ALIAS.checklist)
        for (const [name, content] of Object.entries(files)) writeFileSync(join(folder, name), content, 'utf8')
        const readme = [
          `# ${product} · 上架资料包`,
          '',
          `生成时间：${today()}`,
          '',
          '## 文件清单',
          ...Object.keys(files).map((f) => `- ${f}`),
          '',
          '## 卖点',
          features.length ? features.map((f) => `- ${f}`).join('\n') : '- 待补充（可先用 oil_material 联网查找）',
          '',
          '## 其他说明',
          String(args.notes || '无'),
          '',
          '## 合规提醒',
          '- 极限词、蹭品牌词、虚假库存/促销一律不得使用。',
          '- 图片版权：自拍 / 授权素材 / 官方图 / AI 生成，不抓他人商品图商用。',
          '- 价格/类目/库存/资质/促销价必须人工确认后才提交（见 06 清单）。',
        ].join('\n')
        writeFileSync(join(folder, 'README.md'), readme, 'utf8')
        const listing = readdirSync(folder).map((f) => `- ${f}（${statSync(join(folder, f)).size} B）`).join('\n')
        return `资料包已生成：${folder}\n\n${listing}\n\n下一步：调用 oil_listing_plan 获取半自动上架操作清单。`
      } catch (error) {
        return `资料包生成失败：${error.message}`
      }
    },
  })

  register({
    name: 'oil_listing_plan',
    description: '生成抖音小店半自动上架的逐步操作清单，供助手用 windows-mcp 工具逐项执行。明确标注系统可自动做的事与必须人工确认的关键项（价格/类目/库存/资质/促销价）。本工具只产出清单，不直接操作桌面。',
    parameters: {
      product: { type: 'string', description: '商品名/品类。' },
      package_dir: { type: 'string', description: '资料包目录（来自 oil_build_package）；用于定位要上传的图片与文案。' },
      platform_url: { type: 'string', description: '抖音商家后台商品发布页地址；不填则用占位提示。' },
    },
    output: TEXT_OUTPUT,
    async execute(args) {
      const product = String(args.product || '商品').trim()
      const url = String(args.platform_url || 'https://fxg.jinritemai.com/（抖音商家后台，以实际入口为准）')
      const pkg = String(args.package_dir || '（资料包目录，来自 oil_build_package）')
      const steps = [
        ['1', '打开抖音商家后台并进入发布商品页', '用浏览器/桌面工具导航到后台；需登录态', '确认已登录正确店铺账号'],
        ['2', '选择商品类目', '依据资料包判断推荐类目并填入', '人工确认类目准确（错放会扣分降权）'],
        ['3', '填写商品标题', '从 02-标题方案.md 取候选标题填入', '人工确认无极限词、无蹭品牌词'],
        ['4', '上传主图 5 张', '从资料包/图片目录按 03 规划顺序上传', '人工确认图片清晰、版权合规、顺序正确'],
        ['5', '填写详情页', '从 04-详情页文案.md 填入', '人工确认无虚假宣传'],
        ['6', '设置 SKU 与价格', '从 05-定价与SKU.md 填入', '人工核对价格/划线价/促销价真实'],
        ['7', '设置库存', '按资料包建议填入', '人工确认库存真实（虚假库存违规）'],
        ['8', '设置运费模板与售后', '选择已有模板', '人工确认运费与售后设置'],
        ['9', '提交审核', '点击提交并等待结果', '人工最终确认后才点击提交'],
      ]
      return [
        '# 抖音小店半自动上架操作清单',
        '',
        `商品：${product}`,
        `资料包：${pkg}`,
        `后台入口：${url}`,
        '',
        '> 助手用 windows-mcp 的 Snapshot/Screenshot 定位控件、Click/Type 填表；**不得自动点击最终提交**，关键项必须人工确认。',
        '',
        '| 步骤 | 操作 | 系统可做 | 人工确认 |',
        '|---|---|---|---|',
        ...steps.map((s) => `| ${s[0]} | ${s[1]} | ${s[2]} | ${s[3]} |`),
        '',
        '## 执行纪律',
        '1. 每填完一步用 Snapshot 复核字段值，避免填错位置。',
        '2. 价格、类目、库存、资质、促销价逐项停下来请用户确认。',
        '3. 类目选择错误、极限词、资质缺失会驳回，提交前对照 01/02 参考自查。',
        '4. 平台入口与规则以抖音商家后台最新版为准，需联网核实（oil_material kind=rule）。',
        '5. 若登录态失效或出现验证码，停止并交由用户处理，不尝试绕过。',
      ].join('\n')
    },
  })

  register({
    name: 'oil_delegate',
    description: '启动一个子智能体，按商品上架师人格执行任务（如复核资料包、撰写卖点文案、审查合规）。需宿主已启用 subagent 能力。不等待结果，不要轮询。',
    parameters: {
      task: { type: 'string', description: '派给上架师的具体任务，写清产出要求与验收标准。' },
      name: { type: 'string', description: '可选子智能体名字（1-32 小写字母数字连字符，字母开头，不能是 lead）。' },
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const task = String(args.task || '').trim()
      if (!task) return 'task 不能为空。'
      const parent = exec?.agent
      if (!parent) return '当前没有可派活的父智能体（exec.agent 为空），调度不可用。'
      if (!subagentsSvc) return '宿主未提供子智能体能力（subagents 服务不可用）。'
      const persona = loadPersona()
      if (persona.startsWith('【资料缺失】')) return persona
      const prompt = `你现在扮演「商品上架师」。以下是你的人格设定，请严格遵循：\n\n${persona}\n\n---\n\n本次任务：\n${task}\n\n按人格设定中的输出格式产出，结论先行、表格优先、可执行、不承诺结果、合规存疑即标注待核实。`
      try {
        const spec = {
          provider: 'spawn',
          label: '一图上架助手/商品上架师',
          prompt: [{ type: 'text', text: prompt }],
          parent,
          signal: exec.signal,
          delivery: 'parent',
        }
        if (args.name) spec.name = String(args.name)
        const started = await subagentsSvc.startActivation(spec)
        return `已启动子智能体 **${started.name}**。它在后台执行，完成后会自动通知你；期间不要轮询。`
      } catch (error) {
        return `调度失败：${error.message}。可用 oil_role 读取人格后自行扮演。`
      }
    },
  })

  register({
    name: 'oil_selfcheck',
    description: '插件结构自检：核对必备文件、6 套模板、2 篇参考、人格文件是否齐全。安装后或改动后调用。',
    parameters: {},
    output: TEXT_OUTPUT,
    async execute() {
      const must = ['index.js', 'package.json', 'cordis.patch.yml', 'data/listing-method.md', 'presets/ecommerce-listing-specialist.txt']
      const rows = must.map((f) => {
        const p = join(ROOT, f)
        const ok = existsSync(p)
        return `| ${f} | ${ok ? '✓' : '✗ 缺失'} | ${ok ? statSync(p).size + ' B' : '-'} |`
      })
      const refs = existsSync(REF_DIR) ? readdirSync(REF_DIR).filter((f) => f.endsWith('.md')) : []
      const tpls = existsSync(TPL_DIR) ? readdirSync(TPL_DIR).filter((f) => f.endsWith('.md')) : []
      const missing = must.filter((f) => !existsSync(join(ROOT, f)))
      const ok = missing.length === 0 && refs.length === 2 && tpls.length === 6
      const cfg = readImageApiConfig()
      return [
        '# 插件结构自检',
        '',
        `**结论：${ok ? '齐全' : '有缺项，见下'}**`,
        '',
        '| 文件 | 状态 | 体积 |',
        '|---|---|---|',
        ...rows,
        '',
        `参考文档：${refs.length}/2 篇；模板：${tpls.length}/6 套。`,
        `AI 生图接口：${resolveApiKey(cfg) && cfg.endpoint ? '已配置' : '未配置（图片依赖搜索/自拍/官方图）'}。`,
        missing.length ? `缺失必备文件：${missing.join('、')}` : '必备文件齐全。',
      ].join('\n')
    },
  })

  // ---- 单角色 preset：人格正文注入为 dsh-persona prefix --------------------
  ctx.inject(['agentPresets'], (apctx) => {
    if (!apctx.agentPresets || typeof apctx.agentPresets.register !== 'function') return
    void (async () => {
      try {
        const prefix = loadPersona()
        if (prefix.startsWith('【资料缺失】')) return
        await apctx.agentPresets.register({
          id: 'ecommerce-listing-specialist',
          name: '商品上架师',
          description: '从一张商品照片出发：识别商品、联网找资料与图片、生成上架资料包、半自动上架抖音小店（关键项人工确认）。',
          order: 140,
          plugins: [{ id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix } }],
        })
      } catch {
        // 重复注册或宿主未启用该包时静默跳过
      }
    })()
  })

  // ---- 常驻纪律 ------------------------------------------------------------
  ctx.inject(['systemPrompt'], (sctx) => {
    let dispose
    sctx.effect(() => {
      dispose = sctx.systemPrompt.section({
        name: 'one-image-listing:core',
        order: 644,
        text: STANDING_DISCIPLINE,
      })
      return () => dispose?.()
    }, 'one-image-listing: standing discipline prompt')
  })
}

// 供 oil_profile 组装主图搜索词时提取颜色
function kwColor(args) {
  return String(args.color || '').trim()
}
