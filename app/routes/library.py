from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from app import db
from app.models.library import LibraryItem
from app.models.work import Text
from app.utils.auth import require_auth

library_bp = Blueprint("library", __name__)


@library_bp.get("/library")
def get_library():
    user_id, err = require_auth()
    if err:
        return err

    items = (
        LibraryItem.query
        .filter_by(user_id=user_id)
        .order_by(LibraryItem.last_read_at.desc().nullslast(), LibraryItem.added_at.desc())
        .all()
    )
    return jsonify([item.to_dict() for item in items])


@library_bp.post("/library")
def add_to_library():
    user_id, err = require_auth()
    if err:
        return err

    data = request.get_json(silent=True)
    if not data or not data.get("text_id"):
        return jsonify({"error": "text_id is required."}), 400

    text_id = data["text_id"]

    if not Text.query.get(text_id):
        return jsonify({"error": "Text not found."}), 404

    existing = LibraryItem.query.filter_by(user_id=user_id, text_id=text_id).first()
    if existing:
        return jsonify({"error": "Text is already in your library.", "item": existing.to_dict()}), 409

    item = LibraryItem(user_id=user_id, text_id=text_id)
    db.session.add(item)
    db.session.commit()

    return jsonify(item.to_dict()), 201


@library_bp.delete("/library/<text_id>")
def remove_from_library(text_id):
    user_id, err = require_auth()
    if err:
        return err

    item = LibraryItem.query.filter_by(user_id=user_id, text_id=text_id).first()
    if not item:
        return jsonify({"error": "Text not found in your library."}), 404

    db.session.delete(item)
    db.session.commit()
    return "", 204


@library_bp.patch("/library/<text_id>")
def update_progress(text_id):
    user_id, err = require_auth()
    if err:
        return err

    item = LibraryItem.query.filter_by(user_id=user_id, text_id=text_id).first()
    if not item:
        return jsonify({"error": "Text not found in your library."}), 404

    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Invalid or missing JSON body."}), 400

    if "current_chapter_index" in data:
        chapter_index = data["current_chapter_index"]
        if not isinstance(chapter_index, int) or chapter_index < 0:
            return jsonify({"error": "current_chapter_index must be a non-negative integer."}), 422
        item.current_chapter_index = chapter_index
        item.last_read_at = datetime.now(timezone.utc)

    db.session.commit()
    return jsonify(item.to_dict())
