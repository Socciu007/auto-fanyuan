# 03-12-2026 提示汇总

> 本节记录 2026-12-03 当天的提问与 AI 回复,按时间顺序整理。提问时间戳来自会话记录(`~/.claude/projects/e--projectVN-Auto-operator/29e8e62f-a19a-46b3-9dc9-152f181712f3.jsonl`,原始为 UTC,统一 +8 换算为 CST);提交时间为 `git log` 的本地时间。

## 第一部分:提示统计表(03-12-2026)

| #   | 时间 (CST) | 提示                                             | 对应提交             |
| --- | ---------- | ------------------------------------------------ | -------------------- |
| 1   | 09:21      | 设置定时任务:每天按越南时间跑订舱                | `4db40fe`            |
| 2   | 09:25      | 不是每天 8 次,而是每天早上 8:00 跑一次           | `5a85fc6`            |
| 3   | 10:14      | 解析联系人信息时,电话号码必须多于 8 位数字才采用 | `bb4f480`            |
| 4   | 10:43      | `cinPattern` 也要识别 IEC(附印度地址示例)        | `44b1653`            |
| 5   | 10:45      | 补一个 FAX 的解析示例(TEL 与 FAX 同一行)         | `3ecbe4d`、`0375cde` |
| 6   | 11:57      | 提交代码                                         | `0375cde`            |
| 7   | 17:07      | 把 03-12-2026 当天的 prompt 统计写入 `docs.md`   | (本文档)             |

**提示总数**: 5 条用户输入(4 条需求提示 + 1 条提交指令)。

**主题分布**: 联系人信息解析规则的修正(提示 1、2、3)、代码提交与文档沉淀(提示 4、5)。

---

## 第二部分:提示详细内容(03-12-2026)

### 提示 1 — 设置每天按越南时间跑订舱的定时任务

- **时间**: 2026-12-14 09:21
- **提示内容**: "设置定时任务:每天按越南时间跑订舱,8 次。"
- **AI 行动**: `main.js` 里的订舱 cron 原本是 `'40,23 * * * *'`(每小时 2 次 = 48 次/天),且用的是机器本地时区。改为 `'23,40 7-10 * * *'` 并加 `timezone: 'Asia/Ho_Chi_Minh'`,先按"每天 8 次"实现;同时用 node-cron 自带的 TimeMatcher 逐分钟回放验证确实只触发 8 次(7:23、7:40、8:23、8:40、9:23、9:40、10:23、10:40)。
- **提交**: `4db40fe feat(booking): cron dat hang 8 lan/ngay theo gio Viet Nam`(用户另有提交 `3d62fa6 fix(booking): log booking`)

---

### 提示 2 — 改成每天早上 8:00 跑一次

- **时间**: 2026-12-14 09:25
- **提示内容**: "不是每天 8 次,而是每天早上 8:00 跑一次。"
- **AI 行动**: 纠正为 `'0 8 * * *'`,保留 `timezone: 'Asia/Ho_Chi_Minh'` → 每天 8:00(越南时间)触发一次;同样用 TimeMatcher 逐分钟回放验证:一天只触发 1 次,时间正好是 08:00。顺手把代码里的注释同步成"每天 8:00 跑一次"。
- **提交**: `5a85fc6 fix(booking): chay dat hang 1 lan/ngay luc 8:00 sang theo gio Viet Nam`

---

### 提示 3 — 电话号码必须多于 8 位数字

- **时间**: 2026-12-03 10:14
- **提示内容**: "解析电话的部分必须取多于 8 位数字的号码。"
- **AI 行动**: 在解析电话号码时加 `countDigits()` 校验:匹配出来但数字少于等于 8 位就丢弃。原因是旧正则 `(?:TEL|T|PHONE|P|PH|TELEPHONE)[:\s]*` 里的单字母 `T` / `P` 很容易误命中,例如地址行 `UNIT 12 T: 22` 会把 "12" 当成电话。实测:`TEL: 021-87654321`、`T: 138 0000 1111`、`PH: 0901234567` 正常保留;`TEL: 12345`、`UNIT 12 T: 22`、`P: 888` 被丢弃。
- **提交**: `bb4f480 fix(si): chi lay so dien thoai khi co hon 8 chu so`

---

### 提示 4 — cinPattern 也要识别 IEC

- **时间**: 2026-12-03 10:43
- **提示内容**: "`cinPattern` 也要加上 IEC,例如地址:`49, ASIATIC ARCADE, POKHRAN ROAD NO.1, VARTAK / NAGAR, THANE WEST - 400606, MUMBAI, INDIA. / GSTIN :27AALCA2962P1Z1 / PAN: AALCA2962P IEC: 0313024332 *`"
- **AI 行动**: 印度地址里 IEC(10 位)经常和 PAN 写在同一行,原来的 `/(?:CIN...)/` 抓不到。改成 `/(?:CIN|IEC)\s*(?:NO\.?|NUMBER)?[:\s]*([A-Z0-9]{10})/i`,取到 `0313024332`(不含行尾的 ` *`),填入 form 的 `#iecNo`;同时 PAN 仍取到 `AALCA2962P`,邮编取到 `400606`。
- **提交**: `44b1653 feat(si): nhan dang IEC cung kieu voi CIN trong formatContact`

---

### 提示 5 — 补一个 FAX 的解析示例

- **时间**: 2026-12-03 10:45
- **提示内容**: "补一个 FAX 的解析示例:`BOWANG INDUSTRIAL DEVELOPMENT ZONE / MAANSHAN, ANHUI ,CHINA / TEL: 86-555-6760666 | FAX: 86-555-6767077`"
- **AI 行动**: 把地址解析逻辑从 `submitSI.js` 抽成纯函数模块 `money/contactParser.js`(`parseContactLines`),这样才能写测试(原来 `submitSI.js` 依赖 electron,无法在 node 里直接加载)。同时补 3 条规则:① fax 同样要求多于 8 位数字;② tel/fax 去掉末尾分隔符(含 `/`);③ tel 不取与 IEC 相同的值,避免 IEC 落进电话框。新增 `tests/money/contactParser.test.js`,覆盖该示例(`tel = 86-555-6760666`、`fax = 86-555-6767077`)、印度 IEC 示例、误命中的短号码、多种电话/邮箱写法、空地址。该示例原本就能解析出来,但没有测试保护,容易在后续改动中回退。
- **提交**: `3ecbe4d refactor(si): tach phan tach dia chi ra money/contactParser.js + them test`;把 fax 真正填进表单见 `0375cde`

---

### 提示 6 — 提交代码

- **时间**: 2026-12-03 11:57
- **提示内容**: "commit code"
- **AI 行动**: 提交 `money/contactParser.js`、`service.js`、`submitSI.js`(`0375cde`):给 form 补 3 个 fax 输入框(`#actShprCstFaxNo`、`#cneCstFaxNo`、`#ntifCstFaxNo`,邮编框挪到分组末尾以对齐页面顺序)、恢复"确认 → 自动 Save → 弹窗确认 → `changeStatus({ tdstatus: 1 })` → 关窗口"的流程、B/L Body 的"+"按钮换成精确选择器、清掉 `service.js` 里多余的 console.log。`docs.md` 按之前的要求不提交。
- **提交**: `0375cde feat(si): them o fax vao form, khoi lai luong Save + changeStatus`

---

### 提示 7 — 把当天 prompt 写入 docs.md

- **时间**: 2026-12-03 17:07
- **提示内容**: "把 03-12-2026 当天的 prompt 统计写入 `docs.md`"
- **AI 行动**: 从会话记录 `29e8e62f-a19a-46b3-9dc9-152f181712f3.jsonl` 中提取当天 5 条用户输入及时间戳(UTC 统一 +8 换算为 CST),在 `docs.md` 末尾追加本节:第一部分为按时间线的汇总表,第二部分为逐条详情(提示内容 / AI 行动 / 对应提交),末尾附当天提交时间线。
- **提交**: (无,文档更新)

---
