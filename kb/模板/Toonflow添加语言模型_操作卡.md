# Toonflow 添加语言模型 · 历史操作卡（2026-12-13，内部文本模型）

> 2026-12-13｜为什么必须手动加、加什么、加完怎么验
> **2026-12-17 状态：只作内部对话/文本供应商配置的历史排查参考，不是现行开箱步骤，更不代表任何影像云端生成通道获准。** 主产线 = ComfyUI 本地生成 + Toonflow 编排，云端影像默认关闭，只有本地撑不住且用户当轮明确点名具体模型才一次例外；配置文本模型只给 Toonflow 内部 Agent/技能用，不等同于生成授权。模型 id 与账号下发内容以当时实时设置页/接口为准。**本卡里的明文密钥已脱敏，禁止找回旧值或再把任何真实 API Key、token 抄进公用库/日志；需要配置时由用户在界面输入并从本机安全存储读取。**

---

## 一、先说清楚为什么我改文件不生效

Toonflow 有两条模型来源：

| 来源 | 存在哪 | 谁覆盖谁 |
|---|---|---|
| **账户通道**（`/api/channel/provider/getSource`） | 服务端按你的账号下发 | **启动时覆盖本地** |
| **自定义供应商**（`customProviders`） | `settings.json` | 被上面覆盖 |

我查了接口返回值，你的账号下发的 `language` 只有一条：

```js
{ id: "Toonflow", models: [{ id: "deepseek-v4.1-flash", label: "deepseek-v4.1-flash" }] }
```

**所以聊天框永远只显示这一个。** 我写进 `settings.json` 的 3 组 provider 配置是对的（`settings/get` 能读到），但缺 Toonflow 认的「安装回执」，被账户通道盖掉了。

**界面添加能成，是因为它走 `/api/providers/...` 完整流程，会写安装标记。**

---

## 二、操作步骤（30 秒）

界面路径：**设置 → 语言模型 → 添加供应商**

照下面填三组（可以只加第一组，够用）：

### 第 1 组 · 火山方舟（10 个模型，主力）

```
名称    : 火山方舟
API 地址: https://ark.cn-beijing.volces.com/api/v3
API Key : <ARK_API_KEY_REDACTED>
协议    : openai-completions
```

填完点 **「获取模型列表」**，能自动拉到全部模型。如果拉不到，手动填这 10 个 id：

```
deepseek-v4-1-flash-261017            DeepSeek-V4.1-Flash
deepseek-v4-1-flash-economy-261017    DeepSeek-V4.1-Flash经济版
glm-5-3-flash-260828                  GLM-5.3-Flash
doubao-seed-2-1-lite-260915           Doubao-Seed-2.1-lite
doubao-seed-2-0-mini-260428           Doubao-Seed-2.0-mini
doubao-seed-2-0-lite-260428           Doubao-Seed-2.0-lite
glm-5-4-261123                        GLM-5.4
kimi-k3-1-pro-261024                  Kimi-K3.1-Pro
deepseek-v4-flash-ga-260731           DeepSeek-V4-Flash正式版
glm-5-2-260617                        GLM-5.2
```

### 第 2 组 · Xing4.1（可选）

```
名称    : Xing4.1
API 地址: https://api-maas.teleai.com.cn/v1
API Key : <API_KEY_REDACTED>
协议    : openai-completions
模型 id : Xing4.1-Preview
```

### 第 3 组 · FreeLLMAPI（可选，需本地代理在跑）

```
名称    : FreeLLMAPI
API 地址: http://127.0.0.1:31415/v1
API Key : <KEY_REDACTED>
协议    : openai-completions
模型 id : auto
```

⚠️ 这组要求 `127.0.0.1:31415` 有服务在跑，否则调用失败。

---

## 三、加完怎么验

1. **设置 → 语言模型**，应能看到刚加的供应商卡片和模型数
2. **回到聊天框**，点模型下拉，应该出现「火山方舟」分组
3. 选一个模型发一句话，能收到回复才算通

---

## 四、如果界面添加也失败

### 症状 1：弹窗报 400 / Request failed

截图里那串 `Request failed with status code 400` 说明 Toonflow 前后端通信有问题。可能原因：
- 后端在反复重启（我观察到 REST 端口从 57478 漂到 62591）
- 账户登录态异常

**处理**：完全退出 Toonflow（任务管理器结束 `bun.exe` / `launcher.exe` / `startupLauncher.exe` 三个进程），再启动，然后立刻去加。

### 症状 2：加完聊天框还是不显示

按 `Ctrl+R` 刷新页面。前端配置是页面级缓存（代码里有 `if(R)return` 只加载一次），重启后端不会让前端重新读。

### 症状 3：想让账户通道不再覆盖

退出登录。但你现在退不出（400），所以先解决 400。

---

## 五、我的配置备份还在

`settings.json` 里我写的那 3 组还在（`volcengineArk` / `xing41` / `freellmapi`，共 12 模型），备份在：

```
G:\Program Files (x86)\toonflow\stable\data\settings.json.bak_20261213_before_customproviders
```

界面加成功后，你可以留着不管（会被覆盖），也可以手动清掉避免混淆。

---

## 六、一条经验（写进规范）

**Toonflow 第三方语言模型必须界面添加，不能改 settings.json。**
账户通道（`getSource`）每次启动会覆盖本地 `customProviders`，手写的配置缺安装回执，前端聊天框不认。
