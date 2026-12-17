# H3 六段式 · 稳定工作流样板（2026-12-05 验证）

> **来源**：《新婚本不熟》E001 十镜，实跑 2 小时 40 分，**10/10 出片，7 镜过质检**。
> **用途**：新项目直接抄结构，只换内容。本夹的 10 个 txt 是**已跑通的原文**，别改结构。
> **配套规范**：`05_提示词与画风锚点.md` 第 8.4 节（六段式）+ 第 8.8 节（身份锁定四铁律）
>
> **参数位置**：每个 txt 顶部有 10 行参数头（unet / lora ×2 / steps / shift / size / ref-size / 槽位顺序）。**参数是执行参数，不进提示词正文**——官方规范明确说写进正文会变成陈旧常量，改参数时正文不同步。

### 固定参数（全 10 镜一致，照抄）

```
unet      minimax_h3_ref2va_pruned_int8_convrot.safetensors
lora[0]   minimax_h3_ref2v_turbo_8step_v1.0_768p_comfyui_bf16.safetensors  ×1.0
lora[1]   MiniMax-H3_Ref2VA-CrossView-Warp_v1_3500.safetensors             ×0.5
steps     8        sampler res_multistep        scheduler simple
shift     video 6.0 / audio 3.0                 cfg 1（无负面分支）
size      1344×768（官方原生 16:9）             fps 24
ref-size  max       帧网格 17k+5
槽位      1=女主脸特写 2=场景卡 3=男主脸特写 4=女主五视图 5=男主五视图
```

---

## 一、这套为什么稳

| 做法 | 效果 |
|---|---|
| 官方 Ref2VA **六段式** | 有 `retention_analysis` 点名保留特征，模型知道「什么算成功」 |
| **零负面词** | H3 跑 `cfg=1` 无负面分支，禁令词会把概念加进来 |
| 切点用**单时间戳** | `At 00:02.500`，不是 `[2.5s-5s]` 区间 |
| 画布 **1344×768** | R2V 画布越大参考图缩得越少，身份越稳 |
| 参考图**槽位固定** | 脸特写→场景卡→另一人脸→五视图，顺序有语义 |
| **脸占画面 ≥ 1/2** | 小于 1/3 必漂（实测 S1 大远景完全不像） |
| 皮肤锁写**瓷釉+漫反射** | 绝不写 pore/texture/grain，会画出满脸颗粒 |
| 发型**单起一句锁** | 长镜里短发会被画成带刘海的长发 |

---

## 二、固定骨架（照抄）

```text
subject_definitions:
<Picture 1> is the woman's face close-up, defining her eye shape, brow line, nose, lip shape and skin surface.
<Picture 2> is the bedroom, defining the room this shot takes place in.
<Picture 3> is the man's face close-up, defining his brow ridge, eye shape, nose bridge, jaw line and skin surface.
<Picture 4> is the woman's character sheet, five angles of the same person, defining her build and her long black half-up hair.
<Picture 5> is the man's character sheet, five angles of the same person, defining his build and his short black crop.
<Subject 1> is the woman in <Picture 1> and <Picture 4>, preserving her facial identity, her hair and her costume.
<Subject 2> is the man in <Picture 3> and <Picture 5>, preserving his facial identity, his hair and his costume.
<Subject 3> is the room in <Picture 2>.

summary:
[reference generation] A horizontal <时长英文> second single in one continuous set-up. <一句话说清这一镜发生什么>

retention_analysis:
<Subject 1>: fully_preserved — her eye shape, brow line, nose, lip shape, jaw line, hair and skin tone stay exactly as in <Picture 1> and <Picture 4> across every frame.
<Subject 2>: fully_preserved — his brow ridge, eye shape, nose bridge, jaw line, hair and skin tone stay exactly as in <Picture 3> and <Picture 5>.
<Subject 3>: fully_preserved — <场景四要素，逐项点名>.

detailed_description:
<总体风格句写在这里，在 [Shot 1] 之前>

[Shot 1] <景别 + 脸占画面几分之几> ... <动作> ... <运镜> ... <d>[Chinese] 台词</d>

overall_soundscape:
<1–4 句：环境音 + 物理动作声 + 非语言人声>

non_diegetic_music:
N/A
```

---

## 三、批跑脚本

`batch_run_template.sh`，改三处即可用：

```bash
P="<项目绝对路径>"          # 项目根
D="$P/11_分镜及提示词/_h3_prompts/<版本>"
R="$P/01_角色卡/<角色卡版本>"
S="$P/03_场景道具/<资产版本>"
```

核心命令（单条）：

```bash
python gen_video_fullref.py \
  --prompt-file <提示词.txt> \
  --ref <脸特写1> --ref <场景卡> --ref <脸特写2> --ref <五视图1> --ref <五视图2> \
  --frames <帧数> --steps 8 --seed <种子> --ref-size max --size 1344x768 \
  --unet "minimax_h3_ref2va_pruned_int8_convrot.safetensors" \
  --lora "minimax_h3_ref2v_turbo_8step_v1.0_768p_comfyui_bf16.safetensors,MiniMax-H3_Ref2VA-CrossView-Warp_v1_3500.safetensors" \
  --lora-strength "1.0,0.5" \
  --shift-video 6 --shift-audio 3 \
  --out <输出.mp4>
```

**`--ref` 的顺序 = `<Picture 1..5>` 的顺序**，错一位全错。

---

## 四、速度账（本机 4070Ti Super 16G，实测）

| 帧数 | 时长 | 1344×768 |
|---|---|---|
| 175 | 7.29s | 约 12 分 |
| 250 | 10.42s | 约 15 分 |
| 275 | 11.46s | 约 15 分 |
| 200 | 8.33s | 约 13 分 |

十镜（2500 帧）约 2 小时 40 分。**并发锁 1。**

---

## 五、这轮踩过的坑（别再犯）

| 坑 | 表现 | 对策 |
|---|---|---|
| 景别锁与运镜同段 | S1 退成大远景 | 景别写开头只写一次，运镜不写目标景别 |
| 场景卡排最后 | S1 出成深灰墙+落地灯 | 场景卡排 `<Picture 2>` |
| 两套参考脸不同源 | 脸变第三张 | 同一人参考必须同图裁切，换装靠服装卡 |
| 写 pore/texture | 满脸颗粒 | 改「瓷釉 + 整片漫反射高光」 |
| 接触动作没写离场 | S10 出三只手 | 写清双方后续位置 |
| 台词没写说话人 | 多人对话张冠李戴 | 每句前点明 `他说 / 她小声接` |

---

## 六、走查清单（跑之前逐条过）

- [ ] 六段齐全且按序
- [ ] `summary` 带 `[reference generation]` 前缀
- [ ] `retention_analysis` 点了具体特征（不是「保持一致」这种空话）
- [ ] 风格句在 `[Shot 1]` **之前**
- [ ] `[Shot 1]` 无时间戳；后续 `At 00:MM.SSS` 单点、递增、在片长内
- [ ] 全文**零负面词**
- [ ] 主要人物**脸占画面 ≥ 1/2**
- [ ] 参考图顺序：脸 → 场景 → 脸 → 五视图 → 五视图
- [ ] 台词密度 ≤ 4.5 字/秒
- [ ] `non_diegetic_music` 写了 `N/A`（不要配乐时）
