# 爪爪岛 · 银行欢迎语与家长临时加时修订

> 需求编号：`REQ-20261225-welcome-parent-temp-revision`
> 需求状态：**Confirmed**（2026-12-25，用户确认；本轮用户明确“不用 child-reviewer 最终验收”）
> 实施状态：**Implemented**（2026-12-25；自动化、构建与 Playwright 实测通过；待用户产品验收）
> 风险等级：L2（欢迎语触发规则、家长后台入口门控与今日临时加时清理；不改孩子存档/固定上限/星光规则）
> 适用范围：`Tangmao-lab-dev`（`dev` 分支）网页版；HAP/真机不在本轮范围
> 基线：`14d51da`（含 2026-12-24 星光银行语音与成就喇叭左置）
> 实施提交：`1d4ba09 feat(family): 银行欢迎语按次播报并完善临时加时入口与清除`；二次修订 `8b7ba4b refactor(parent): 临时加时摘要精简为单行并移除冗余提示`；居中 `ba053e8 style(parent): 居中临时时长摘要与编辑提示`（`dev`，未 push）
> 关联文档：`REQ-20261224-star-bank-voice.md`、`REQ-20261224-temporary-today-time.md`、`docs/01`、`docs/03`、`docs/07`、`docs/08`
>
> **2026-12-25 二次修订（用户直接修改）**：家长后台临时说明精简为**单行摘要**：`今日已临时加时 +X 分钟。` +（有顺延）`并已顺延今日截止时间至 HH:MM。`（例：`今日已临时加时 +105 分钟。并已顺延今日截止时间至 21:05。`）；不再显示旧的 `今日截止已顺延至…（配置仍为…）`、`今日有效上限：…`、`今日已临时加时 +X 分钟（仅今天有效）`、`已为今天增加 X 分钟…`。下文涉及旧的摘要/成功文案处按此为准（R-02/R-03/R-05/§3 已同步）。**随后补充（用户直接修改）**：临时摘要、编辑态提示（含清除链接）这组文字统一**居中显示**（`text-align:center`，移动端换行后各行居中）。

## 1. 需求与最终口径（用户 2026-12-25 确认）

### R-01 银行欢迎语

- 文案改为：**“欢迎来到星光时间银行！看看今日任务和星光成就吧。赚取星光可以兑换游玩时间哦。”**
- 触发次数：**每次进入银行房间播一次**。
  - 从岛外/其他场景进入银行房间、或重新加载进入 → 播一次；
  - 在银行场景内打开今日任务、星光成就、设置、家长后台，再关闭回到银行房间 → **不重播欢迎语**；
  - 离开银行房间回到岛/其他场景后再次进入 → 视为新的一次进入，再播一次；
  - 任务介绍 / 成就介绍原有的自动播报规则不变（进入对应列表仍各播一次）。
- 实现：`main.js` 新增模块级 `bankWelcomeDone`；`show()` 在离开银行上下文（`page!=='bank'&&room!=='bank'`）时清零；进入 `bank` 分支仅在 `speak && !bankWelcomeDone` 时 `say(STAR_BANK_WELCOME)` 并置位。

### R-02 家长后台「临时增加今日时长」入口门控

- 按钮只在通过家长 PIN 后、进入编辑态（`mode='edit'`）显示；首次设置态、验证页、存储异常页**不显示**。
- 已经增加的临时时长单行摘要（`今日已临时加时 +X 分钟。`，有顺延则附 `并已顺延今日截止时间至 HH:MM。`；以及必要的锁定警告）在验证页仍保留；但无任何说明时整个 `.family-temp` 区域隐藏，不留空行。
- 实现：标记默认 `hidden`；`render(next)` 设置 `tempToggle.hidden=next!=='edit'`；`syncTempDisplay()` 计算 `tempRoot.hidden=tempToggle.hidden&&!hasTempInfo`。

### R-03 编辑态提示与字号

- “保存后立即生效，今天已玩的时间会保留。”提示改为 `.85em`，与单行临时摘要（`.family-temp-total`）字号一致；Playwright 实测两者均 13.6px（1280×800 与 390×844）。
- 已有临时加时时，完整显示：
  **保存后立即生效，今天已玩的时间会保留。您也可以「清除临时时长」**
  - 其中**只有「清除临时时长」五个字是链接样式**（青绿色 `#09776b`、下划线、44px 触控高）；「您也可以「」」为普通文本；
  - 无临时加时时，只显示“保存后立即生效，今天已玩的时间会保留。”，不显示“您也可以…”部分。
- 链接短语整体不拆行（`.family-clear-temp-wrap{white-space:nowrap}`）；窄屏整句换到下一行，闭合「」不会单独掉行。
- 居中：`.family-temp-total`（单行摘要）与 `.family-dialog p.family-save-hint`（编辑提示+清除链接）均 `text-align:center`；警告/清除成功提示 `.family-temp-msg` 原本居中。桌面与 390×844 实测居中，换行后第二行仍居中。

### R-04 「清除临时时长」二次确认

- 点击链接（或键盘触发）弹出应用内 `<dialog class="family-clear">`：
  - 标题：**「清除临时时长」**；
  - 正文：**“确认要清除今日已增加的临时游玩时长吗？”**（不额外加小字）；
  - 按钮：**「取消」 / 「确认清除」**；右上角关闭按钮；默认焦点在「取消」；
  - 点取消、关闭、Esc 或遮罩 → 关闭弹窗并回到家长后台（链接焦点恢复）；临时时长保持不变；
  - 家长后台始终留在弹窗后方；弹窗关闭后回到家长后台，不重新要求 PIN；不自动朗读。

### R-05 清除行为与 API

- `playLimit.js` 新增 **`clearTemporaryTime()`**：
  - 成功后把今日 `paw.public.minutes.v1` 的 `temporaryMs`、`cutoffExtensionMs` 清零；今日有效上限恢复为 `固定 limit + 星光 bonusMs`，有效截止恢复为配置 `cutoff`；
  - 保留 `ranges` / 今日已玩时间、固定 `limit`、配置 `cutoff`、`bonusMs`、`redeemedToday`、`allowStarBonus` 与所有家长设置；
  - 允许在 `limit=0` 暂停时清除；清除后若已过配置截止或预算用完，关闭家长后台后按正常锁定/休息规则处理；
  - 返回 `{ok:true, clearedMs, clearedExtensionMs, state}`；无临时时长时返回 `{ok:false,code:'nothing_to_clear'}`；存储异常返回 `code:'storage'` 且**不半清**（原临时时长保留，不写一半）。
- 成功关闭确认弹窗后，家长后台立即刷新：隐藏单行临时摘要/清除链接，提示文字回到基础句，显示 `已清除今日临时加时，截止时间已还原。`；再次增加时会重新显示链接。
- 存储失败：确认弹窗保持打开，显示现有存储错误提示（`请允许浏览器保存本地数据，再重新打开游戏。`），临时时长不变；恢复后重试成功。

### R-06 跨标签一致性（清除所需）

- 今日临时字段 `temporaryMs` / `cutoffExtensionMs` 改为**共享今日记录权威**：`snapshot()` 直接读取共享记录中的值（不再与本标签内存值取 `Math.max`）。
- 效果：A 标签清除后，仍持有旧值的 B 标签下一次 `snapshot()` 立即读到 0，不会把旧临时时长/截止延长写回；清除后任一新增加由所有标签共享。
- 回归：`addTemporaryTime`、`addBonus`、snapshot 写入、截止延长、星光截止窗口等既有测试保持通过。

## 2. 涉及文件

| 文件 | 改动 |
|---|---|
| `src/playLimit.js` | 临时字段共享权威；新增并导出 `clearTemporaryTime()`。 |
| `src/parents.js` | 入口按钮默认 hidden / 仅 edit 显示；`tempRoot` 与编辑提示；清除链接、确认 dialog、清除/取消/失败处理、焦点；`syncTempDisplay` 联动。 |
| `src/parents.css` | `.family-save-hint .85em`、清除链接/括号/nowrap、隐藏规则、确认弹窗样式。 |
| `src/starBankView.js` | `STAR_BANK_WELCOME` 改为新文案。 |
| `src/main.js` | `bankWelcomeDone` 每次进入银行房间一次；离开银行上下文清零。 |
| 测试 | `test/playLimit.test.js` 新增清除/跨标签/暂停/失败 2 条；`test/parents.test.js` 新增门控/提示/清除接线 1 条；更新 `test/starBankView.test.js`、`test/starBankPolish.test.js` 文案与触发断言。 |
| 文档 | 本 REQ；更新 `REQ-20261224-star-bank-voice.md`、`REQ-20261224-temporary-today-time.md`、`docs/01`、`docs/02`、`docs/04`、`docs/05`、`docs/06`、`docs/07`、`docs/08` 的对应增量。 |

## 3. 验收与实测（2026-12-25）

### 自动化 / 构建

- `npm test` → **644 / 644 通过**（较上轮 639 新增 5 条：2 条 `playLimit` 清除 API、3 条 `parents` 静态接线/摘要精简/居中；并更新欢迎语/触发断言）。
- `npm run build` → `dist/index.html` 2,194.74 kB / gzip 910.24 kB。
- `npm run build:site` → `play/index.html` 1,972.73 kB / gzip 741.49 kB。

### Playwright（headless Chromium，dev server 5192）

- **单行摘要复测（`/tmp/paw-dec25-summary.log`）**：+10 勾选顺延 → `今日已临时加时 +10 分钟。并已顺延今日截止时间至 23:10。`；再 +5 不勾选 → `今日已临时加时 +15 分钟。并已顺延今日截止时间至 23:10。`（仍单行）；正常加时 `tempMsg` 为空，无旧的 `今日有效上限…`/`今日截止已顺延至…`/`已为今天增加…`；验证态保留同一摘要；清除后再 +5 不勾选 → `今日已临时加时 +5 分钟。`；字号 13.6px、390×844 无溢出；截图 `/tmp/paw-dec25-summary-edit-desktop.png`、`/tmp/paw-dec25-summary-edit-mobile.png`、`/tmp/paw-dec25-summary-verify.png`、`/tmp/paw-dec25-summary-after5.png`。
- **居中复测（`/tmp/paw-dec25-summary-center.log`）**：`getComputedStyle` 实测 `.family-temp-total`、`.family-save-hint`、`.family-temp-msg` 均 `text-align:center`；桌面/390×844 截图确认单行摘要及“保存后…”/“您也可以…”两行居中，移动端换行后第二行仍居中。
- **欢迎语**（记录式语音桩，`/tmp/paw-dec25-welcome.log`）：
  - 进入银行房间 → 仅新欢迎语一次；
  - 打开任务列表（任务介绍自动）→ 关闭回银行房间 → 无欢迎语重播；打开成就列表（成就介绍自动）→ 关闭 → 无重播；再次打开任务列表仍只播任务介绍；
  - 离开银行到岛 → 再次进入 → 欢迎语再播一次；无 page error。
- **入口门控与字号**（`/tmp/paw-dec25-parents.log`）：
  - `#parent` 首次设置态：按钮隐藏、无临时区；
  - 从岛「设置 → 家长后台」进入验证页：按钮隐藏；无临时说明时临时区整体隐藏；
  - 验证 PIN 后编辑态：按钮可见；无临时时提示只有基础句，链接不显示；提示字号 13.6px = 临时合计字号 13.6px；
  - 增加 +10（勾选顺延）后：临时摘要只有一行 `今日已临时加时 +10 分钟。并已顺延今日截止时间至 23:10。`；无 `今日有效上限`/`今日截止已顺延至`/`已为今天增加…` 旧文案，正常成功不另出 `tempMsg`；随后 +5 不勾选 → 摘要更新为 `今日已临时加时 +15 分钟。并已顺延今日截止时间至 23:10。`（仍单行）；提示完整为 `保存后立即生效，今天已玩的时间会保留。您也可以「清除临时时长」`，仅链接词带下划线，字号 13.6px，链接 44px 高；390×844 无横向溢出；
  - 关闭并以验证态重开：按钮隐藏；单行摘要 `今日已临时加时 +15 分钟。并已顺延今日截止时间至 23:10。` 保留显示；无清除链接；
  - 再验证 PIN 进入编辑态 → 点击链接：确认弹窗标题/正文/按钮正确，焦点在「取消」，后台仍打开；取消关闭后临时时长保留；
  - 模拟存储失败 → 确认后弹窗保持打开、显示存储错误；恢复后重试成功；
  - 确认清除 → 弹窗关闭回后台；摘要/清除链接全部隐藏，提示回到基础句；显示 `已清除今日临时加时，截止时间已还原。`；`temporaryMs=0`、`cutoffExtensionMs=0`，`family` 配置、金币、星光余额、daily、achievements 均未变；清除后再添加 +5（不勾选顺延）→ 摘要只有 `今日已临时加时 +5 分钟。`，并重新出现链接；
  - 全程无 page error。
- **跨标签 / 暂停 / 原子性**（`test/playLimit.test.js`）：清除后旧标签读到 0 不回写；清除后重新添加共享；清除保留 `bonusMs`/`redeemedToday`/今日已玩；`limit=0` 暂停时可清除且保持暂停；存储失败原临时时长不变；`nothing_to_clear` 友好返回。

### 验收状态

- 自动化/构建/Playwright 均通过；本轮按用户指示**不调用 `child-reviewer` 最终验收**；待用户产品验收。

## 4. 已知未做 / 后续

1. 本轮仅 `dev` 网页版；未同步 `harmony-main`、未构建 HAP、未做真实 TTS 听测。
2. `docs/03`、旧截图与整体 v0.10/v0.11 历史文档未整体回写；本次只做相关增量。
3. 清除操作不撤销、不清除星光加时；只清今日临时时长与顺延截止。
4. 上一轮仍保留的可选文案润色（完成态“可以得到”、`x / y` TTS 读法、“口令/家长密码”）未改，仍为后续可选。
