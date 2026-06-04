from flask import Blueprint, jsonify, request
from sqlalchemy import func
from app import db
from app.models.work import Work, Text
from app.models.chapter import Chapter

catalog_bp = Blueprint("catalog", __name__)


def _chapter_counts_for_work(work_id: str) -> dict[str, int]:
    """Return {text_id: chapter_count} for all texts belonging to a work."""
    rows = (
        db.session.query(Chapter.text_id, func.count(Chapter.id))
        .join(Text, Text.id == Chapter.text_id)
        .filter(Text.work_id == work_id)
        .group_by(Chapter.text_id)
        .all()
    )
    return {text_id: count for text_id, count in rows}


def _text_with_chapter_count(text: Text, chapter_counts: dict) -> dict:
    d = text.to_dict()
    d["chapter_count"] = chapter_counts.get(text.id, 0)
    return d


@catalog_bp.get("/catalog")
def get_catalog():
    works = Work.query.filter_by(is_curated=True).order_by(Work.author, Work.title).all()
    return jsonify([w.to_dict() for w in works])


@catalog_bp.get("/works/<work_id>")
def get_work(work_id):
    work = Work.query.get_or_404(work_id)
    return jsonify(work.to_dict(include_texts=True))


@catalog_bp.get("/works/<work_id>/translations")
def get_translations(work_id):
    work = Work.query.get_or_404(work_id)
    chapter_counts = _chapter_counts_for_work(work_id)
    texts = [_text_with_chapter_count(t, chapter_counts) for t in work.texts]
    return jsonify({
        "work_id": work_id,
        "work_title": work.title,
        "texts": texts,
    })


@catalog_bp.get("/works/<work_id>/compare")
def compare_translations(work_id):
    work = Work.query.get_or_404(work_id)

    text_a_id = request.args.get("textA")
    text_b_id = request.args.get("textB")

    if not text_a_id or not text_b_id:
        return jsonify({"error": "textA and textB query parameters are required."}), 400

    if text_a_id == text_b_id:
        return jsonify({"error": "textA and textB must be different texts."}), 400

    # Fetch both texts and validate they belong to this work in one query.
    texts = (
        Text.query
        .filter(Text.id.in_([text_a_id, text_b_id]), Text.work_id == work_id)
        .all()
    )
    text_map = {t.id: t for t in texts}

    if text_a_id not in text_map:
        return jsonify({"error": f"textA '{text_a_id}' does not belong to this work."}), 404
    if text_b_id not in text_map:
        return jsonify({"error": f"textB '{text_b_id}' does not belong to this work."}), 404

    chapter_counts = _chapter_counts_for_work(work_id)
    count_a = chapter_counts.get(text_a_id, 0)
    count_b = chapter_counts.get(text_b_id, 0)

    return jsonify({
        "work": work.to_dict(),
        "text_a": _text_with_chapter_count(text_map[text_a_id], chapter_counts),
        "text_b": _text_with_chapter_count(text_map[text_b_id], chapter_counts),
        "chapter_sync_warning": count_a != count_b,
    })
