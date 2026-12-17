# Toonflow 环境实况 v2（2026-12-13 重建历史快照）

> **状态：历史参考，不是 2026-12-17 现行安装清单。** 2026-12-17 按主产线 ComfyUI + Toonflow 复核：`data\providers` 实点 7 个文件（新增 H3RefLock、QwenLock 等后续文件）、`data\skills` 28 个、`data\plugins` 只有 `digitalHuman` 与 `digitalHumanNode`；下文的文本供应商数/插件 84 项/工具节点列表是旧快照，不能当现装证明。现行家底看 `短剧知识库（自动更新，不断学习）\07_生成通道与本地家底.md` 第七节，开工用实时 MCP schema 与磁盘目录核对。
> 2026-12-13 Toonflow 重装时曾记录如下配置；保留供回溯旧工程，不用于反向覆盖现行安装。

## 一、媒体供应商（5 个）

| id | 标签 | 模型数 | 类型 |
|---|---|---|---|
| `localComfyH3` | 本地 ComfyUI · MiniMax H3 | 6 | video×6 |
| `localComfyLTX25` | 本地 ComfyUI · LTX-2.5 | 4 | video×4 |
| `localComfyQwen` | 本地 ComfyUI · Qwen-Image  | 1 | image×1 |
| `localComfyTTS` | 本地 ComfyUI · IndexTTS 音色 | 63 | audio×63 |
| `toonflow` | Toonflow | 19 | image×7, video×10, audio×2 |

### H3 六模式（localComfyH3）

- `h3_t2v` — H3 文生视频
- `h3_i2v` — H3 单图生视频
- `h3_flf2v` — H3 首尾帧生视频
- `h3_multiAnchor` — H3 多图锚定生视频（最多 4 张）
- `h3_ref2v` — H3 白模驱动生视频（最多 9 图 + 3 视频参考；这些是数量上限，不是必须挂满）
- `h3_full_ref` — H3 全参参考生视频（最多 9 图 + 3 音频 · 可复刻音色说台词；图、音频均按需选用，不是凑满）

## 二、文本供应商（customProviders，3 个 / 12 模型）

| id | 端点 | 模型 |
|---|---|---|
| `volcengineArk` | https://ark.cn-beijing.volces.com/api/v3 | DeepSeek-V4.1-Flash / 经济版、GLM-5.3-Flash / 5.4 / 5.2、Doubao-Seed-2.1-lite / 2.0-mini / 2.0-lite、Kimi-K3.1-Pro、DeepSeek-V4-Flash正式版 |
| `xing41` | https://api-maas.teleai.com.cn/v1 | Xing4.1-Preview |
| `freellmapi` | http://127.0.0.1:31415/v1 | auto（需本地代理在跑） |

配置位置：`G://Program Files (x86)\toonflow\stable\data\settings.json` → `settings.customProviders`

## 三、已装插件（84 项，全部启用）

### 节点 30 个

| 名称 | 版本 |
|---|---|
| `audioGenerationNode` | 2.0.0 |
| `audioNode` | 2.0.0 |
| `batchConnect` | 1.6.3 |
| `batchDownload` | 1.4.0 |
| `batchGenerateNode` | 1.3.0 |
| `batchRun` | 1.2.3 |
| `characterStylingNode` | 1.7.1 |
| `comfyuiNode` | 0.12.12 |
| `depthCaptureNode` | 1.0.8 |
| `director3dNode` | 2.0.1 |
| `faceShieldNode` | 1.4.0 |
| `frameAnalysisNode` | 1.3.0 |
| `imageGenerationNode` | 2.0.0 |
| `imageNode` | 2.0.0 |
| `jinmingAudioNode` | 1.1.5 |
| `jinmingImageNode` | 1.1.5 |
| `jinmingVideoNode` | 1.1.5 |
| `mediaHistoryNode` | 1.2.3 |
| `modelscopeBalance` | 1.3.0 |
| `shanmaoBatchGenerate` | 1.0.11 |
| `shanmaoMergeExport` | 1.3.4 |
| `stickyNote` | 1.3.2 |
| `textNode` | 2.0.0 |
| `textSplit` | 1.3.3 |
| `trumanMap` | 0.16.47 |
| `videoGenerationNode` | 2.0.0 |
| `videoNode` | 2.0.0 |
| `videoSequenceRunner` | 1.1.0 |
| `videoTailReference` | 1.0.0 |
| `webEpisodeEditorProNode` | 0.2.87 |

### 工具 26 个

`apipathPublicMedia`, `askUser`, `assetOperator`, `browser`, `canvas`, `comfyuiRunner`, `deleteTool`, `directorLens`, `faceShield`, `ffmpeg`, `freeChatConnect`, `novelToTxt`, `pluginDeveloper`, `sandbox`, `shotCostLedger`, `shotReview`, `skillOperator`, `tmpfilesCurlPublisher`, `trumanMap`, `videoComposer`, `videoUpscale`, `volcengineMediaErase`, `webFetch`, `webSearch`, `workbuddyConnect`, `workspace`

### 技能 28 个

`animal-pawnshop-marketing`, `canvas`, `cinematic-director-zh`, `djzs`, `drama-script-review`, `fuyaoai-vip`, `h3-duanju-director`, `h3-prompt-writing`, `impact-frame-studio`, `koc-video`, `leos-six-department-directing-team-skill-v1`, `manju-laoli-skill`, `minimax-h3-prompt-optimizer`, `minimax-h3-storyboard-template`, `muse-first-frame-lock-qa`, `nggaigc`, `script-writing-studio`, `sd-asset-engine`, `sd-feed-engine`, `sd-qc-engine`, `sd-script-engine`, `sd-storyboard-engine`, `shejian-food-aesthetic-film`, `short-drama-factory`, `shotReviewWorkflow`, `v118workflow`, `video-analysis-frames`, `workflow`

## 四、模型目录共用（勿迁移；目录旧名不代表仍用 LibTV 产品）

ComfyUI 通过 `extra_model_paths.yaml` 挂载 `G://LibTV H3\models`：

```yaml
comfytv_lib:
  base_path: 'G://LibTV H3\models'
  is_default: false
  diffusion_models: diffusion_models/
  text_encoders: text_encoders/
  vae: vae/
  loras: loras/
```

**该目录是历史命名下的共享模型仓，2026-12-17 起实际由 ComfyUI 本地工作流使用；目录名里的 LibTV 只说明来源，不表示现行产线调用 LibTV。不要物理迁移。**

## 五、运维要点

1. **改配置必须停进程**：`stop bun / launcher / startupLauncher` → 改文件 → `startupLauncher` 单实例启动
2. **写操作报「此页面正在执行另一条控制命令」= 前端锁死，重启即解**
3. **插件是否装好不能用 `installable` 判断**（恒 true）。用 `listNodes/listTools/listSkills` 查实际列表
4. 旧快照里的 MCP 端点 `http://127.0.0.1:10588/mcp` 只是当时记录，端口会漂移；现行开工先启动应用并打开项目，再从当前 runtime/设置读取地址与鉴权，以实际连接成功为准。`F:/短剧/_工具/mcp.py` 为本地客户端封装。
5. FreeLLMAPI 依赖本地 `127.0.0.1:31415` 代理，没起则调用失败
