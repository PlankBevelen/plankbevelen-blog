# 首次版本纳管

日期：2026-12-25。首次整理前没有发布标签，`package.json` 没有版本号。

## 基线与工作区

`main` 为 `77832d66a1c64f633c061726d3109efc230cc98b`。`qa` 为 `a75c507abdfc0938fa254586ed27d4055a777cc4`，落后 30 个提交，没有独有提交。

先将 `qa` 快进到 `main`；`git rev-list --left-right --count main...qa` 返回 `0 0`，`git diff main qa` 为空，两者 SHA 均为 `77832d6`。此后再合入 `release/v0.2.0` 的候选版本。

原工作区中的 QA 配置和个人空间 UI 分开提交。首次整理前已在仓库外保存完整 Git bundle、分支映射及工作区文件副本；没有清除既有 stash。

## 已纳入 main 的旧分支

以下分支均没有相对 `main` 的独有提交，也没有未合并 PR，因此不再保留为活动分支。

| 原分支 | 原提交 | 原来是否有远端分支 |
| --- | --- | --- |
| `branch/v2.0` | `200455436b91ea764c55d045e13f12db3fadfd2c` | 是 |
| `branch/v2.34` | `4a1c364a86e7319fc96969736deadd5765158992` | 是 |
| `branch/v2.5` | `a75c507abdfc0938fa254586ed27d4055a777cc4` | 是 |
| `feat/20261111-article-pin` | `41efc8ae308637ffeb7632a5e5468e87f6e74dd6` | 是 |
| `feat/20261111-remove-sample-content` | `141bedf11524765720630486c0d54ac25bd894b1` | 否 |
| `feat/20261122-server-markdown` | `d927560c1533093d74c6d95a6c207aaad6889c43` | 否 |
| `feat/20261129-article-reading` | `77832d66a1c64f633c061726d3109efc230cc98b` | 是 |
| `stg` | `a75c507abdfc0938fa254586ed27d4055a777cc4` | 是 |

原 `branch/v2.x` 名称不视为历史发布版本。对应代码仍可通过提交 SHA 从 `main` 的历史中找到，不为这些名称补造正式版本标签。
