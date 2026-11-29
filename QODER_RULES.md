# QODER_RULES.md — 本项目强制开发与 Git 规范

本项目为 2026 Qoder 高校创造力大赛（Hack4Good 赛道）作品：住房公积金退休销户提取政策咨询对话式智能体。
所有参与开发的人与 AI 助手必须遵守以下规则。

## 一、政策事实纪律（最高优先级）

1. **严禁编造**政策条文、办理时限、金额数字、材料清单。所有政策事实必须来源于 `shared/policyKnowledge.ts` 结构化官方知识库，并在回答与界面中给出出处（政策名称 + 条款号 + 来源链接）。
2. 知识库扩充只允许使用赛题指定的公开官方来源：国家法律法规数据库（flk.npc.gov.cn）、中国政府网（gov.cn）、住房和城乡建设部（mohurd.gov.cn）、各城市住房公积金管理中心官网。逐条注明文件名称、条款与来源 URL；不得使用需登录、付费或来源不明的内容。
3. 必须区分「有明确规定」与「未查到规定」。知识库没有的内容，明确说未查到并指引官方渠道，不得推测或含糊其辞。
4. 城市级差异（材料、线上渠道、到账时间等）一律说明以缴存城市公积金中心现行办事指南为准。

## 二、隐私与合规

1. **不采集、不存储**用户真实身份证号、银行账号、公积金账号等个人账户信息；会话数据仅保存对话文本与业务条件槽位。
2. 用户主动透露敏感信息时，提醒其注意隐私保护。
3. 识别收费代办、包过承诺类诉求，明确官方渠道免费办理并给出自助路径。

## 三、密钥安全

1. `DASHSCOPE_API_KEY` 只允许存在于 `.env.local`（本地）与 Qoder Sites 应用 Secret（线上，名称 `DASHSCOPE_API_KEY`）。
2. `.env.local` **绝对禁止**提交到 Git、出现在回复/日志/报错信息/前端产物中。任何输出不得打印 Key 明文。
3. 前端永远不接触 Key；模型调用只发生在 `api/` Server Function 内。

## 四、工程质量门禁

1. 每次修改完成后必须运行 `npm run build`（含 `tsc --noEmit` 类型检查），确认 **0 报错** 才算完成。
2. 每次 `git commit` 前必须确认 `.env.local` 未被 Git 跟踪：`git status` 与暂存区中不得出现 `.env.local`（可用 `git check-ignore .env.local` 验证）。
3. 后端处理器保持运行时无关（标准 `Request`/`Response`/`fetch`），相对导入必须带 `.ts` 扩展名，仅使用可擦除 TS 语法（`erasableSyntaxOnly`），以同时兼容本地 Node 联调与 Qoder Sites Deno Edge 运行时。
4. 浏览器只调用同源接口：本地 `/api/*`（Vite 代理），线上 `/functions/v1/app/api/*`；Function 内必须做路径归一化与 404/405 处理。

## 五、Git 规范

1. 分支：`main` 为稳定留底分支；功能开发在 `feat/*` 分支进行，验证通过后 `git merge --no-ff` 合回 `main` 并按阶段打标签（如 `v0.1-init-llm`）。
2. 提交信息使用 Conventional Commits（`feat:` / `fix:` / `chore:` / `docs:` / `test:`）。
3. 提交只包含与本次变更相关的文件；禁止 `git add -A` 式盲加，防止误提交密钥或产物（`dist/`、`node_modules/` 已被忽略）。