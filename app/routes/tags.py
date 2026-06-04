import re
from flask import Blueprint, request, jsonify
from sqlalchemy import func
from app import db
from app.models.tag import Tag
from app.models.annotation_tag import annotation_tags
from app.utils.auth import require_auth

tags_bp = Blueprint("tags", __name__)

_HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _normalize(name: str) -> str:
    return name.strip().lower()


@tags_bp.get("/tags")
def get_tags():
    user_id, err = require_auth()
    if err:
        return err

    # Annotation count per tag via the join table, filtered to this user's annotations.
    # The subquery counts rows in annotation_tags where the annotation belongs to this user.
    from app.models.annotation import Annotation

    count_subq = (
        db.session.query(
            annotation_tags.c.tag_id,
            func.count(annotation_tags.c.annotation_id).label("annotation_count"),
        )
        .join(Annotation, Annotation.id == annotation_tags.c.annotation_id)
        .filter(Annotation.user_id == user_id)
        .group_by(annotation_tags.c.tag_id)
        .subquery()
    )

    rows = (
        db.session.query(Tag, func.coalesce(count_subq.c.annotation_count, 0))
        .outerjoin(count_subq, Tag.id == count_subq.c.tag_id)
        .filter(Tag.user_id == user_id)
        .order_by(Tag.name)
        .all()
    )

    result = []
    for tag, count in rows:
        d = tag.to_dict()
        d["annotation_count"] = count
        result.append(d)

    return jsonify(result)


@tags_bp.post("/tags")
def create_tag():
    user_id, err = require_auth()
    if err:
        return err

    data = request.get_json(silent=True)
    if not data or not data.get("name"):
        return jsonify({"error": "name is required."}), 400

    name = _normalize(data["name"])
    if not name:
        return jsonify({"error": "name cannot be blank."}), 422

    color = data.get("color")
    if color is not None and not _HEX_COLOR_RE.match(color):
        return jsonify({"error": "color must be a 6-digit hex string (e.g. '#a3b4c5')."}), 422

    if Tag.query.filter_by(user_id=user_id, name=name).first():
        return jsonify({"error": f"A tag named '{name}' already exists."}), 409

    tag = Tag(user_id=user_id, name=name, color=color)
    db.session.add(tag)
    db.session.commit()
    return jsonify(tag.to_dict()), 201


@tags_bp.patch("/tags/<tag_id>")
def update_tag(tag_id):
    user_id, err = require_auth()
    if err:
        return err

    tag = Tag.query.filter_by(id=tag_id, user_id=user_id).first()
    if not tag:
        return jsonify({"error": "Tag not found."}), 404

    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Invalid or missing JSON body."}), 400

    if "name" in data:
        name = _normalize(data["name"])
        if not name:
            return jsonify({"error": "name cannot be blank."}), 422
        conflict = Tag.query.filter_by(user_id=user_id, name=name).first()
        if conflict and conflict.id != tag.id:
            return jsonify({"error": f"A tag named '{name}' already exists."}), 409
        tag.name = name

    if "color" in data:
        color = data["color"]
        if color is not None and not _HEX_COLOR_RE.match(color):
            return jsonify({"error": "color must be a 6-digit hex string (e.g. '#a3b4c5')."}), 422
        tag.color = color

    db.session.commit()
    return jsonify(tag.to_dict())


@tags_bp.delete("/tags/<tag_id>")
def delete_tag(tag_id):
    user_id, err = require_auth()
    if err:
        return err

    tag = Tag.query.filter_by(id=tag_id, user_id=user_id).first()
    if not tag:
        return jsonify({"error": "Tag not found."}), 404

    # SQLAlchemy cascades the annotation_tags join rows via the relationship;
    # the annotations themselves are untouched.
    db.session.delete(tag)
    db.session.commit()
    return "", 204
