from flask import Blueprint, request, jsonify
from app import db
from app.models.annotation import Annotation
from app.models.tag import Tag
from app.models.work import Text
from app.utils.auth import require_auth

annotations_bp = Blueprint("annotations", __name__)


@annotations_bp.get("/annotations")
def get_annotations():
    user_id, err = require_auth()
    if err:
        return err

    text_id = request.args.get("textId")
    work_id = request.args.get("workId")
    tag_id  = request.args.get("tagId")

    if not text_id and not work_id and not tag_id:
        return jsonify({"error": "textId, workId, or tagId query parameter is required."}), 400

    query = Annotation.query.filter_by(user_id=user_id)

    if text_id:
        query = query.filter_by(text_id=text_id)
    elif work_id:
        # workId path: direct filter on the denormalized work_id column —
        # no subquery through Text, which is the whole point of denormalizing it.
        query = query.filter_by(work_id=work_id)
    else:
        # tagId path: join through the annotation_tags table.
        from app.models.annotation_tag import annotation_tags as at
        query = (
            query
            .join(at, Annotation.id == at.c.annotation_id)
            .filter(at.c.tag_id == tag_id)
        )

    annotations = query.order_by(Annotation.created_at.asc()).all()
    return jsonify([a.to_dict() for a in annotations])


@annotations_bp.post("/annotations")
def create_annotation():
    user_id, err = require_auth()
    if err:
        return err

    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Invalid or missing JSON body."}), 400

    required = ["text_id", "passage_start", "passage_end", "passage_text"]
    missing = [f for f in required if f not in data]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}."}), 400

    text = Text.query.get(data["text_id"])
    if not text:
        return jsonify({"error": "Text not found."}), 404

    passage_start = data["passage_start"]
    passage_end = data["passage_end"]
    if not isinstance(passage_start, int) or not isinstance(passage_end, int):
        return jsonify({"error": "passage_start and passage_end must be integers."}), 422
    if passage_start < 0 or passage_end <= passage_start:
        return jsonify({"error": "passage_end must be greater than passage_start."}), 422

    note = data.get("note")
    if note is not None and len(note) > 2000:
        return jsonify({"error": "note must be 2000 characters or fewer."}), 422

    scope = data.get("translation_scope", "this_translation")
    if scope not in ("this_translation", "this_work"):
        return jsonify({"error": "translation_scope must be 'this_translation' or 'this_work'."}), 422

    annotation = Annotation(
        user_id=user_id,
        text_id=text.id,
        work_id=text.work_id,  # denormalized from the Text record
        passage_start=passage_start,
        passage_end=passage_end,
        passage_text=data["passage_text"],
        note=note,
        translation_scope=scope,
    )
    db.session.add(annotation)
    db.session.commit()
    return jsonify(annotation.to_dict()), 201


@annotations_bp.patch("/annotations/<annotation_id>")
def update_annotation(annotation_id):
    user_id, err = require_auth()
    if err:
        return err

    annotation = Annotation.query.filter_by(id=annotation_id, user_id=user_id).first()
    if not annotation:
        return jsonify({"error": "Annotation not found."}), 404

    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Invalid or missing JSON body."}), 400

    if "note" in data:
        note = data["note"]
        if note is not None and len(note) > 2000:
            return jsonify({"error": "note must be 2000 characters or fewer."}), 422
        annotation.note = note

    db.session.commit()
    return jsonify(annotation.to_dict())


@annotations_bp.delete("/annotations/<annotation_id>")
def delete_annotation(annotation_id):
    user_id, err = require_auth()
    if err:
        return err

    annotation = Annotation.query.filter_by(id=annotation_id, user_id=user_id).first()
    if not annotation:
        return jsonify({"error": "Annotation not found."}), 404

    db.session.delete(annotation)
    db.session.commit()
    return "", 204


@annotations_bp.post("/annotations/<annotation_id>/tags")
def add_tag_to_annotation(annotation_id):
    user_id, err = require_auth()
    if err:
        return err

    annotation = Annotation.query.filter_by(id=annotation_id, user_id=user_id).first()
    if not annotation:
        return jsonify({"error": "Annotation not found."}), 404

    data = request.get_json(silent=True)
    if not data or not data.get("tag_id"):
        return jsonify({"error": "tag_id is required."}), 400

    tag = Tag.query.filter_by(id=data["tag_id"], user_id=user_id).first()
    if not tag:
        return jsonify({"error": "Tag not found."}), 404

    if tag not in annotation.tags:
        annotation.tags.append(tag)
        db.session.commit()

    return jsonify(annotation.to_dict()), 200


@annotations_bp.delete("/annotations/<annotation_id>/tags/<tag_id>")
def remove_tag_from_annotation(annotation_id, tag_id):
    user_id, err = require_auth()
    if err:
        return err

    annotation = Annotation.query.filter_by(id=annotation_id, user_id=user_id).first()
    if not annotation:
        return jsonify({"error": "Annotation not found."}), 404

    tag = Tag.query.filter_by(id=tag_id, user_id=user_id).first()
    if not tag:
        return jsonify({"error": "Tag not found."}), 404

    if tag in annotation.tags:
        annotation.tags.remove(tag)
        db.session.commit()

    return "", 204
