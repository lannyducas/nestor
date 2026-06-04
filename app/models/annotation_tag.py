from app import db

# Pure join table — no model class needed; SQLAlchemy manages it via the
# secondary= relationship on Annotation.
annotation_tags = db.Table(
    "annotation_tags",
    db.Column(
        "annotation_id",
        db.String(36),
        db.ForeignKey("annotations.id"),
        primary_key=True,
    ),
    db.Column(
        "tag_id",
        db.String(36),
        db.ForeignKey("tags.id"),
        primary_key=True,
    ),
)
