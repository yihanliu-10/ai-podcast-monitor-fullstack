#!/usr/bin/env python3
"""本地后端：读历史结果 + 频道管理（直接调 manage_channels.py，不走 agent）。"""
import json
import subprocess
import sys
import os
from pathlib import Path


from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

PROJECT_ROOT = Path(__file__).resolve().parent
RESULTS_DIR = PROJECT_ROOT / "data" / "results"
MANAGE = PROJECT_ROOT / "scripts" / "manage_channels.py"


def run_manage(cmd_args):
    """调用 manage_channels.py，返回 (成功?, stdout 解析出的数据, 提示信息)。"""
    import os
    env = dict(os.environ)
    env["PYTHONIOENCODING"] = "utf-8"  # 逼子进程按 UTF-8 输出

    proc = subprocess.run(
        [sys.executable, str(MANAGE)] + cmd_args,
        capture_output=True, text=True,
        encoding="utf-8", errors="replace",
        cwd=str(PROJECT_ROOT), env=env,
    )
    stderr_msg = (proc.stderr or "").strip()
    if proc.returncode != 0:
        return False, None, stderr_msg or "命令执行失败"

    data = None
    out = (proc.stdout or "").strip()
    if out:
        try:
            data = json.loads(out)
        except json.JSONDecodeError as e:
            # 不再静默忽略：把解析失败暴露出来，方便定位
            return False, None, f"解析脚本输出失败: {e}; 原始输出: {out[:200]}"
    return True, data, stderr_msg


@app.route("/api/results")
def list_results():
    items = []
    if RESULTS_DIR.exists():
        for f in RESULTS_DIR.glob("*.json"):
            try:
                items.append(json.loads(f.read_text(encoding="utf-8")))
            except Exception as e:
                print(f"跳过读取失败的文件 {f.name}: {e}")
    items.sort(key=lambda x: x.get("analysis_date", ""), reverse=True)
    return jsonify(items)


@app.route("/api/channels")
def channels_list():
    ok, data, msg = run_manage(["list"])
    if not ok:
        return jsonify({"error": msg}), 500
    return jsonify({"channels": data or [], "message": msg})


@app.route("/api/channels/add", methods=["POST"])
def channels_add():
    body = request.get_json(silent=True) or {}
    query = (body.get("query") or "").strip()
    category = (body.get("category") or "general").strip()
    if not query:
        return jsonify({"error": "请提供频道名、@handle 或 URL"}), 400
    ok, data, msg = run_manage(["add", query, "--category", category])
    if not ok:
        return jsonify({"error": msg}), 400
    return jsonify({"added": data, "message": msg})


@app.route("/api/channels/remove", methods=["POST"])
def channels_remove():
    body = request.get_json(silent=True) or {}
    name = (body.get("name") or "").strip()
    if not name:
        return jsonify({"error": "请提供要删除的频道名"}), 400
    ok, data, msg = run_manage(["remove", name])
    if not ok:
        return jsonify({"error": msg}), 400
    return jsonify({"removed": data, "message": msg})


@app.route("/")
def home():
    return "后端在跑。试试 /api/results 或 /api/channels"

def run_claude(prompt: str, timeout=900):
    """在后台跑 claude -p，自动给 claude 子进程注入 VPN 代理（后端窗口本身不设代理）。"""
    env = dict(os.environ)
    env["HTTP_PROXY"] = "http://127.0.0.1:7890"
    env["HTTPS_PROXY"] = "http://127.0.0.1:7890"
    env["NO_PROXY"] = "127.0.0.1,localhost"
    proc = subprocess.run(
        ["claude", "-p", "--permission-mode", "acceptEdits", prompt],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
        cwd=str(PROJECT_ROOT), env=env, timeout=timeout,
    )
    return proc


def extract_json(text: str):
    """从 claude 输出里抠出 JSON（它可能用 ```json 包起来或夹杂文字）。"""
    if not text:
        return None
    import re
    m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    candidate = m.group(1) if m else None
    if candidate is None:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end != -1 and end > start:
            candidate = text[start:end + 1]
    if candidate is None:
        return None
    try:
        return json.loads(candidate)
    except json.JSONDecodeError:
        return None


@app.route("/api/podcast/list", methods=["POST"])
def podcast_list():
    body = request.get_json(silent=True) or {}
    days = int(body.get("days", 7))
    try:
        proc = run_claude(f"/podcast --list --days {days}")
    except subprocess.TimeoutExpired:
        return jsonify({"error": "claude 运行超时"}), 504
    if proc.returncode != 0:
        return jsonify({"error": (proc.stderr or "claude 运行失败").strip()[:500]}), 500
    data = extract_json(proc.stdout)
    if data is None:
        return jsonify({"error": "无法从输出解析 JSON", "raw": (proc.stdout or "")[:500]}), 500
    return jsonify(data)

@app.route("/api/podcast/analyze", methods=["POST"])
def podcast_analyze():
    body = request.get_json(silent=True) or {}
    video_ids = body.get("video_ids") or []
    if not video_ids:
        return jsonify({"error": "请提供要分析的 video_ids"}), 400
    ids = ",".join(str(v).strip() for v in video_ids if str(v).strip())
    if not ids:
        return jsonify({"error": "video_ids 为空"}), 400
    try:
        # 分析比列表慢得多，超时给到 30 分钟
        proc = run_claude(f"/podcast --analyze {ids}", timeout=1800)
    except subprocess.TimeoutExpired:
        return jsonify({"error": "claude 分析超时"}), 504
    if proc.returncode != 0:
        return jsonify({"error": (proc.stderr or "claude 运行失败").strip()[:500]}), 500
    data = extract_json(proc.stdout)
    if data is None:
        return jsonify({"error": "无法从输出解析 JSON", "raw": (proc.stdout or "")[:500]}), 500
    return jsonify(data)

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True, use_reloader=False)

