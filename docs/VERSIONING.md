# 版本与分支管理

## 版本号

`package.json` 的 `version` 是版本号来源，Git 使用同名的注释标签，例如 `v0.2.0-rc.1`。

- `PATCH`：修复问题，例如 `0.2.0` → `0.2.1`。
- `MINOR`：新增功能或较大的界面调整，例如 `0.2.0` → `0.3.0`。
- `MAJOR`：明确的重大或不兼容变更；进入 `1.0.0` 前使用 `0.x` 持续迭代。
- `-rc.N`：候选版本，例如 `0.2.0-rc.1`、`0.2.0-rc.2`，用于 QA 验收。

每次改版本号都要在 [CHANGELOG.md](../CHANGELOG.md) 增加对应条目。已推送的版本标签不可移动或复用；修复发布使用新版本号。镜像额外包含提交 SHA，用来区分同一候选版本中的构建。

## 分支职责

| 分支 | 用途 | 合入后行为 |
| --- | --- | --- |
| `main` | 生产稳定版本 | 检查通过后部署生产；拒绝候选版本号 |
| `qa` | 集成与验收 | 检查通过后部署测试环境 |
| `feat/*`、`fix/*`、`chore/*` | 一项功能、修复或维护 | 通常合入 `qa` 后删除 |
| `release/vX.Y.Z` | 整理一次发布 | 验收、转正式版本并合入 `main` 后删除 |

版本由标签表示，不再用 `branch/v2.5` 之类的长期分支表示。`stg` 与 `qa` 重复，停用。候选发布分支在进入生产前保留，方便继续修正。

## 日常流程

```bash
git switch qa
git pull --ff-only origin qa
git switch -c feat/your-change
# 完成改动并提交，通过 PR 合入 qa
```

开始新的发布周期时，确认 `qa` 包含最新 `main`：

```bash
git fetch origin --prune --tags
git log --oneline qa..origin/main
git log --oneline origin/main..qa
git merge origin/main
```

`qa` 有待验收改动时可以领先 `main`，这是正常状态。只有新周期开始且没有待发布改动时，二者才应完全一致。禁止用 `reset --hard` 或强制推送把 QA 的独有提交抹掉。

## 候选发布

在 `release/vX.Y.Z` 分支中更新版本号和更新记录：

```bash
npm version 0.2.0-rc.2 --no-git-tag-version --ignore-scripts
# 编辑 CHANGELOG.md，新增 0.2.0-rc.2 的说明
pnpm version:check
pnpm test
git add package.json CHANGELOG.md
git commit -m "chore(release): prepare v0.2.0-rc.2"
git switch qa
git merge --no-ff release/v0.2.0
git tag -a v0.2.0-rc.2 -m "QA candidate v0.2.0-rc.2"
git push --atomic origin qa v0.2.0-rc.2
```

以上是示例；使用尚未存在的下一个版本号。部署工作流复用 [ci.yml](../.github/workflows/ci.yml)，依次检查版本与更新记录、单元测试、生产构建。标签推送只检查版本与测试，不触发部署。回滚上一版镜像不重新构建。

## 转为正式版本

1. 在发布分支去掉 `-rc.N`，新增正式版本的更新记录并提交。
2. 将正式版本合入 `qa`，测试环境验收这一个提交。
3. 通过 PR 将 `qa` 合入 `main`。版本、测试与构建通过后部署生产。
4. 在验收后的 `main` 提交创建注释标签，例如 `v0.2.0`，并推送该标签。
5. 将 `main` 合回 `qa`，删除已完成的发布分支。

标签代表代码版本，不单独证明部署成功。需要结合 Actions 结果和 `/api/health` 返回的 `version`、`revision` 判断实际运行版本。

## 构建与回滚

发布脚本接收可选提交参数，默认为对应远端分支。Actions 会传入通过检查的提交 SHA；脚本确认它属于对应分支，再构建该提交。

镜像保留 `v版本号-短SHA` 标签，并附带 OCI 版本与提交标签。`current`、`previous` 仍用于原有的单步回滚；版本镜像保留供后续按版本定位，需由维护者定期清理不再保留的旧版本。上传目录和数据库仍按环境隔离。

从 `v0.2.0-rc.2` 开始，QA 构建使用受限的临时 BuildKit 容器，发布不覆盖生产共享 Nginx 文件，不执行全局镜像清理。首次初始化使用独立 MongoDB 容器与卷，详见 [QA 初始化说明](QA-SETUP.md)。

## 清理分支

删除前必须确认没有未合并 PR、没有其他 worktree 使用，且下面命令成功：

```bash
git merge-base --is-ancestor branch-to-delete origin/main
git branch -d branch-to-delete
git push origin --delete branch-to-delete
```

有独有提交的分支先保留。清理分支不会删除已在 `main` 历史中的提交。首次整理的映射见 [纳管记录](records/2026-12-25-version-management.md)。

## 首次纳管

- `v0.1.0`：既有 `main` 的提交 `77832d6`，没有改动生产代码。
- `v0.2.0-rc.1`：QA 隔离、个人空间 UI 和版本管理的候选版本。
- 首次整理时先将落后 30 个提交、无独有提交的 `qa` 快进到 `main`，验证提交 SHA 与文件内容一致，再合入当前候选版本。

当前没有额外修改 GitHub 分支保护设置。工作流会在部署前校验版本；仓库维护者仍需遵守通过 PR 晋级生产的约定。
