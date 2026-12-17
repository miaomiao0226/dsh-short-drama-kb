# 工作流 JSON 库 · 用法索引

> 全部是 **ComfyUI API 格式**：`{"prompt": {"节点ID": {...}}}`。可直接 POST 到 `http://127.0.0.1:8188/prompt`。
> **不能拖进 ComfyUI 界面**——界面要 UI 格式（`nodes`/`links`）。这份是给脚本和 API 用的。
> 每个文件内部都带 `_wf_name`（统一编号）和 `_usage_note`（一句话用途）。

---

## 一、总表（19 份）

| 编号 | 文件 | 干什么 | 什么时候用 | 关键参数 / 注意 |
|---|---|---|---|---|
| 01 | `01_角色卡_五视图_qwen_21比9.json` | **角色卡五视图** | 开新书出角色卡 | **21:9 / 2K 一张出五格**，不许分张拼接。五格顺序：正面全身→正侧面→背面→正面半身→正脸特写 |
| 02 | `02_资产卡_场景道具_qwen_空提示.json` | 场景卡 / 道具卡 / 服装卡 | 角色卡之后 | 纯景无人；道具用 knolling 平铺；背景纯浅灰 |
| 03 | `03_镜头首帧_qwen_shift版.json` | 镜头首帧 | 视频之前 | qwen shift 参数版；双参考（人物+场景） |
| 04 | `04_图片_qwen_裸跑版.json` | qwen 无约束出图 | 风格测试 | 只用来试画风，不做交付 |
| 05 | `05_首尾帧生视频_H3_单段.json` | 首尾帧插值 | 首末帧都定死 | 480×832 竖屏 / 121 帧 / 5.04 秒 |
| 06 | `06_首尾帧生视频_画质版.json` | 首尾帧高画质 | 要求精细时 | 800×1328 原生；67 帧=4.19s @16fps |
| 07 | `07_单帧生视频_I2V.json` | 一图生视频 | 有首帧、要往前长 | 首帧占 0.00s，运动从它出发 |
| 08 | `08_口型对齐_单句.json` | 单句口型 | 对白镜头 | 台词逐字写，字数÷秒数 ≤4.5 |
| 09 | `09_情绪配音_单句_IndexTTS.json` | 单句情绪配音 | 旁白/对白独立配音 | 参考音 `input/ref_voice.mp3`；`emotion_description` 写语气；标点影响断句 |
| 10 | `10_换脸_reface_flux.json` | 局部换脸 | 角色替换 | flux img2img；**换脸类操作需本人授权** |
| 11 | `11_局部重绘_inpaint_flux.json` | 局部修复 | 修手、修穿帮 | flux inpaint |
| 12 | `12_LTX_文生视频.json` | LTX 纯文生 | **仅批量试错** | 定稿必须回 H3 |
| 13 | `13_LTX_单帧生视频.json` | LTX 图生 | **仅批量试错** | 同上 |
| 14 | `14_LTX_首尾帧生视频.json` | LTX 首尾帧 | **仅批量试错** | 同上 |
| 15 | `15_LTX_三图参考生视频.json` | LTX 三图参考 | **仅批量试错** | 同上 |
| 16 | `16_LTX_单帧生视频_HD.json` | LTX 高清图生 | **仅批量试错** | 同上 |
| 17 | `17_LTX_对口型.json` | LTX 口型 | **仅批量试错** | 同上 |
| **18** | `18_多参考生视频_H3_ref2va_主链.json` | **H3 多参考生视频（主链）** | **默认出视频全走这条** | ref2va + turbo 8步 + CrossView 0.5 / 1344×768 / 24fps / shift 6:3 |
| **19** | `19_图片生成_qwen_image21_通用.json` | qwen 通用出图 | 图片主力 | 1344×768 / 25 步 / 可挂参考图 |

---

## 二、两条主链（默认就用这两个）

```
图片链：19（或 01/02/03 专用版）→ 出角色卡/场景卡/道具卡/首帧
              ↓ 这些卡作为参考图
视频链：18 H3 ref2va 主链 → 出镜头 → 拼接成片
```

**图片出不好，视频救不回来。** 先把 01/02 的卡做对，再进 18。

---

## 三、18 号主链的节点结构（24 节点）

```
1   UNETLoader            minimax_h3_ref2va_pruned_int8_convrot
2   LoraLoaderModelOnly   minimax_h3_ref2v_turbo_8step ×1.0
2_1 LoraLoaderModelOnly   MiniMax-H3_Ref2VA-CrossView-Warp_v1_3500 ×0.5
3   MiniMaxLowVRAMAttention   head_chunks 4
4   MiniMaxChunkFeedForward
5   MiniMaxH3SigmaShift       shift_video 6.0 / shift_audio 3.0
6   CLIPLoader            qwen3vl_32b_minimax_h3_nvfp4_awq
7/8 VAELoader             video / audio
10  MiniMaxH3ReferenceToVideo ← 5 张参考从 100~104 进来
11  BasicScheduler        simple / steps 8
12  KSamplerSelect        res_multistep
14  BasicGuider           cfg 1（无负面分支）
15  SamplerCustomAdvanced
16/17 VAEDecode / VAEDecodeAudio
18  CreateVideo           fps 24
19  SaveVideo
```

**参考图槽位顺序（错一位全错）：**

```
<Picture 1>  主角脸部特写
<Picture 2>  场景卡
<Picture 3>  另一人脸部特写
<Picture 4>  主角五视图
<Picture 5>  另一人五视图
```

**硬参数**：steps 8 / shift video 6 / shift audio 3 / 1344×768 / cfg 1 / 帧数 17k+5 网格。

---

## 四、19 号图片链的节点结构（11 节点）

```
1  UNETLoader              qwen_image_2.1_int8_convrot
2  CLIPLoader / 3 VAELoader
10 QwenImage21Cache / 9 EmptyLatentImage
5  TextEncodeQwenImage21   正向 + 负向
6  KSampler                steps 25
7  VAEDecode / 8 SaveImage
20/21 LoadImage            参考图
```

**角色卡五视图必须用 01 号，尺寸 2520×1088（21:9 / 2K）。** 16:9 每格只有 410px，半身格肩膀会被切。

---

## 五、调用示例

```bash
# 方式一：用现成脚本（推荐，参数已封装）
python gen_video_fullref.py --prompt-file <提示词> --ref <5张> --frames <N> --steps 8 \
  --ref-size max --size 1344x768 \
  --unet minimax_h3_ref2va_pruned_int8_convrot.safetensors \
  --lora "minimax_h3_ref2v_turbo_8step_v1.0_768p_comfyui_bf16.safetensors,MiniMax-H3_Ref2VA-CrossView-Warp_v1_3500.safetensors" \
  --lora-strength "1.0,0.5" --shift-video 6 --shift-audio 3 --out <输出.mp4>

# 方式二：直接 POST（先把图片上传，替换 LoadImage 的 image 字段）
curl -X POST http://127.0.0.1:8188/prompt -H "Content-Type: application/json" \
  -d @18_多参考生视频_H3_ref2va_主链.json
```

---

## 六、⚠️ 四条纪律

1. **LTX 那 6 份（12–17）只在用户明说「批量试错」时才用**，定稿一律回 18 号 H3。没听到授权一次都不许调。
2. `image` 字段是占位名，必须先 `/upload/image` 上传再替换。
3. 模型名不带子目录前缀。`minimax_h3_ref2va_...safetensors` 对，`minimax\...` 报 400。
4. 负面词只走 provider 的 `NEG_TAIL`，**提示词正文零负面**（H3 的 `cfg=1` 没有负面分支，禁令词会把概念加进来）。

---

## 七、原始文件位置

改名前的原件仍在 `_插件技能\ComfyUI工作流\`，没删。本夹是按用途重新命名 + 加了用途备注的副本，**改工作流只改本夹，别改原件**。
