// dsh-atomgit 插件:注册内置 AtomGit 技能 + 统一鉴权(atomgitAuth 服务)+ 启动检查。
//
// 函数插件必须用具名导出(name / inject / apply),不要 default export,
// 否则 Cordis Loader 会丢弃 inject(见 deepseek-harness packages/AGENTS.md)。

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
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
  const markdown = readFileSync(`${skillsDir}${skillName}/SKILL.md`, 'utf8')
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

/**
 * 统一鉴权:三个模块共用一个 AtomGit PAT。
 * 优先读 `ag-cli auth login` 写下的凭据文件(~/.config/ag-cli/token.json,支持
 * 多账号 v2 与单账号旧格式),其次回退到 ATOMGIT_TOKEN 环境变量。
 * @returns {{ token: string | null, source: string | null }}
 */
function resolveAtomgitToken() {
  const tokenFile = join(homedir(), '.config', 'ag-cli', 'token.json')
  try {
    const raw = JSON.parse(readFileSync(tokenFile, 'utf8'))
    const token =
      raw.version === 2 && Array.isArray(raw.accounts)
        ? (raw.accounts.find((account) => account.user === raw.active) ?? raw.accounts[0])?.access_token
        : raw.access_token
    if (typeof token === 'string' && token.length > 0) {
      return { token, source: `ag-cli token file (${tokenFile})` }
    }
  } catch {
    // 凭据文件缺失或不可读:回退到环境变量。
  }
  if (process.env.ATOMGIT_TOKEN) return { token: process.env.ATOMGIT_TOKEN, source: 'ATOMGIT_TOKEN env' }
  return { token: null, source: null }
}

export function apply(ctx) {
  // 注册为 runtime 技能(rank 250);HMR 卸载时注销。
  ctx.effect(() => {
    const disposers = skillNames.map((skillName) => ctx.skills.register(loadSkill(skillName)))
    ctx.logger.info(`[dsh-atomgit] registered ${disposers.length} AtomGit skills`)
    return () => disposers.forEach((dispose) => dispose())
  })

  // 提供 atomgitAuth 服务:patch 里的 mcp-atomgit 行通过 inject + !!js 读取,
  // 无需用户单独设置令牌;服务随 HMR 卸载自动注销。
  ctx.effect(() => {
    const { token, source } = resolveAtomgitToken()
    if (token) {
      ctx.logger.info(`[dsh-atomgit] AtomGit token resolved from ${source}`)
    } else {
      ctx.logger.warn(
        '[dsh-atomgit] no AtomGit token found. Run `ag-cli auth login` (or set ATOMGIT_TOKEN in the .env); mcp__atomgit__* tools will fail with 401.',
      )
    }
    return ctx.provide('atomgitAuth', { token: token ?? '' })
  })

  // 前置依赖检查,只告警不阻塞:技能执行依赖 ag-cli。
  const probe = spawnSync('ag-cli', ['--version'], { stdio: 'ignore' })
  if (probe.error || probe.status !== 0) {
    ctx.logger.warn(
      '[dsh-atomgit] ag-cli (AtomGit CLI) not found on PATH. Install with `npm install -g @hust-open-atom-club/atomgit-cli`, then run `ag-cli auth login`.',
    )
  }
}
