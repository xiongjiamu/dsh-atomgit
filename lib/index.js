// dsh-atomgit 插件:注册内置 AtomGit 技能 + 启动时检查 ag 可用性。
//
// 函数插件必须用具名导出(name / inject / apply),不要 default export,
// 否则 Cordis Loader 会丢弃 inject(见 deepseek-harness packages/AGENTS.md)。

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-atomgit'
export const inject = ['skills']

/** 包内 vendored 的六个技能目录,与 atomgit-skills 上游按 tag 同步(scripts/sync-skills.sh)。 */
const skillNames = [
  'atomgit-plan-issues',
  'atomgit-implement-issue',
  'atomgit-review-pr',
  'atomgit-merge-pr',
  'atomgit-publish-cli-release',
  'atomgit-mirror-to-github',
]

const skillsDir = fileURLToPath(new URL('../skills/', import.meta.url))

/** 极简 frontmatter 解析,只取 name 和 description(上游均为单行标量)。 */
function loadSkill(skillName) {
  const markdown = readFileSync(`${skillsDir}/${skillName}/SKILL.md`, 'utf8')
  const raw = /^---\n([\s\S]*?)\n---/.exec(markdown)?.[1] ?? ''
  const meta = {}
  for (const line of raw.split('\n')) {
    const colon = line.indexOf(':')
    if (colon <= 0) continue
    const key = line.slice(0, colon).trim()
    if (key === 'name' || key === 'description') meta[key] = line.slice(colon + 1).trim()
  }
  return {
    name: meta.name ?? skillName,
    description: meta.description ?? skillName,
    content: markdown,
    // 来源桶 + 资源指引;invocation/provider 省略时由注册器补默认(全可调用 / runtime)。
    source: 'runtime',
    // 让模型按需读取 references/ag-commands.md 等资源,而不是一次性全部加载。
    resourceBase: { kind: 'directory', path: `${skillsDir}${skillName}` },
  }
}

export function apply(ctx) {
  // 注册为 runtime 技能(rank 250);HMR 卸载时注销。
  ctx.effect(() => {
    const disposers = skillNames.map((skillName) => ctx.skills.register(loadSkill(skillName)))
    ctx.logger.info(`[dsh-atomgit] registered ${disposers.length} AtomGit skills`)
    return () => disposers.forEach((dispose) => dispose())
  })

  // 前置依赖检查,只告警不阻塞:技能执行依赖 ag,但模型可能只用 MCP 工具。
  const probe = spawnSync('ag', ['--version'], { stdio: 'ignore' })
  if (probe.error || probe.status !== 0) {
    ctx.logger.warn(
      '[dsh-atomgit] ag (AtomGit CLI) not found on PATH. Install with `npm install -g @hust-open-atom-club/atomgit-cli`, then run `ag auth login`.',
    )
  }

  // 托管 MCP 端点以 Authorization: Bearer <PAT> 鉴权;缺失时工具注册成功但每次调用会 401。
  if (!process.env.GITCODE_TOKEN) {
    ctx.logger.warn(
      '[dsh-atomgit] GITCODE_TOKEN not set: mcp__gitcode__* tools will fail with 401. Create a PAT at GitCode (Settings → Access tokens) and add `GITCODE_TOKEN=...` to the .env of the dsh working directory.',
    )
  }
}
