#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""短剧知识库的活页账本工具：append / candidate / check。

只负责编号、加锁、追加流水、修订号和基础校验；不替代智能体把经验合并进正文。
零第三方依赖，Python 3.8+。
"""
from __future__ import annotations

import argparse
import contextlib
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, Iterable, List, Tuple

ROOT = Path(__file__).resolve().parent.parent
LEARN = ROOT / "_持续学习"
VERIFIED = LEARN / "已验证经验.md"
CANDIDATES = LEARN / "待验证观察.md"
META = ROOT / "知识库元数据.json"
LOCK = Path(__file__).resolve().parent / ".knowledge_update.lock"
TZ = timezone(timedelta(hours=8))

REQUIRED_VERIFIED = ["状态", "类型", "适用范围", "记录时间", "证据", "触发场景", "根因或解释", "以后这样做", "复测或可信度", "已同步文档", "记录者"]
REQUIRED_CANDIDATE = ["状态", "适用范围", "记录时间", "初步观察", "待验证问题", "下一步验证", "记录者"]
HEADING_RE = re.compile(r"^## ([LO])-(\d{8})-(\d{3}) ｜ (.+)$", re.MULTILINE)
FIELD_RE = re.compile(r"^-\s+\*\*(.+?)\*\*[:：]\s*(.*)$", re.MULTILINE)

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass


def now_info() -> Tuple[datetime, str]:
    dt = datetime.now(TZ).replace(microsecond=0)
    return dt, dt.isoformat()


def one_line(value: str) -> str:
    value = re.sub(r"\s+", " ", (value or "").strip())
    if not value:
        raise ValueError("字段不能为空")
    return value


@contextlib.contextmanager
def kb_lock():
    """跨进程排他锁（O_EXCL 锁文件）；超过 10 分钟的遗留锁视为陈旧。"""
    LOCK.parent.mkdir(parents=True, exist_ok=True)
    fd = None
    started = time.time()
    while True:
        try:
            fd = os.open(str(LOCK), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, str(os.getpid()).encode("ascii"))
            break
        except FileExistsError:
            try:
                if time.time() - LOCK.stat().st_mtime > 600:
                    LOCK.unlink(missing_ok=True)
                    continue
            except FileNotFoundError:
                continue
            if time.time() - started > 10:
                raise RuntimeError("知识库写入锁等待超时；请检查 tools/.knowledge_update.lock")
            time.sleep(0.05)
    try:
        yield
    finally:
        if fd is not None:
            os.close(fd)
        LOCK.unlink(missing_ok=True)


def unique(values: Iterable[str]) -> List[str]:
    seen = set()
    result = []
    for value in values:
        if value not in seen:
            seen.add(value)
            result.append(value)
    return result


def read_entries(path: Path) -> Tuple[str, List[Tuple[str, str, str, str]]]:
    """返回 (全文, [(前缀, 日期, 序号, 标题正文块)])。"""
    if not path.exists():
        raise FileNotFoundError(f"缺少流水文件：{path}")
    text = path.read_text(encoding="utf-8-sig")
    matches = list(HEADING_RE.finditer(text))
    entries = []
    for i, m in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        entries.append((m.group(1), m.group(2), m.group(3), text[m.start():end]))
    return text, entries


def next_id(path: Path, prefix: str, date8: str) -> str:
    _, entries = read_entries(path)
    numbers = [int(seq) for p, day, seq, _ in entries if p == prefix and day == date8]
    return f"{prefix}-{date8}-{(max(numbers) + 1 if numbers else 1):03d}"


def ensure_unique_title(path: Path, title: str) -> None:
    _, entries = read_entries(path)
    folded = " ".join(title.split()).casefold()
    for _, _, _, block in entries:
        heading = HEADING_RE.search(block)
        if heading and " ".join(heading.group(4).split()).casefold() == folded:
            raise ValueError(f"同标题条目已存在：{heading.group(1)}-{heading.group(2)}-{heading.group(3)}；请改为引用旧条目的新进展，勿重复入库")


def append_block(path: Path, block: str) -> None:
    if not path.exists():
        raise FileNotFoundError(f"缺少流水文件：{path}")
    with path.open("a", encoding="utf-8", newline="\n") as fh:
        # 写入前不重写原文件；仅在缺换行时补分隔
        if path.stat().st_size:
            tail = path.read_bytes()[-3:]
            if not tail.endswith(b"\n\n"):
                fh.write("\n" if tail.endswith(b"\n") else "\n\n")
        fh.write(block)
        fh.flush()
        os.fsync(fh.fileno())


def update_meta(dt: datetime, stamp: str) -> None:
    meta: Dict[str, object] = {}
    if META.exists():
        meta = json.loads(META.read_text(encoding="utf-8-sig"))
    _, verified = read_entries(VERIFIED)
    _, candidates = read_entries(CANDIDATES)
    meta.setdefault("name", ROOT.name)
    meta.setdefault("schema_version", 1)
    meta.setdefault("created_at", stamp)
    meta["revision"] = int(meta.get("revision", 0)) + 1
    meta["updated_at"] = stamp
    meta["mainline"] = "ComfyUI + Toonflow"
    meta["counts"] = {"已验证经验": len(verified), "待验证观察": len(candidates)}
    meta["rule_entrypoints"] = ["AGENTS.md", "00_必读_自进化学习协议.md"]
    meta["feeds"] = {"已验证经验": "_持续学习/已验证经验.md", "待验证观察": "_持续学习/待验证观察.md"}
    tmp = META.with_name(f".{META.name}.{os.getpid()}.tmp")
    tmp.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    os.replace(tmp, META)


def cmd_append(args: argparse.Namespace) -> int:
    fields = {
        "title": args.title, "kind": args.kind, "scope": args.scope, "evidence": args.evidence,
        "trigger": args.trigger or "未注明", "cause": args.cause or "未确认，按适用范围限定",
        "action": args.action, "validation": args.validation or "未注明；写入者需如实说明证据强度",
        "docref": args.document_ref or "未合并：只进入经验Feed", "contributor": args.contributor or "未署名智能体",
    }
    fields = {k: one_line(v) for k, v in fields.items()}
    with kb_lock():
        dt, stamp = now_info()
        entry_id = next_id(VERIFIED, "L", dt.strftime("%Y%m%d"))
        ensure_unique_title(VERIFIED, fields["title"])
        block = "\n".join([
            f"## {entry_id} ｜ {fields['title']}", "",
            "- **状态**：已验证",
            f"- **类型**：{fields['kind']}",
            f"- **适用范围**：{fields['scope']}",
            f"- **记录时间**：{stamp}",
            f"- **证据**：{fields['evidence']}",
            f"- **触发场景**：{fields['trigger']}",
            f"- **根因或解释**：{fields['cause']}",
            f"- **以后这样做**：{fields['action']}",
            f"- **复测或可信度**：{fields['validation']}",
            f"- **已同步文档**：{fields['docref']}",
            f"- **记录者**：{fields['contributor']}", "",
        ])
        append_block(VERIFIED, block)
        update_meta(dt, stamp)
    print(f"已追加 {entry_id}：{fields['title']}")
    print(f"可信度/复测：{fields['validation']}")
    print(f"下一步：把普适规则合并进正文（{fields['docref']}），再运行 check。")
    return 0


def cmd_candidate(args: argparse.Namespace) -> int:
    fields = {
        "title": args.title, "scope": args.scope, "observation": args.observation,
        "question": args.question, "next_check": args.next_check, "contributor": args.contributor or "未署名智能体",
    }
    fields = {k: one_line(v) for k, v in fields.items()}
    with kb_lock():
        dt, stamp = now_info()
        entry_id = next_id(CANDIDATES, "O", dt.strftime("%Y%m%d"))
        ensure_unique_title(CANDIDATES, fields["title"])
        block = "\n".join([
            f"## {entry_id} ｜ {fields['title']}", "",
            "- **状态**：待验证观察（非定论）",
            f"- **适用范围**：{fields['scope']}",
            f"- **记录时间**：{stamp}",
            f"- **初步观察**：{fields['observation']}",
            f"- **待验证问题**：{fields['question']}",
            f"- **下一步验证**：{fields['next_check']}",
            f"- **记录者**：{fields['contributor']}", "",
        ])
        append_block(CANDIDATES, block)
        update_meta(dt, stamp)
    print(f"已追加候选观察 {entry_id}：{fields['title']}")
    print("注意：候选未验证，不得当作既定规则使用。")
    return 0


def suspicious_secret(text: str) -> List[str]:
    patterns = [
        r"sk-[A-Za-z0-9_-]{20,}",
        r"ark-[A-Za-z0-9_-]{20,}",
        r"(?i)Bearer\s+[A-Za-z0-9._-]{16,}",
        r"(?i)(?:api[_ -]?key|access[_ -]?token|password|secret)\s*[:=]\s*[A-Za-z0-9_./+-]{16,}",
    ]
    return [p for p in patterns if re.search(p, text)]


def cmd_check(_: argparse.Namespace) -> int:
    errors: List[str] = []
    for required in [ROOT / "AGENTS.md", ROOT / "00_必读_自进化学习协议.md", ROOT / "README_总入口.md", VERIFIED, CANDIDATES, META]:
        if not required.is_file():
            errors.append(f"缺文件：{required.relative_to(ROOT)}")
    if not META.is_file() or not VERIFIED.is_file() or not CANDIDATES.is_file():
        for e in errors:
            print("✗ " + e, file=sys.stderr)
        return 1
    counts = {}
    try:
        meta = json.loads(META.read_text(encoding="utf-8-sig"))
    except Exception as exc:
        errors.append(f"元数据JSON无法解析：{exc}")
        meta = {}
    for path, prefix, required_fields, label in [
        (VERIFIED, "L", REQUIRED_VERIFIED, "已验证经验"), (CANDIDATES, "O", REQUIRED_CANDIDATE, "待验证观察"),
    ]:
        try:
            text, entries = read_entries(path)
        except Exception as exc:
            errors.append(f"{label}读取失败：{exc}")
            continue
        counts[label] = len(entries)
        by_day: Dict[str, List[int]] = {}
        for got_prefix, day, seq, block in entries:
            if got_prefix != prefix:
                errors.append(f"{label}混入错误前缀 {got_prefix}-{day}-{seq}")
            by_day.setdefault(day, []).append(int(seq))
            fields = dict(FIELD_RE.findall(block))
            for field in required_fields:
                if not fields.get(field, "").strip():
                    errors.append(f"{prefix}-{day}-{seq} 缺少或空字段：{field}")
            if "已验证" not in fields.get("状态", "") and prefix == "L":
                errors.append(f"{prefix}-{day}-{seq} 状态未标已验证")
        for day, nums in by_day.items():
            if sorted(nums) != list(range(1, len(nums) + 1)):
                errors.append(f"{label} {day} 编号不连续或重复：{sorted(nums)}")
        for pattern in suspicious_secret(text):
            errors.append(f"{label}命中疑似明文凭据规则：{pattern}")
    if meta:
        if meta.get("counts") != counts:
            errors.append(f"元数据计数不同步：记录{meta.get('counts')} 实际{counts}")
        if not isinstance(meta.get("revision"), int) or meta.get("revision", 0) < 0:
            errors.append("元数据 revision 非法")
    if errors:
        for e in errors:
            print("✗ " + e, file=sys.stderr)
        return 1
    print(f"✓ 知识库检查通过：已验证经验 {counts.get('已验证经验', 0)} 条，待验证观察 {counts.get('待验证观察', 0)} 条，revision={meta.get('revision')}。")
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="短剧知识库自学习账本工具（只追加，不覆盖；不代替正文合并）")
    sub = p.add_subparsers(dest="command", required=True)
    a = sub.add_parser("append", help="追加一条已验证经验到 L-流水")
    a.add_argument("--title", required=True, help="一句话可复用规则")
    a.add_argument("--kind", required=True, help="实测 / 踩坑 / 方法 / 用户纠正 / 否定结果 / 工具变更")
    a.add_argument("--scope", required=True, help="适用边界")
    a.add_argument("--evidence", required=True, help="真实证据")
    a.add_argument("--trigger", help="触发场景")
    a.add_argument("--cause", help="机制或根因")
    a.add_argument("--action", required=True, help="以后具体怎么做")
    a.add_argument("--validation", help="复测或可信度")
    a.add_argument("--document-ref", help="已同步到的正文位置；未合并则注明")
    a.add_argument("--contributor", help="记录者")
    a.set_defaults(func=cmd_append)
    c = sub.add_parser("candidate", help="追加一条待验证观察到 O-流水")
    c.add_argument("--title", required=True)
    c.add_argument("--scope", required=True)
    c.add_argument("--observation", required=True, help="初步观察，注明是否单次")
    c.add_argument("--question", required=True, help="尚待验证的问题")
    c.add_argument("--next-check", required=True, help="下一步复测方法与判据")
    c.add_argument("--contributor")
    c.set_defaults(func=cmd_candidate)
    k = sub.add_parser("check", help="只读校验流水、编号、必填字段、计数、凭据模式")
    k.set_defaults(func=cmd_check)
    return p


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    try:
        return int(args.func(args))
    except (ValueError, RuntimeError, OSError, json.JSONDecodeError) as exc:
        print(f"✗ 操作失败：{exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
