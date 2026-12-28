# 开发、分支与版本管理

所有改动先在独立任务分支提交，再通过 Pull Request（PR）合入共享分支。长期分支只有 `main`、`qa`，任务分支只允许 `feat/*`、`hotfix/*` 两类。

## 分支职责

| 分支 | 职责 | 合入方向 |
| --- | --- | --- |
| `main` | 已验收的生产版本 | 接收 `qa → main` 的发布 PR，合入后自动部署生产 |
| `qa` | 开发集成与测试环境 | 接收任务 PR，合入后自动部署 QA |
| `feat/*` | 功能、重构、文档、配置、维护、部署排查及发布准备 | 通常从最新 `origin/qa` 创建，PR → `qa` |
| `hotfix/*` | 问题修复 | 通常从最新 `origin/qa` 创建，PR → `qa`；生产紧急修复见后文 |

不再创建 `fix/*`、`chore/*`、`ops/*`、`release/*` 等其他任务分支前缀。发布准备也属于 `feat/*`，例如 `feat/release-v0.2.0`。版本通过标签表示，不另外增加版本分支类型；`stg` 和旧的 `branch/v2.x` 停用。

`qa` 已承担开发集成职责，无需再增加一个长期 `develop` 分支。

```text
origin/qa → feat/* 或 hotfix/* → PR → qa（集成测试）
                                      ↓ 验收完成后 PR
                                     main（生产）→ vX.Y.Z 标签
                                      ↓ PR 同步历史
                                      qa
```

## 日常开发

先查看工作区状态，默认沿用当前 `feat/*` 或 `hotfix/*` 分支和当前目录，不因连续修改或文案调整另开分支。只有用户明确要求拆分任务，或当前位于 `main`、`qa`、必须转到开发分支时，才创建新分支。用户明确要求并行隔离任务时，才使用独立 worktree。

修改请求默认只授权本地文件修改和必要验证。提交、推送、创建或更新 PR、合并、打标签和部署均需用户明确授权，已有授权按其范围执行。下面的命令是需要新分支时的流程示例，不构成提交或推送授权。

未提交文件属于其他任务时，不移动、不清理，也不混入本次提交。不在共享工作区互相切换分支。

```bash
git status --short --branch
git fetch origin --prune --tags
git switch -c feat/your-change origin/qa
# 修复问题则使用 git switch -c hotfix/your-fix origin/qa
# 修改文件并完成必要检查
pnpm version:check
pnpm test
pnpm build
git add path/to/changed-file
git commit -m "feat: describe the change"
git push -u origin feat/your-change
```

获得创建 PR 的授权后，创建该任务分支到 `qa` 的 PR，说明修改后的行为和验证结果。代码变更通过版本、测试和构建检查后，由维护者确认合入；纯文档修改本地检查格式与链接，PR 的 CI 仍照常运行。下述发布流程同样以用户明确授权为前提，不自动执行。

使用 **Create a merge commit** 合入共享分支，保留任务、QA 和生产分支之间的祖先关系。尤其是 `qa → main` 和 `main → qa`，不要使用 squash 或 rebase merge。需要解决冲突时，在自己的任务分支合并最新目标分支，检查后推送任务分支；不能本地合并后直接推送 `qa` 或 `main`。

分支前缀和提交说明是两回事：任务分支只能使用上述两类，提交说明仍可按内容使用 `feat:`、`fix:`、`docs:`、`chore:` 等类型。

## 如何查看修改

- 当前目录只显示其检出的分支内容；其他 worktree 中的改动不会自动出现在这里。用 `git status --short --branch` 和 `git worktree list` 确认位置。
- GitHub PR 的 **Files changed** 展示相对目标分支的代码差异，推送任务分支后即可查看。
- 任务分支或草稿 PR 不会更新网站。合入 `qa` 并部署成功后，测试网站才更新；合入 `main` 并部署成功后，生产网站才更新。
- 汇报时给出 worktree、任务分支、PR 链接及合并/部署状态，不将“代码已提交”描述为“网站已更新”。

## 版本与候选发布

`package.json` 的 `version` 是版本号来源，Git 使用同名的注释标签，例如 `v0.2.0-rc.1`。

- `PATCH`：修复问题，例如 `0.2.0` → `0.2.1`。
- `MINOR`：新增功能或较大的界面调整，例如 `0.2.0` → `0.3.0`。
- `MAJOR`：明确的重大或不兼容变更；进入 `1.0.0` 前使用 `0.x` 持续迭代。
- `-rc.N`：QA 候选版本，例如 `0.2.0-rc.1`、`0.2.0-rc.2`。

普通任务提交不要求每次递增版本号。准备发布或生成新候选时，在 `feat/release-vX.Y.Z` 更新版本号、[CHANGELOG.md](../CHANGELOG.md) 及 README 版本说明，通过检查后 PR → `qa`。

候选验收期间冻结 `qa` 的新功能合入，只允许本轮发布准备和修复进入。新功能可在任务分支继续开发，PR 暂不合入，避免 `qa → main` 时夹带未验收改动。候选修复在 `hotfix/*` 中完成，通过 PR 合入 `qa`；再次验收前，在发布准备分支同步最新 `origin/qa` 并递增 `rc.N`。

```bash
git fetch origin --prune --tags
git switch -c feat/release-vX.Y.Z origin/qa
# 已有同名分支时继续使用该分支并合并 origin/qa，不重复创建
npm version X.Y.Z-rc.N --no-git-tag-version --ignore-scripts
# 编辑 CHANGELOG.md 和 README.md
pnpm version:check
pnpm test
pnpm build
git add package.json CHANGELOG.md README.md
git commit -m "chore(release): prepare candidate"
git push -u origin feat/release-vX.Y.Z
# 在 GitHub 创建 feat/release-vX.Y.Z → qa 的 PR
```

以上版本和名称是占位示例，替换为尚未使用的实际值。QA 部署及验收通过后，为明确的 QA 合并提交创建对应候选标签。不要给仍在开发的任务分支 HEAD 或未经核实的最新提交打标签。

标签必须与该提交的 `package.json` 一致。已推送标签不可移动或复用；修复发布使用新版本号。标签推送只运行版本和测试检查，不触发部署。镜像额外包含提交 SHA，用来区分同一版本下的构建。

## 晋级生产

1. 在 `feat/release-vX.Y.Z` 同步最新 `origin/qa`，去掉 `-rc.N`，补正式版本更新记录和 README 版本说明，检查并提交。
2. PR → `qa`，部署后验收该正式版本提交；修改版本号也是新提交，需要重新确认。
3. 创建 `qa → main` 的发布 PR，核对全部差异属于本轮验收范围，检查通过后以 merge commit 合入。
4. 确认生产部署及健康接口版本正确，在这次生产合并提交创建并推送正式注释标签。
5. 通过 `main → qa` 的 PR 同步生产合并历史，确认本轮提交已进入 `main` 后清理任务分支，开始下一周期。

`qa` 有待发布改动时领先 `main` 属于正常状态。不要用 `reset --hard` 或强制推送抹掉共享历史。标签不单独证明部署成功，还需核对 Actions 结果和 `/api/health` 的 `version`、`revision`。QA 和生产的合并提交 SHA 可以不同，应确认发布范围及代码内容一致。

## 生产紧急修复

只有必须立即修复生产、不能带入 `qa` 尚未发布代码时，才从最新 `origin/main` 创建 `hotfix/问题名`。修复、更新正式补丁版本及更新记录，通过检查后 PR → `main`，确认部署成功并打新标签。

随后立即通过 PR 将修复同步回 `qa`。若有版本或更新记录冲突，从 `origin/qa` 创建 `feat/sync-production`，在该任务分支合并 `origin/main`，保留下一版本候选号及双方更新记录、解决冲突并检查后 PR → `qa`。发布准备分支也要同步最新 `origin/qa`，更新候选并重新验收。紧急流程仍不直接推送共享分支。

## CI 与服务器端保护

[ci.yml](../.github/workflows/ci.yml) 对 `feat/*`、`hotfix/*` 推送运行检查；面向 `qa`、`main` 的 PR 还会校验源分支命名，只接受共享分支及上述两类任务分支。部署工作流复用该 CI，正式生产拒绝候选版本号。

CI 无法拒绝创建远端分支，也不能替代 GitHub 分支保护。要从服务器端保证流程，需要为 `main`、`qa` 配置必须 PR、必需检查、禁止强推和删除，并将管理员纳入约束。单人维护可不要求他人审批，但仍须通过 PR 和 CI。不要要求线性历史，因为本仓库使用 merge commit。

配置行为见 [GitHub 分支保护说明](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)。本次只修正命名、流程和 CI，没有修改服务器端分支保护设置。

## 构建、回滚与分支清理

Actions 将检查通过的提交 SHA 交给发布脚本；脚本确认它属于对应环境分支，再构建或使用已验证镜像部署。镜像使用版本和提交标签，`current`、`previous` 用于单步回滚，回滚不重新构建。上传目录和数据库按环境隔离。QA 初始化和镜像交付说明见 [QA-SETUP.md](QA-SETUP.md)。

任务分支保留到对应生产发布完成。删除前确认没有未完成 PR、没有其他 worktree 使用，且提交已进入最新 `origin/main`：

```bash
git fetch origin --prune
git worktree list
git merge-base --is-ancestor branch-to-delete origin/main
# 上一条命令成功，并核对 PR、worktree 后，才执行删除
git branch -d branch-to-delete
git push origin --delete branch-to-delete
```

有独有提交的分支先保留，不强制删除。为统一命名进行分支更名时，保留所有提交和工作区改动，更新远端跟踪关系及 PR；这不等于丢弃未发布代码。历史提交说明、已关闭 PR 和纳管记录保留原名，不重写历史。首次整理的映射见 [纳管记录](records/2026-12-25-version-management.md)。
