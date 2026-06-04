import uuid
from app import db


class Annotation(db.Model):
    __tablename__ = "annotations"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    text_id = db.Column(db.String(36), db.ForeignKey("texts.id"), nullable=False)
    work_id = db.Column(db.String(36), db.ForeignKey("works.id"), nullable=False)
    passage_start = db.Column(db.Integer, nullable=False)
    passage_end = db.Column(db.Integer, nullable=False)
    passage_text = db.Column(db.Text, nullable=False)
    note = db.Column(db.String(2000), nullable=True)
    translation_scope = db.Column(
        db.Enum("this_translation", "this_work", name="translation_scope_enum"),
        nullable=False,
        default="this_translation",
    )
    created_at = db.Column(db.DateTime, server_default=db.func.now(), nullable=False)
    updated_at = db.Column(
        db.DateTime,
        server_default=db.func.now(),
        onupdate=db.func.now(),
        nullable=False,
    )

    user = db.relationship("User", backref=db.backref("annotations", lazy="dynamic"))
    text = db.relationship("Text", backref=db.backref("annotations", lazy="dynamic"))
    work = db.relationship("Work", backref=db.backref("annotations", lazy="dynamic"))
    tags = db.relationship(
        "Tag",
        secondary="annotation_tags",
        backref=db.backref("annotations", lazy="dynamic"),
        lazy="select",
    )

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "text_id": self.text_id,
            "work_id": self.work_id,
            "passage_start": self.passage_start,
            "passage_end": self.passage_end,
            "passage_text": self.passage_text,
            "note": self.note,
            "translation_scope": self.translation_scope,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
            "tags": [t.to_dict() for t in self.tags],
        }
