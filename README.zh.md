# dsh-atomgit

[English](README.md) | 中文

AtomGit 插件 bundle,让 DeepSeek Harness(dsh)用户开箱即用地通过 AtomGit 托管代码。一个包装齐三层能力:

| 层 | 来源 | 在 dsh 里的形态 |
| --- | --- | --- |
| 流程层 | [atomgit-skills](https://gitcode.com/hust-open-atom-club/atomgit-skills) | 六个内置技能,进入模型 `<available_skills>` 目录,可被 `skill` 工具加载 |
| 执行层 | [atomgit-cli](https://gitcode.com/hust-open-atom-club/atomgit-cli)(`ag`) | 模型经内置 bash 工具直接执行 `ag` 命令 |
| 交互层 | [gitcode_mcp_server](https://gitcode.com/gitcode-ai/gitcode_mcp_server) | 原生工具 `mcp__gitcode__*`,经 `@deepseek-ai/dsh-mcp-client` 接入 |

内置技能(来自 atomgit-skills 上游,随包 vendored):`atomgit-plan-issues`、`atomgit-implement-issue`、`atomgit-review-pr`、`atomgit-merge-pr`、`atomgit-publish-cli-release`、`atomgit-mirror-to-github`。

## 安装

前置要求:

```sh
# 1) ag(AtomGit CLI)
npm install -g @hust-open-atom-club/atomgit-cli
ag auth login                                  # OAuth 登录,令牌存 ~/.config/ag-cli/token.json

# 2) GitCode MCP server(可选,只用技能和 ag 可跳过;或用 Docker 方式,见下)
git clone https://gitcode.com/gitcode-ai/gitcode_mcp_server
pip install -e gitcode_mcp_server

# 3) GitCode 访问令牌(PAT)——与 `ag auth login` 获取的 OAuth 令牌是同一个东西。
#    可通过 `ag auth login` 获得(存于 ~/.config/ag-cli/token.json),或在 GitCode
#    「个人设置 → 访问令牌」手动创建;把该 PAT 写入 dsh 运行目录的 .env,MCP server 从那里读取。
echo 'GITCODE_TOKEN=你的PAT' >> .env
```

安装 bundle(在包含本目录的目录下执行):

```sh
dsh plugin --profile web add ./dsh-atomgit
# 或从远端:dsh plugin --profile web add github:you/dsh-atomgit#<sha>
dsh web
```

## 使用效果

启动后模型侧自动获得:

- `<available_skills>` 目录出现六个 `atomgit-*` 技能,按需用 `skill` 工具加载;技能内的 `references/`(如 `ag-commands.md`)由目录资源指引按需读取。
- 原生工具 `mcp__gitcode__*`(仓库/分支/Issue/PR/搜索)。
- bash 里可执行 `ag`(`ag repo view`、`ag pr list`、`ag issue create` 等)。

典型工作流:让模型用 `atomgit-plan-issues` 规划 Issue → `atomgit-implement-issue` 实现并开 PR → `atomgit-review-pr` 审查 → 你显式授权后 `atomgit-merge-pr` 合并。

## 配置覆盖

patch 按行整体替换 `config`,用户在 profile `cordis.patch.yml` 或 `--patch` overlay 里按行 id 覆盖:

```yaml
# MCP server 改用 Docker 方式(不需要 Python):
- id: mcp-gitcode
  config:
    serverName: gitcode
    transport: stdio
    command: docker
    args: ['run', '--rm', '-i', '-e', 'GITCODE_TOKEN', 'gitcode-mcp:local']
    env:
      GITCODE_TOKEN: !!js (process.env.GITCODE_TOKEN ?? '')

# 完全禁用 MCP(只用技能 + ag):
- id: mcp-gitcode
  disabled: true
```

## 技能同步

技能目录 `skills/` 从 atomgit-skills 上游按 tag 同步,保证"插件版本 ↔ 技能版本"可复现:

```sh
npm run sync-skills            # 同步 main
npm run sync-skills -- v1.2.3  # 同步某个 tag
```

## 许可

- 本 bundle 的插件代码与打包结构:MulanPSL-2.0。
- 内置技能来自 [atomgit-skills](https://gitcode.com/hust-open-atom-club/atomgit-skills),其许可证(MulanPSL-2.0)随技能复制于 `skills/LICENSE`。
