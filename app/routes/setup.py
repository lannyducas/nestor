"""
One-time remote setup route.

Allows running db upgrade + seed without shell access after the first Render
deploy.  Disable by unsetting (or never setting) the SETUP_KEY env var.

Usage:
    curl -s -X POST https://your-app.onrender.com/setup \
         -H "Content-Type: application/json" \
         -d '{"key": "your-setup-key"}'
"""
import os
from flask import Blueprint, request, jsonify
from flask_migrate import upgrade as flask_migrate_upgrade

setup_bp = Blueprint("setup", __name__)


@setup_bp.post("/setup")
def run_setup():
    setup_key = os.getenv("SETUP_KEY")

    # Disabled if the env var is not set at all
    if not setup_key:
        return jsonify({"error": "Setup endpoint is disabled."}), 403

    data = request.get_json(silent=True) or {}
    if data.get("key") != setup_key:
        return jsonify({"error": "Invalid setup key."}), 403

    results = {}

    # 1. Run all pending Alembic migrations
    try:
        flask_migrate_upgrade()
        results["migrations"] = "ok"
    except Exception as exc:
        results["migrations"] = f"error: {exc}"
        return jsonify({"status": "failed", "results": results}), 500

    # 2. Seed the curated catalog (idempotent — skips existing records)
    try:
        from app.seeds import run_seed
        seeded_works, seeded_texts = run_seed()
        results["seed"] = {
            "works_added": seeded_works,
            "texts_added": seeded_texts,
        }
    except Exception as exc:
        results["seed"] = f"error: {exc}"
        return jsonify({"status": "failed", "results": results}), 500

    return jsonify({"status": "ok", "results": results}), 200
