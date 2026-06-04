import uuid
from app import db


class LibraryItem(db.Model):
    __tablename__ = "library_items"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    text_id = db.Column(db.String(36), db.ForeignKey("texts.id"), nullable=False)
    added_at = db.Column(db.DateTime, server_default=db.func.now(), nullable=False)
    current_chapter_index = db.Column(db.Integer, nullable=False, default=0)
    last_read_at = db.Column(db.DateTime, nullable=True)

    __table_args__ = (
        db.UniqueConstraint("user_id", "text_id", name="uq_library_user_text"),
    )

    user = db.relationship("User", backref=db.backref("library_items", lazy="dynamic"))
    text = db.relationship("Text", backref=db.backref("library_items", lazy="dynamic"))

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "text_id": self.text_id,
            "added_at": self.added_at.isoformat(),
            "current_chapter_index": self.current_chapter_index,
            "last_read_at": self.last_read_at.isoformat() if self.last_read_at else None,
            "text": self.text.to_dict(),
            "work": self.text.work.to_dict(),
        }
