import uuid
from app import db


class Chapter(db.Model):
    __tablename__ = "chapters"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    text_id = db.Column(db.String(36), db.ForeignKey("texts.id"), nullable=False)
    index = db.Column(db.Integer, nullable=False)
    label = db.Column(db.String(500), nullable=False)
    char_start = db.Column(db.Integer, nullable=False)
    char_end = db.Column(db.Integer, nullable=False)

    __table_args__ = (
        db.UniqueConstraint("text_id", "index", name="uq_chapter_text_index"),
    )

    text = db.relationship("Text", backref=db.backref("chapters", lazy="dynamic", order_by="Chapter.index"))

    def to_dict(self):
        return {
            "id": self.id,
            "text_id": self.text_id,
            "index": self.index,
            "label": self.label,
            "char_start": self.char_start,
            "char_end": self.char_end,
        }
