"""Task-local progress, verification receipt, and review operations."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

from .active_task import resolve_context_key
from .io import append_text, read_json, write_json
from .log import Colors, colored
from .paths import FILE_TASK_JSON, get_repo_root
from .task_utils import resolve_task_dir

FILE_PROGRESS = "progress.md"
FILE_RECEIPTS = "receipts.jsonl"
REVIEW_META_KEY = "review"


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _local_markdown_time() -> str:
    """Return a local, human-readable timestamp for Markdown records."""
    now = datetime.now().astimezone()
    offset = now.strftime("%z")
    formatted_offset = f"{offset[:3]}:{offset[3:]}"
    return (
        f"{now.year}年{now.month}月{now.day}日 "
        f"{now:%H:%M:%S}（UTC{formatted_offset}）"
    )


def _progress_template(title: str) -> str:
    return f"""# 进度：{title}

本文档记录需要跨 AI 对话和会话保留的工作进度。

## 时间线

"""


def ensure_task_evidence_files(task_dir: Path, title: str) -> None:
    """Create the task evidence files without replacing existing records."""
    progress_path = task_dir / FILE_PROGRESS
    if not progress_path.exists():
        progress_path.write_text(_progress_template(title), encoding="utf-8")

    receipts_path = task_dir / FILE_RECEIPTS
    if not receipts_path.exists():
        receipts_path.touch()


def initialize_review_meta(meta: dict) -> None:
    """Mark a newly created task as requiring final user review."""
    meta.setdefault(
        REVIEW_META_KEY,
        {
            "required": True,
            "status": "pending",
            "reviewed_at": None,
            "summary": "",
        },
    )


def review_blocks_archive(task_data: dict) -> bool:
    """Return whether a task created under the new contract lacks approval."""
    meta = task_data.get("meta")
    if not isinstance(meta, dict):
        return False
    review = meta.get(REVIEW_META_KEY)
    if not isinstance(review, dict) or review.get("required") is not True:
        return False
    return review.get("status") != "approved"


def _resolve_task(args: argparse.Namespace) -> tuple[Path, dict] | None:
    repo_root = get_repo_root()
    task_dir = resolve_task_dir(args.dir, repo_root)
    if not task_dir or not task_dir.is_dir():
        print(colored(f"Error: Task not found: {args.dir}", Colors.RED), file=sys.stderr)
        return None
    data = read_json(task_dir / FILE_TASK_JSON)
    if not data:
        print(colored(f"Error: Invalid task.json: {task_dir}", Colors.RED), file=sys.stderr)
        return None
    ensure_task_evidence_files(task_dir, str(data.get("title") or task_dir.name))
    return task_dir, data


def cmd_progress(args: argparse.Namespace) -> int:
    """Append a human-readable progress entry to the task timeline."""
    resolved = _resolve_task(args)
    if not resolved:
        return 1
    task_dir, _ = resolved
    context = getattr(args, "run", None) or resolve_context_key() or "unscoped"
    kind = getattr(args, "kind", "note")
    entry = f"- {_local_markdown_time()} | {context} | {kind} | {args.message}\n"
    if not append_text(task_dir / FILE_PROGRESS, entry):
        print(colored("Error: Failed to append progress", Colors.RED), file=sys.stderr)
        return 1
    print(colored(f"Progress recorded: {task_dir.name}", Colors.GREEN))
    return 0


def cmd_receipt(args: argparse.Namespace) -> int:
    """Run a verification command and append its structured receipt."""
    resolved = _resolve_task(args)
    if not resolved:
        return 1
    task_dir, _ = resolved
    command = list(args.receipt_command)
    if command and command[0] == "--":
        command = command[1:]
    if not command:
        print(colored("Error: Receipt command is required after --", Colors.RED), file=sys.stderr)
        return 2

    started = time.monotonic()
    result = subprocess.run(command, cwd=get_repo_root(), check=False)
    duration_ms = round((time.monotonic() - started) * 1000)
    receipt = {
        "id": f"receipt-{uuid.uuid4().hex[:12]}",
        "timestamp": _utc_now(),
        "run": getattr(args, "run", None) or resolve_context_key() or "unscoped",
        "stage": args.stage,
        "command": command,
        "exit_code": result.returncode,
        "status": "passed" if result.returncode == 0 else "failed",
        "duration_ms": duration_ms,
    }
    payload = json.dumps(receipt, ensure_ascii=False, separators=(",", ":")) + "\n"
    if not append_text(task_dir / FILE_RECEIPTS, payload):
        print(colored("Error: Failed to append receipt", Colors.RED), file=sys.stderr)
        return 1
    print(json.dumps(receipt, ensure_ascii=False))
    return result.returncode


def cmd_review(args: argparse.Namespace) -> int:
    """Record the final user review decision for a task."""
    resolved = _resolve_task(args)
    if not resolved:
        return 1
    task_dir, data = resolved
    meta = data.get("meta")
    if not isinstance(meta, dict):
        meta = {}
        data["meta"] = meta
    meta[REVIEW_META_KEY] = {
        "required": True,
        "status": args.decision,
        "reviewed_at": _utc_now(),
        "summary": args.summary or "",
    }
    if not write_json(task_dir / FILE_TASK_JSON, data):
        print(colored("Error: Failed to record review", Colors.RED), file=sys.stderr)
        return 1
    cmd_progress(
        argparse.Namespace(
            dir=str(task_dir),
            run=getattr(args, "run", None),
            kind="review",
            message=f"{args.decision}: {args.summary or '(no summary)'}",
        )
    )
    print(colored(f"Review recorded: {args.decision}", Colors.GREEN))
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    """Show task lifecycle and evidence state."""
    resolved = _resolve_task(args)
    if not resolved:
        return 1
    task_dir, data = resolved
    meta = data.get("meta") if isinstance(data.get("meta"), dict) else {}
    review = meta.get(REVIEW_META_KEY) if isinstance(meta, dict) else None
    receipts_path = task_dir / FILE_RECEIPTS
    receipt_count = 0
    if receipts_path.is_file():
        receipt_count = sum(1 for line in receipts_path.read_text(encoding="utf-8").splitlines() if line.strip())
    result = {
        "dir": task_dir.as_posix(),
        "status": data.get("status"),
        "review": review,
        "progress": (task_dir / FILE_PROGRESS).as_posix(),
        "receipt_count": receipt_count,
    }
    if getattr(args, "json", False):
        print(json.dumps(result, ensure_ascii=False))
    else:
        review_status = review.get("status") if isinstance(review, dict) else "legacy-not-required"
        print(f"Task: {task_dir.name}")
        print(f"Status: {data.get('status')}")
        print(f"Review: {review_status}")
        print(f"Receipts: {receipt_count}")
        print(f"Progress: {task_dir / FILE_PROGRESS}")
    return 0
