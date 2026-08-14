# dsh-atomgit

English | [中文](README.zh.md)

AtomGit plugin bundle for DeepSeek Harness (dsh): lets dsh users host and manage code on AtomGit out of the box. One package delivers all three AtomGit services:

| Layer | Source | Shape in dsh |
| --- | --- | --- |
| Workflow | [atomgit-skills](https://gitcode.com/hust-open-atom-club/atomgit-skills) | Six built-in skills in the model's `<available_skills>` catalog, loaded on demand via the `skill` tool |
| Execution | [atomgit-cli](https://gitcode.com/hust-open-atom-club/atomgit-cli) (`ag`) | The model runs `ag` commands directly through the built-in bash tool |
| Interaction | [gitcode_mcp_server](https://gitcode.com/gitcode-ai/gitcode_mcp_server) | Native tools `mcp__gitcode__*` bridged by `@deepseek-ai/dsh-mcp-client` |

Built-in skills (vendored from the atomgit-skills upstream): `atomgit-plan-issues`, `atomgit-implement-issue`, `atomgit-review-pr`, `atomgit-merge-pr`, `atomgit-publish-cli-release`, `atomgit-mirror-to-github`.

## Installation

Prerequisites:

```sh
# 1) ag (AtomGit CLI)
npm install -g @hust-open-atom-club/atomgit-cli
ag auth login                                  # OAuth login; token stored at ~/.config/ag-cli/token.json

# 2) GitCode MCP server (optional — skip if you only use the skills and ag; or use Docker, see below)
git clone https://gitcode.com/gitcode-ai/gitcode_mcp_server
pip install -e gitcode_mcp_server

# 3) GitCode access token (PAT) — the same credential `ag auth login` obtains.
#    Get it via `ag auth login` (stored at ~/.config/ag-cli/token.json), or create
#    one manually at GitCode → Settings → Access tokens. Write the PAT to the .env
#    of the dsh working directory; the MCP server reads it from there.
echo 'GITCODE_TOKEN=your-PAT' >> .env
```

Install the bundle (run from the directory containing this package):

```sh
dsh plugin --profile web add ./dsh-atomgit
# or from a remote: dsh plugin --profile web add github:you/dsh-atomgit#<sha>
dsh web
```

## What the model gets

After startup the model side automatically gains:

- Six `atomgit-*` skills in the `<available_skills>` catalog, loaded on demand via the `skill` tool; `references/` files (e.g. `ag-commands.md`) are read on demand through the directory resource hint.
- Native `mcp__gitcode__*` tools (repos / branches / issues / PRs / search).
- `ag` in bash (`ag repo view`, `ag pr list`, `ag issue create`, …).

Typical workflow: `atomgit-plan-issues` to plan issues → `atomgit-implement-issue` to implement and open a PR → `atomgit-review-pr` to review → `atomgit-merge-pr` to merge after your explicit authorization.

## Configuration overrides

A patch replaces a row's whole `config`; users override by row id in their profile `cordis.patch.yml` or a `--patch` overlay:

```yaml
# Run the MCP server via Docker instead (no Python needed):
- id: mcp-gitcode
  config:
    serverName: gitcode
    transport: stdio
    command: docker
    args: ['run', '--rm', '-i', '-e', 'GITCODE_TOKEN', 'gitcode-mcp:local']
    env:
      GITCODE_TOKEN: !!js (process.env.GITCODE_TOKEN ?? '')

# Disable the MCP server entirely (skills + ag only):
- id: mcp-gitcode
  disabled: true
```

## Syncing skills

`skills/` is vendored from the atomgit-skills upstream pinned to a tag, keeping "plugin version ↔ skill version" reproducible:

```sh
npm run sync-skills            # sync main
npm run sync-skills -- v1.2.3  # sync a specific tag
```

## License

- Plugin code and packaging of this bundle: MulanPSL-2.0.
- Built-in skills come from [atomgit-skills](https://gitcode.com/hust-open-atom-club/atomgit-skills); their license (MulanPSL-2.0) is copied with the skills at `skills/LICENSE`.
