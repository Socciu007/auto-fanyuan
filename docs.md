# 13-07-2026 提示汇总

> 本节记录 2026-07-13 当天的提问与 AI 回复,按时间顺序整理。时间戳使用相关提交的 commit 时间(精确到秒,来自 `git log`)。

## 第一部分:提示统计表(13-07-2026)

| # | 时间 (CST) | 提示 | 对应提交 |
|---|------------|------|----------|
| 1 | 2026-07-13 10:00 | 把所有提示改为中文(不保留越南语) | (docs.md 更新,无提交) |
| 2 | 2026-07-13 10:10 | 检查文件数;超过 10 时禁用回形针图标 + 英文 alert | `02cee4a fix(upload): disable paperclip button when at file cap with English alert` |
| 3 | 2026-07-13 11:40 | 已经选了 10 个文件但仍可点击回形针(视觉 disable 不明显) | `c068c69 fix(upload): make paperclip cap-disable visually obvious with grey background` |
| 4 | 2026-07-13 12:00 | 把 cap-disable 重构为 CSS class | `c0ee4c3 refactor(upload): move paperclip cap-disable styling to CSS class` |
| 5 | 2026-07-13 12:10 | 达到文件数限制时增加红色警告行 | `19d18a5 feat(upload): add red cap-reached warning to Selected section` |
| 6 | 2026-07-13 14:40 | 是否有办法在选择超过 10 个文件时给出警告 | (设计提问,无提交) |
| 7 | 2026-07-13 14:45 | 修复 bug 并给出明确警告 | `b485cf5 fix(upload): cap remaining files by remaining capacity not absolute max` |
| 8 | 2026-07-13 15:40 | 选中文件数 ≥ 2 时增加 Clear All 按钮 | `d5aa1c4 feat(upload): add Clear All button to History section when 2+ rows` |
| 9 | 2026-07-13 17:00 | 跳过 confirm 对话框,立即清除 | `7d5e89b feat(upload): add Clear button to Selected section when >1 file` |
| 10 | 2026-07-13 17:20 | 我只想在选中文件数 > 1 时显示一个额外的删除按钮 | (澄清,无新提交) |
| 11 | 2026-07-13 17:25 | 把 13-07-2026 的所有 prompt 记录到 docs.md | (本文档更新) |

**提示总数**: 11 条(包含澄清、确认与实质修改)。

---

## 第二部分:提示详细内容(13-07-2026)

### 提示 1 — 把所有提示改为中文

- **时间**: 2026-07-13 10:00
- **原文(越南语)**: "hãy đổi lời nhắc sang tiếng trung, không cần giữ tiếng việt"
- **中文翻译**: "把所有提示改为中文,不需要保留越南语"
- **AI 行动**: 重写 `docs.md`,将所有越南语提示替换为中文(或保留英文原文),删除 `原文 (越南语)` 一行,合并为单行 `提示`。
- **提交**: (无,仅文档更新)

---

### 提示 2 — 禁用回形针图标(超过 10 文件)

- **时间**: 2026-07-13 10:10
- **原文(越南语)**: "check số lượng file nếu số lượng quá 10 thì không thể click svg đính kèm và hiện dòng thông báo tiếng anh"
- **中文翻译**: "检查文件数;如果超过 10,则不能点击附件 SVG 并显示英文提示"
- **AI 行动**: 提出 3 个图标选项(回形针/文件夹/上传箭头),用户选择回形针。实现 cap-state block 在 `renderSelectedList()` 中(`disabled`、`title`、`aria-label`),并在 `chooseFilesOnly()` 顶部加防御性 cap check。
- **提交**: `02cee4a fix(upload): disable paperclip button when at file cap with English alert`

---

### 提示 3 — 视觉 disable 不明显(报告 bug)

- **时间**: 2026-07-13 11:40
- **原文(越南语)**: "vẫn có up file lên khi đã có 10file"
- **中文翻译**: "已选 10 个文件时仍可上传"
- **报告的问题**: 即使 `disabled` 已设置,按钮在视觉上看起来仍然是绿色激活状态。Cap-state block 只设置了 `opacity: 0.5` + `disabled`,没有改变背景颜色。
- **AI 行动**: 添加 `backgroundColor: '#cccccc'`(灰色)使禁用状态在视觉上更明显,同时设置显式 `cursor: pointer` 并同步 `aria-label`。
- **提交**: `c068c69 fix(upload): make paperclip cap-disable visually obvious with grey background`

---

### 提示 4 — 重构为 CSS class

- **时间**: 2026-07-13 12:00
- **原文(越南语)**: "hãy refactor sang CSS class"
- **中文翻译**: "重构为 CSS class"
- **AI 行动**: 移除 3 个内联样式赋值(backgroundColor、opacity、cursor),改用 `.choose-file-btn` class + `.choose-file-btn:disabled` CSS 规则,带 `transition: 150ms` 平滑过渡。JS 部分只保留 `disabled` / `title` / `aria-label` 的语义赋值。
- **提交**: `c0ee4c3 refactor(upload): move paperclip cap-disable styling to CSS class`

---

### 提示 5 — 红色警告行

- **时间**: 2026-07-13 12:10
- **原文(越南语)**: "thêm dòng thông báo đỏ khi số lượng file giới hạn"
- **中文翻译**: "当文件数达到限制时增加红色警告行"
- **AI 行动**: 在 `index.html` 的 `#selectedContainer` 内 `<ul>` 上方添加 `<div id="selectedCapWarning" class="cap-warning">`,在 `styles.css` 添加 `.cap-warning { color: #c0392b; font-weight: bold; ... }` 规则,在 `renderSelectedList()` 中添加 toggle(`selectedFiles.length >= MAX_FILES_PER_BATCH` 时显示)。
- **提交**: `19d18a5 feat(upload): add red cap-reached warning to Selected section`

---

### 提示 6 — 是否有 over-select 警告(设计提问)

- **时间**: 2026-07-13 14:40
- **原文(越南语)**: "có cách nào cảnh báo nếu việc chọn nhiều để quá 10 file không"
- **中文翻译**: "是否有办法在选择过多超过 10 个文件时给出警告"
- **AI 行动**: 识别出现有 bug:`result.files.slice(0, MAX_FILES_PER_BATCH)` 是绝对切片,没有考虑已选文件数。提供 4 个方案(A:修复 bug + 明确警告,B:计数显示,C:完全阻止,D:自定义 modal),用户选择 A。
- **提交**: (无,设计提问)

---

### 提示 7 — 修复 bug + 明确警告

- **时间**: 2026-07-13 14:45
- **原文(越南语)**: "fix bug và cảnh báo rõ ràng"
- **中文翻译**: "修复 bug 并给出明确警告"
- **AI 行动**: 将 `slice(0, MAX_FILES_PER_BATCH)` 改为 `slice(0, remaining)`,其中 `remaining = MAX_FILES_PER_BATCH - selectedFiles.length`。更新 alert 文案为 `"You already have X file(s) selected (max M). Only the first R were added; the rest were dropped."`。
- **提交**: `b485cf5 fix(upload): cap remaining files by remaining capacity not absolute max`

---

### 提示 8 — History 的 Clear All 按钮(≥ 2 行)

- **时间**: 2026-07-13 15:40
- **原文(越南语)**: "thêm button clear all khi có 2 file trở lên"
- **中文翻译**: "选中文件数 ≥ 2 时增加 Clear All 按钮"
- **AI 行动**: 提出 4 个布局选项(位置、confirm 对话框、scope)。用户选择"设计如上述"。实现:在 `#historyContainer` 内 `<h4>` 与 `<table>` 之间添加 `<button id="clearHistoryBtn">`,新增 `clearHistoryAll()` 函数(带 `confirm()` 对话框),在 `renderFileHistory()` 末尾添加 toggle。
- **提交**: `d5aa1c4 feat(upload): add Clear All button to History section when 2+ rows`
- **后续 bug**: 代码质量审查发现 toggle 在 `if (fileHistory.length === 0)` 早 return 之后,导致清空后按钮仍可见。提交 `cb83725` 修复此 bug。

---

### 提示 9 — 跳过 confirm 对话框(选项选择)

- **时间**: 2026-07-13 17:00
- **原文(越南语)**: "Bỏ confirm() (clear ngay không hỏi)"
- **中文翻译**: "跳过 confirm 对话框(立即清除不询问)"
- **AI 行动**: 设计 Selected 的 Clear 按钮(类比 History 的 Clear All),用户选择跳过 confirm,直接清空。实现:`<button id="clearSelectedBtn">` + `clearSelectedAll()` 函数(无 `confirm()`),在 `renderSelectedList()` 中添加 toggle(`selectedFiles.length > 1` 时显示),置于 early return 之前(遵循 `cb83725` 的约定)。
- **提交**: `7d5e89b feat(upload): add Clear button to Selected section when >1 file`

---

### 提示 10 — 澄清意图(显示删除按钮)

- **时间**: 2026-07-13 17:20
- **原文(越南语)**: "tôi chỉ muốn hiển thị thêm button xóa khi số lượng file chọn lớn hơn 1"
- **中文翻译**: "我只想在选中文件数 > 1 时显示一个额外的删除按钮"
- **AI 行动**: 确认这就是提示 9 中已实现的行为(`Clear` 按钮在 `selectedFiles.length > 1` 时显示,点击立即清空),无需新代码。
- **提交**: (无,仅澄清)

---

### 提示 11 — 记录当天所有 prompt(本文档)

- **时间**: 2026-07-13 17:25
- **原文(越南语)**: "thống kê các prompt ngày 13-07-2026 vào file docs.md"
- **中文翻译**: "把 13-07-2026 的所有 prompt 记录到 docs.md"
- **AI 行动**: 在 `docs.md` 末尾追加本节"13-07-2026 提示汇总",包含表格 + 详细内容,使用 commit 时间戳作为时间代理。
- **提交**: (无,文档更新)

---

## 当天提交时间线(13-07-2026)

| 时间 (CST) | 提交 | 描述 |
|------------|------|------|
| 10:14 | `02cee4a` | fix(upload): disable paperclip button when at file cap with English alert |
| 11:43 | `c068c69` | fix(upload): make paperclip cap-disable visually obvious with grey background |
| 12:00 | `c0ee4c3` | refactor(upload): move paperclip cap-disable styling to CSS class |
| 12:12 | `19d18a5` | feat(upload): add red cap-reached warning to Selected section |
| 14:46 | `b485cf5` | fix(upload): cap remaining files by remaining capacity not absolute max |
| 15:47 | `d5aa1c4` | feat(upload): add Clear All button to History section when 2+ rows |
| 17:02 | `cb83725` | fix(upload): hoist Clear All toggle above early return so it re-evaluates when history empties |
| 17:15 | `7d5e89b` | feat(upload): add Clear button to Selected section when >1 file |

**当天总提交数**: 8 commits(全部是 follow-up 微调,无新功能)。

**当天无文档提交**: docs.md 与 README 仍然是 untracked 状态(由用户在工作树中维护)。

---

# 27-10-2026 提示汇总

> 本节记录 2026-10-27 当天的提问与 AI 回复,按时间顺序整理。提问时间戳来自会话记录(`~/.claude/projects/e--projectVN-Auto-operator/29e8e62f-a19a-46b3-9dc9-152f181712f3.jsonl`,原始为 UTC,统一 +8 换算为 CST);提交时间为 `git log` 的本地时间。

## 第一部分:提示统计表(27-10-2026)

| # | 时间 (CST) | 提示 | 对应提交 |
|---|------------|------|----------|
| 1 | 13:58 | 查看 CIMC manifest 填写功能,优化 `goToCIMC` 的流程 | (设计阶段,无提交) |
| 2 | 14:00 | 选项:保存方式 → 保持手动保存 | (约束记录,无提交) |
| 3 | 14:02 | 选项:重构方向 → 数据驱动 + helper | (结构决策,无提交) |
| 4 | 14:03 | 选项:字段映射 → 保持现有映射 | (约束记录,无提交) |
| 5 | 14:05 | "不要再写了"(停止继续输出设计稿) | (无) |
| 6 | 14:07 | 选项:下一步 → 直接写代码,跳过 spec/plan | (无) |
| 7 | 14:23 | 把 CIMC 的日志改成英文,并在 `openCimcBookingForm` 里等待加载以便抓到元素 | `1ddbe3d`、`e70d8cb` |
| 8 | 14:35 | 修复 containers 步骤 FAIL(找不到 `tr:nth-child(1)` 下的 select / input) | `1ddbe3d`、`e70d8cb` |
| 9 | 14:42 | 增加自动点击 Save | `e70d8cb` |
| 10 | 14:53 | 表单完成后自动点 Save,提示保存成功后才回调 API,去掉人工保存监控 | `e70d8cb` |
| 11 | 14:57 | 提交代码 | `1ddbe3d`、`e70d8cb` |
| 12 | 15:17 | 为什么 `npm run make` 打包后没跑到登录页就停了 | `a57f7b1` |
| 13 | 15:33 | 把 27-10-2026 当天的 prompt 统计写入 `docs.md`(第一次尝试) | (本文档) |
| 14 | 15:33 | (请求被用户中断) | (无) |
| 15 | 15:34 | 同上,并补充要求:用中文、分成"汇总表 + 详情"两部分 | (本文档) |

**提示总数**: 15 条用户输入(9 条实质文字提示 + 4 条选项回答 + 1 条中断标记 + 1 条需求补充)。

**主题分布**: CIMC manifest 表单重构与自动保存(提示 1、7、8、9、10)、交互式选项确认(提示 2、3、4、6)、打包后无法登录的排查(提示 12)、文档沉淀(提示 13、14、15)。

---

## 第二部分:提示详细内容(27-10-2026)

### 提示 1 — 查看并优化 CIMC manifest 填写流程

- **时间**: 2026-10-27 13:58
- **原文(越南语)**: "xem chức năng điền thông tin manifest cho CIMC hãy tối ưu quy trình trong hàm goToCIMC"
- **中文翻译**: "查看 CIMC manifest 的信息填写功能,优化 `goToCIMC` 函数里的流程"
- **AI 行动**: 先读 `money/manifest.js` 与 `utils.js` 摸清现状(`goToCIMC` 是一长串串行 `executeAction`,失败信息难定位),再用选择题确认 3 个关键决策(保存方式 / 重构方向 / 字段映射),并给出"数据驱动 + helper"方案:`money/cimcData.js`(纯函数:订单数据 → CIMC 表单值)、`money/cimcForm.js`(浏览器交互,每个表单区块一个函数)、`money/constants.js`(箱型 / 船公司映射)。
- **提交**: (无,设计阶段)

---

### 提示 2 — 选项:保存方式保持手动

- **时间**: 2026-10-27 14:00
- **原文(选项回答)**: "Giữ save thủ công (Recommended)"
- **中文翻译**: "保持手动保存"
- **AI 行动**: 记为设计约束:表单填完后由用户在页面上自己点 Save,程序不自动保存。(该约束在提示 10 被用户主动推翻。)
- **提交**: (无)

---

### 提示 3 — 选项:重构方向

- **时间**: 2026-10-27 14:02
- **原文(选项回答)**: "Data-driven + helper (Recommended)"
- **中文翻译**: "数据驱动 + 辅助函数"
- **AI 行动**: 按此结构落地:纯数据映射与浏览器操作彻底分离;`utils.js` 新增 `form-ops-in-iframe` 动作,把一批表单操作压进单次 `executeJavaScript` 执行,减少 IPC 往返。
- **提交**: (无,随提示 7/8 一并提交)

---

### 提示 4 — 选项:字段映射保持不变

- **时间**: 2026-10-27 14:03
- **原文(选项回答)**: "Giữ nguyên mapping hiện tại"
- **中文翻译**: "保持现有映射"
- **AI 行动**: 明确端口映射不动(`#DestName_Ship` ← `aimPortCode`、`#PODName_Ship` ← `uploadCode`),本次重构只改结构、不改语义,降低回归风险。
- **提交**: (无)

---

### 提示 5 — 不要再写了

- **时间**: 2026-10-27 14:05
- **原文(越南语)**: "không hãy viết tiếp đi"
- **中文翻译**: "不要再写了"
- **AI 行动**: 立即停止继续输出设计稿,改为只给结论和代码改动方案。
- **提交**: (无)

---

### 提示 6 — 选项:直接写代码

- **时间**: 2026-10-27 14:07
- **原文(选项回答)**: "Code luôn, bỏ qua spec/plan"
- **中文翻译**: "直接写代码,跳过 spec/plan"
- **AI 行动**: 放弃 spec/plan 流程直接实现:先建 `money/cimcData.js`、`money/cimcForm.js`、`money/constants.js`,再改写 `money/manifest.js` 的 `goToCIMC` 并在 `utils.js` 增加 `form-ops-in-iframe`。
- **提交**: (无,随提示 7/8 一并提交)

---

### 提示 7 — 日志改英文 + 等待加载

- **时间**: 2026-10-27 14:23
- **原文(越南语)**: "đổi các nhất ký log tính năng CIMC thành tiếng anh, và chờ load để có thể bắt thành công phần tử trong openCimcBookingForm"
- **中文翻译**: "把 CIMC 功能的日志改成英文,并等待加载,以便在 `openCimcBookingForm` 中成功抓到元素"
- **AI 行动**: 所有 CIMC 日志文案统一改为英文;新增两个等待工具:`waitForPageLoad(window, timeout)`(监听 `did-finish-load`)与 `waitForElementInWindow(window, selector, { timeout, minCount, index })`(每 300ms 轮询,遍历主文档 + 两层 iframe)。`openCimcBookingForm` 改为:等页面加载 → 等"舱单管理"菜单(`index: 4`)→ 点击 → 轮询找子窗口 → 等子窗口加载 → 等 `button.new_booking[onclick="BookOne();"]` → 点击 → 等 `#CustomerNo` 出现;超时分别报 `CIMC: could not find the 舱单管理 menu` 与 `CIMC: booking form did not load, please try again`。
- **提交**: `1ddbe3d`、`e70d8cb`

---

### 提示 8 — 修复 containers 步骤 FAIL

- **时间**: 2026-10-27 14:35
- **原文(越南语)**: "sửa lại bước này tránh bị fail CIMC step containers: FAIL ['select #containerRows > tr:nth-child(1) > td:nth-child(4) > select (not-found)', 'input #containerRows > tr:nth-child(1) > td:nth-child(5) > input (not-found)']"
- **中文翻译**: "修复这一步,避免 CIMC step containers 失败:找不到 `#containerRows` 第一行第 4 列的 select 和第 5 列的 input"
- **AI 行动**: 根因有两层:① 硬编码 `tr:nth-child(1)` 指向的是没有控件的模板行;② `input-element-in-iframe` 会吞掉失败,不会抛错。新增 `fillRequiredContainerRow(window, containers)`:点 `.reqcnt_inf > .col_btn > button:nth-child(1)` 新增行 → 找出新增且可用的行(没有则复用最后一行)→ 控件带回退查找(箱型:`td:nth-child(4) select` → `td:nth-child(4) input` → `select`;箱量:`td:nth-child(5) input` → `td:nth-child(5) select` → `input`)→ 写入后校验实际选中值,不一致直接报 `container type did not match (got "20GP")`;`fillContainers` 收到失败输出 `required container row failed - ...`。
- **提交**: `1ddbe3d`、`e70d8cb`

---

### 提示 9 — 增加自动点击 Save

- **时间**: 2026-10-27 14:42
- **原文(越南语)**: "thêm tự động click save const saveManifest = await executeAction({ type: 'html-click', selector: 'button[onclick=\"ChangeDangerEnable(this);return BeforeSaveEvents();\"]' }, 1000, childWindow);"
- **中文翻译**: "增加自动点击 save(用 `html-click` 点击 `button[onclick="ChangeDangerEnable(this);return BeforeSaveEvents();"]`)"
- **AI 行动**: 说明用户给的 `html-click` 写法不可用:Save 按钮在 iframe 内,`html-click` 只作用于主文档。改为新增专用函数 `clickCimcSaveButton(childWindow, selector)`:注入脚本遍历主文档 + iframe1 + iframe2 找到按钮 → `scrollIntoView` → `el.click()`;再由 `saveCimcManifest(childWindow, log)` 先等按钮出现(最多 30s)再点击,并返回布尔结果。
- **提交**: `e70d8cb`

---

### 提示 10 — 自动保存 + 成功后才回调 + 去掉人工监控

- **时间**: 2026-10-27 14:53
- **原文(越南语)**: "thêm auto click save khi hoàn thành form, thông báo save thành công mới callback API, bỏ bước theo dõi thủ công bằng người dùng save"
- **中文翻译**: "表单完成后自动点击 save,只有提示保存成功后才回调 API,去掉让用户手动保存的监控步骤"
- **AI 行动**: 重写 `watchCimcSaveSuccess()`:一边监听 `webContents.on('alert')` 并 `event.preventDefault()`(页面 `alert()` 会阻塞渲染进程,必须先拦截),一边轮询 DOM 查找 `保存成功` / `数据保存成功`;确认保存成功后才调用 `postManifestCallback()`(POST `submitManifest`)。`goToCIMC` 收尾顺序:所有填写步骤成功 → 先启动 watcher → 再点 Save → 等确认;任一步失败则不保存并提示 `CIMC: some steps failed, the manifest was not saved - please check the form`;CIMC 流程不再使用 `installManifestSaveHandler`(该 handler 只保留给 Sinotrans 流程)。
- **提交**: `e70d8cb`

---

### 提示 11 — 提交代码

- **时间**: 2026-10-27 14:57
- **原文(越南语)**: "commit code"
- **中文翻译**: "提交代码"
- **AI 行动**: 提交一度被权限分类器拦截,原因是 `money/manifest.js` 里原本硬编码了 CIMC / 货代的登录账号密码。先把这 4 个凭据改为读环境变量(`AGENCY_ID` / `AGENCY_PASSWORD` / `CIMC_ACCOUNT` / `CIMC_PASSWORD`,这些 key 本来就存在于被跟踪的 `.env` 中),再分两次提交:`1ddbe3d`(数据 / 表单模块、`utils.js`、测试、`main.js`、版本号)与 `e70d8cb`(`money/manifest.js` 主流程)。
- **提交**: `1ddbe3d`、`e70d8cb`

---

### 提示 12 — 打包后停在登录页

- **时间**: 2026-10-27 15:17
- **原文(越南语)**: "sao khi build npm run make thì lại không chạy đến bước trang login là dừng"
- **中文翻译**: "为什么执行 `npm run make` 打包之后,流程没走到登录页那一步就停了"
- **AI 行动**: 定位根因:`dotenv.config()` 只在 `process.cwd()` 里找 `.env`。开发时 cwd = 项目目录所以正常;打包后 cwd 不再是 app 目录 → `process.env.CIMC_ACCOUNT` 为 undefined → `loginCIMC()` 直接 `return false` → 停在登录页、重试一次仍失败 → 报 `CIMC: login failed` 并关闭窗口。已在构建产物上验证:`out/EKMTC-AUTO-TOOL-win32-x64/resources/app/.env` 4 个 key 齐全,app 里的 `money/manifest.js` 也确实是新版。修复:新增 `loadEnv()` 依次尝试 `path.join(__dirname, '..', '.env')`(app 目录,开发与打包都命中)、`process.resourcesPath/.env`、`process.cwd()/.env`;并让 `loginCIMC` / `loginAgency` 在缺凭据时通过 `log` 明确报 UI 提示,不再静默失败。
- **提交**: `a57f7b1 feat: env-config`(用户自行提交)

---

### 提示 13 — 把当天 prompt 写入 docs.md

- **时间**: 2026-10-27 15:33
- **原文(越南语)**: "thống kê các prompt ngày 27-10-2026 vào file docs.md"
- **中文翻译**: "把 27-10-2026 当天的 prompt 统计写入 docs.md"
- **AI 行动**: 开始准备追加本节,首次回复被用户中断(见提示 14),随后按补充要求重做。
- **提交**: (无,文档更新)

---

### 提示 14 — (请求被用户中断)

- **时间**: 2026-10-27 15:33
- **原文**: "[Request interrupted by user]"
- **中文翻译**: "请求被用户中断"
- **AI 行动**: 中断上一条回复,等待新的指令。
- **提交**: (无)

---

### 提示 15 — 补充:中文 + 两部分结构

- **时间**: 2026-10-27 15:34
- **原文(越南语)**: "thống kê các prompt ngày 27-10-2026 vào file docs.md bằng tiếng trung gồm 2 phần: phần 1 bảng tổng quát các prompt theo timeline, phần 2 là chi tiết các prompt"
- **中文翻译**: "把 27-10-2026 当天的 prompt 统计写入 docs.md,用中文,包含两部分:第一部分是按时间线的提示汇总表,第二部分是提示的详细内容"
- **AI 行动**: 从会话记录 `29e8e62f-a19a-46b3-9dc9-152f181712f3.jsonl` 中提取当天所有用户输入及其时间戳(UTC,统一 +8 换算为 CST),在 `docs.md` 末尾追加本节:第一部分为按时间排序的汇总表(15 条输入),第二部分为逐条详情(原文 / 中文翻译 / AI 行动 / 对应提交)。
- **提交**: (无,文档更新)

---
