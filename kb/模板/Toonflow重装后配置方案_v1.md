# Toonflow 重装后配置方案（2026-12-13 历史记录，不是现行执行清单）

> **只读留档，请勿照抄执行。** 下面的 5 个 provider、29 个技能、63 插件安装、固定端口 10588 等均为 2026-12-13 当时状态。2026-12-17 主产线复核为 ComfyUI + Toonflow，现行 `data\providers` 7 个文件（含 H3RefLock、QwenLock 等）、skills 28 个、plugins 仅实见两个数字人插件；这里的旧备份不含后来新增文件，**旧备份不是恢复标准，覆盖现行 data 会丢新接入**。现行实况见 `短剧知识库（自动更新，不断学习）\07` 第七节，若确需恢复：先向用户说明范围与风险，备份当前配置，仅对确认项冷改，再做最小探针。本文只保留排障经验（字段类型、验真而非提交、缺凭据工具禁用、端口不可写死）。
> 历史备份（仅溯源）：`F:\短剧\_工具\_toonflow_backup_20261213_2327\`（62MB），不要直接整包回灌。

---

## 零、重装前必须保留的东西（已备份，别删）

| 项 | 备份位置 | 内容 |
|---|---|---|
| `settings.json` | `_toonflow_backup_20261213_2327\settings.json` | 账号 token、3 组文本供应商、媒体配置 |
| `providers\` | 同上 | 5 个 .ts：H3 / Qwen / TTS / LTX / toonflow |
| `skills\` | 同上 | 29 个技能 |
| `tools\` | 同上 | 28 个工具 |
| `nodes\` | 同上 | 节点插件 |

**另外两个源头的备份**（更可靠，重装后从这里恢复）：
- `F:\短剧\_插件技能\toonflow内置_应用本体备份\providers\` —— 6 个 provider 源码
- `F:\短剧\_插件技能\媒体提供商插件\` —— 4 个本地 provider 源码

---

## 一、重装后按这个顺序配（一步都不能跳）

### 第 1 步：先启动一次，让 Toonflow 生成默认配置

**必须做**。不启动就没有 `settings.json`，直接拷文件会被覆盖。

```
启动 → 等界面出现 → 完全退出（结束 bun/launcher/startupLauncher）
```

### 第 2 步：恢复 settings.json 里的文本供应商

**关键：不要整个文件覆盖，只合并 customProviders。**

原因：重装后 `toonflowAccount.token` 是新的，整个覆盖会把新登录态冲掉。

做法：
1. 读新生成的 `settings.json`（拿到新 token 和合法字段结构）
2. 从备份里取 `customProviders` 的三个对象
3. **修正字段类型**（这是上次踩的坑）：
   - `headers`: `{}` 对象，**不是 `[]`**
   - `maxRequestImageBytes`: 数字 `5242880`，**不是 null**
   - `maxRequestBytes`: 数字 `10485760`，**不是 null**
4. PUT `/api/settings/save` 写回

### 第 3 步：灌 4 个本地媒体供应商

用 MCP `appOperation → addMediaProvider`，传 TS 源码全文：

```
localComfyQwen.ts    → 出图（1 模型）
localComfyH3.ts      → 出视频（6 模型，六模式）
localComfyTTS.ts     → 配音（63 音色）
localComfyLTX25.ts   → 试错（4 模型）
```

源码取自 `F:\短剧\_插件技能\toonflow内置_应用本体备份\providers\`。

### 第 4 步：装插件（63 个）

`installMarketPlugin` 按 id 装。**判断成功的正确方法**：
- ❌ 不能用 `installable`（恒 true）
- ✅ 用 `listNodes` / `listTools` / `listSkills` 查实际列表
- ✅ 安装接口返回「已安装版本 X，不高于现有版本」= **已装，不是失败**

### 第 5 步：★ 扫一遍必填配置，缺的立刻禁用

**这是上次最大的坑。** 必填 config 没填的工具会在每个新对话刷红色报错，
更严重的是会让 `getAppState` 的 target 解析走兜底旧路径，导致所有写操作 `ENOENT`。

做法：`listTools` 逐个查 `configRules`，凡是 `validate.required: true` 但 `config` 为空的，全部 `setToolEnabled false`。

已知必须禁用的：
```
volcengineMediaErase（火山视频擦除）—— 缺 apiKey
```

其他待扫。

### 第 6 步：验证

| 检查 | 标准 |
|---|---|
| 新对话报错 | 无红色报错 |
| `getAppState` | `pluginError` 为空，`directory` 有值 |
| 语言模型 | 设置页和聊天框下拉都能看到火山方舟 |
| 媒体供应商 | 5 个（4 本地 + 1 官方） |
| 插件 | 节点 30 / 工具 26 / 技能 28 左右 |
| 工作区 | 能打开 `F:\短剧\新婚本不熟，怎么说缠上就缠上？` |

---

## 二、这次不再犯的三个错

### 错 1：手写 JSON 字段类型

上次把 `headers` 写成 `[]`、两个 max 写成 `null`，导致**整个 settings 保存接口 400**，
连带删除/添加/退出登录全部失灵。

**规矩：改配置前先 GET 读一遍合法结构，照抄字段类型，不猜。**

### 错 2：用错成功判据

上次两次误判——
- 第一次把「正在执行另一条控制命令」当成功（实际全失败）
- 第二次用 `installable` 判断（恒 true，无意义）

**规矩：以实际列表（listNodes/listTools/listSkills）为准。**

### 错 3：留着缺必填配置的工具

火山擦除缺 apiKey，每开新对话刷报错，还把工作区解析带崩。

**规矩：没有凭据的工具直接禁用，不留着。**

---

## 三、接口备忘（已验证）

```
MCP 端点     : http://127.0.0.1:10588/mcp   （端口固定，裸 GET 401 正常）
REST API     : 端口随机，每次启动都变
               查法：Get-NetTCPConnection 过滤 bun PID，逐个试 /api/settings/get
读设置       : GET /api/settings/get
               头：x-toonflow-workspace: 1 + Origin + Referer（缺 Origin 返 403）
写设置       : PUT /api/settings/save   body: {"settings": {...}}
客户端脚本   : F:\短剧\_工具\mcp.py
```

**改配置固定顺序**：停 bun/launcher/startupLauncher → 改文件 → startupLauncher 单实例启动。

---

## 四、重装后的坑位提醒

1. **Toonflow 工作区必须手动打开一个项目**，否则 `getAppState` 的 directory 是 null，写操作会撞旧路径
2. **前端配置是页面级缓存**（代码 `if(R)return`），改完要 `Ctrl+R` 刷新
3. **账户通道会覆盖 customProviders**（`/api/channel/provider/getSource` 按账号下发）
   —— 但实测手机号登录后，界面添加的 provider 能保留
4. **REST 端口每次都变**，脚本里不要写死

---

## 五、现在等你一句话

你说「重装」——**是已经装了，还是要我帮你装？**

- 如果**已装好**：我按上面 6 步一步步配，每步验完再进下一步
- 如果**还没装**：先备份（已完成），你装完叫我

我不会在未确认状态的情况下动任何文件。
