import requests as req_lib
from flask import Blueprint, jsonify, Response
from app.models.work import Text
from app.reader import fetch_text, get_or_parse_chapters
from app.utils.auth import require_auth

reader_bp = Blueprint("reader", __name__)


@reader_bp.get("/texts/<text_id>/content")
def get_content(text_id):
    user_id, err = require_auth()
    if err:
        return err

    text = Text.query.get_or_404(text_id)
    try:
        content = fetch_text(text)
    except req_lib.exceptions.RequestException as e:
        return jsonify({"error": f"Failed to fetch text from source: {str(e)}"}), 502

    return Response(content, mimetype="text/plain; charset=utf-8")


@reader_bp.get("/texts/<text_id>/chapters")
def get_chapters(text_id):
    user_id, err = require_auth()
    if err:
        return err

    text = Text.query.get_or_404(text_id)
    try:
        chapters = get_or_parse_chapters(text)
    except req_lib.exceptions.RequestException as e:
        return jsonify({"error": f"Failed to load chapters: {str(e)}"}), 502

    return jsonify([c.to_dict() for c in chapters])
