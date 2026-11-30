# 工程决策

决策记录保存尚未显然的取舍、被拒绝的方案和已经生效的决定。它补充代码，不代替代码。

## 生命周期

- `proposed/`：尚未完整落地的提案。写问题、方案、替代、验收和风险。
- `implemented/`：已经生效的决定。用现在时，只保留问题、决策、替代、后果和验证。
- `rejected/`：明确拒绝、值得留下原因的提案。

提案落地后移到 `implemented/`，改写成当前事实。不要在提案里写施工清单或推理过程。

文件名使用 `YYYY-MM-DD-主题.md`。类型只使用 `feature`、`bug-fix`、`simplification`、`architecture`、`process`、`testing`。

`proposed` 的验收标准使用这张表：

| 验收主张 | 失败面 | 语义 Owner | 直接证据 / 命令 | 负向案例 | 当前结果 |
|---|---|---|---|---|---|

结果只使用这些词：`Passed` 是命令成功并且回读了结果；`Inspected` 是只读核对了源码或材料；`Not run` 是没有执行，并写明原因；`Inferred` 是间接推断。后三个都不能写成测试通过。

格式来自 [Yuxi Spec Loop](https://github.com/xerrors/Yuxi/blob/main/docs/develop-guides/spec-loop.md) 和 [工程决策记录](https://github.com/xerrors/Yuxi/blob/main/docs/develop-guides/decisions/README.md)。本仓库的已落地记录仍放在 [records](../records/README.md)。
