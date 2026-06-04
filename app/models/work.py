import uuid
from app import db


class Work(db.Model):
    __tablename__ = "works"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = db.Column(db.String(500), nullable=False)
    author = db.Column(db.String(255), nullable=False)
    original_language = db.Column(db.String(100), nullable=False)
    year = db.Column(db.Integer, nullable=True)
    description = db.Column(db.Text, nullable=True)
    genre = db.Column(
        db.Enum("philosophy", "fiction", "poetry", "essay", "other", name="genre_enum"),
        nullable=False,
    )
    is_curated = db.Column(db.Boolean, nullable=False, default=False)

    texts = db.relationship("Text", back_populates="work", lazy="select")

    def to_dict(self, include_texts=False):
        d = {
            "id": self.id,
            "title": self.title,
            "author": self.author,
            "original_language": self.original_language,
            "year": self.year,
            "description": self.description,
            "genre": self.genre,
            "is_curated": self.is_curated,
            "text_count": len(self.texts),
        }
        if include_texts:
            d["texts"] = [t.to_dict() for t in self.texts]
        return d


class Text(db.Model):
    __tablename__ = "texts"

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    work_id = db.Column(db.String(36), db.ForeignKey("works.id"), nullable=False)
    ia_identifier = db.Column(db.String(255), nullable=False)
    title = db.Column(db.String(500), nullable=False)
    translator = db.Column(db.String(255), nullable=True)
    edition = db.Column(db.String(255), nullable=True)
    year_translated = db.Column(db.Integer, nullable=True)
    source = db.Column(
        db.Enum("curated", "ia_search", name="text_source_enum"),
        nullable=False,
        default="curated",
    )
    full_text_url = db.Column(db.String(1000), nullable=False)
    has_chapter_markers = db.Column(db.Boolean, nullable=False, default=False)

    work = db.relationship("Work", back_populates="texts")

    def to_dict(self):
        return {
            "id": self.id,
            "work_id": self.work_id,
            "ia_identifier": self.ia_identifier,
            "title": self.title,
            "translator": self.translator,
            "edition": self.edition,
            "year_translated": self.year_translated,
            "source": self.source,
            "full_text_url": self.full_text_url,
            "has_chapter_markers": self.has_chapter_markers,
        }
