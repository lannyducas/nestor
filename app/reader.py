"""
Fetches and caches full text from Internet Archive, and parses chapter structure.
"""
import re
import os
import requests
from flask import current_app
from app import db
from app.models.chapter import Chapter

# Matches lines like: "Chapter 1", "CHAPTER IV", "Part 2: Title", "PART II", "Book One"
# [^\n]{0,60} keeps the suffix on the same line so the match never spans multiple lines.
_CHAPTER_RE = re.compile(
    r"^(Chapter|CHAPTER|Part|PART|Book|BOOK)\s+\w+[^\n]{0,60}$",
    re.MULTILINE,
)


def _cache_path(ia_identifier: str) -> str:
    cache_dir = os.path.join(current_app.instance_path, "text_cache")
    os.makedirs(cache_dir, exist_ok=True)
    return os.path.join(cache_dir, f"{ia_identifier}.txt")


def fetch_text(text) -> str:
    """Return the full plain text for a Text record, fetching from IA if not cached."""
    path = _cache_path(text.ia_identifier)
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            return f.read()

    response = requests.get(text.full_text_url, timeout=30)
    response.raise_for_status()
    content = response.text

    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

    return content


def parse_chapters(text, full_text: str) -> list[Chapter]:
    """
    Parse chapter structure from full_text and persist Chapter records.
    Returns the list of saved Chapter objects.

    If has_chapter_markers is False, or if no chapter headers are detected,
    falls back to a single Chapter spanning the full text.
    """
    chapters = []

    if text.has_chapter_markers:
        matches = list(_CHAPTER_RE.finditer(full_text))

        for i, match in enumerate(matches):
            char_start = match.start()
            char_end = matches[i + 1].start() if i + 1 < len(matches) else len(full_text)
            label = match.group(0).strip()
            chapters.append((label, char_start, char_end))

    if not chapters:
        chapters = [("Full Text", 0, len(full_text))]

    records = []
    for idx, (label, char_start, char_end) in enumerate(chapters):
        chapter = Chapter(
            text_id=text.id,
            index=idx,
            label=label,
            char_start=char_start,
            char_end=char_end,
        )
        db.session.add(chapter)
        records.append(chapter)

    db.session.commit()
    return records


def get_or_parse_chapters(text) -> list[Chapter]:
    """
    Return persisted Chapter records for a Text, parsing and persisting them
    from the full text on first call.
    """
    existing = Chapter.query.filter_by(text_id=text.id).order_by(Chapter.index).all()
    if existing:
        return existing

    full_text = fetch_text(text)
    return parse_chapters(text, full_text)
