#!/bin/bash
P="F:/短剧/新婚本不熟，怎么说缠上就缠上？"
D="$P/11_分镜及提示词/_h3_prompts/v17_ep01"
R="$P/01_角色卡/_五视图重写_v10"
S="$P/03_场景道具/_v10"
OUT="F:/短剧/_工具/_ep01"
mkdir -p "$OUT"

run() {
  local n=$1 fr=$2 seed=$3
  python gen_video_fullref.py \
    --prompt-file "$D/E001_${n}_v17.txt" \
    --ref "$R/SJ_v10_face.png" --ref "$R/SJ_5v_v10_2520x1088.png" \
    --ref "$R/HW_v10_face.png" --ref "$R/HW_5v_v10_2520x1088.png" \
    --ref "$S/scene_S01_bedroom.png" \
    --frames $fr --steps 8 --seed $seed --ref-size max --size 1344x768 \
    --unet "minimax_h3_ref2va_pruned_int8_convrot.safetensors" \
    --lora "minimax_h3_ref2v_turbo_8step_v1.0_768p_comfyui_bf16.safetensors,MiniMax-H3_Ref2VA-CrossView-Warp_v1_3500.safetensors" \
    --lora-strength "1.0,0.5" --shift-video 6 --shift-audio 3 \
    --out "$OUT/${n}.mp4"
  echo "=== $n done rc=$? ==="
}

run S1 250 20261401
run S2 250 20261402
run S3 275 20261403
run S4 275 20261404
run S5 200 20261405
run S6 275 20261406
run S7 175 20261407
run S8 250 20261408
run S9 250 20261409
run S10 175 20261410
