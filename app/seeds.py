"""
Seed the database with curated Works and Texts.
Run with: flask seed
"""
import click
from flask.cli import with_appcontext
from app import db
from app.models.work import Work, Text


SEED_DATA = [
    {
        "title": "Capital, Volume I",
        "author": "Karl Marx",
        "original_language": "German",
        "year": 1867,
        "genre": "philosophy",
        "description": (
            "Marx's foundational critique of political economy, analysing the capitalist "
            "mode of production through the lens of commodity, labour, and capital."
        ),
        "texts": [
            {
                "ia_identifier": "capitalcritiqueofe00marx",
                "title": "Capital: A Critique of Political Economy, Volume I",
                "translator": "Samuel Moore and Edward Aveling",
                "edition": "Swan Sonnenschein, 1887",
                "year_translated": 1887,
                "full_text_url": "https://archive.org/download/capitalcritiqueofe00marx/capitalcritiqueofe00marx_djvu.txt",
                "has_chapter_markers": True,
            },
            {
                "ia_identifier": "marx-capital-vol-1-penguin",
                "title": "Capital: A Critique of Political Economy, Volume I",
                "translator": "Ben Fowkes",
                "edition": "Penguin Classics, 1976",
                "year_translated": 1976,
                "full_text_url": "https://archive.org/download/marx-capital-vol-1-penguin/Marx_Capital_Vol_1.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "The Communist Manifesto",
        "author": "Karl Marx and Friedrich Engels",
        "original_language": "German",
        "year": 1848,
        "genre": "philosophy",
        "description": (
            "A political pamphlet that presents the theory of historical materialism and "
            "calls for working-class revolution."
        ),
        "texts": [
            {
                "ia_identifier": "communistmanifest00marx",
                "title": "The Communist Manifesto",
                "translator": "Samuel Moore",
                "edition": "William Reeves, 1888",
                "year_translated": 1888,
                "full_text_url": "https://archive.org/download/communistmanifest00marx/communistmanifest00marx_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "Economic and Philosophic Manuscripts of 1844",
        "author": "Karl Marx",
        "original_language": "German",
        "year": 1844,
        "genre": "philosophy",
        "description": (
            "Marx's early humanist writings on alienated labour, private property, and "
            "the relationship between humans and their productive activity."
        ),
        "texts": [
            {
                "ia_identifier": "economicphilosoph0000marx",
                "title": "Economic and Philosophic Manuscripts of 1844",
                "translator": "Martin Milligan",
                "edition": "International Publishers, 1964",
                "year_translated": 1964,
                "full_text_url": "https://archive.org/download/economicphilosoph0000marx/economicphilosoph0000marx_djvu.txt",
                "has_chapter_markers": False,
            },
        ],
    },
    {
        "title": "Beyond Good and Evil",
        "author": "Friedrich Nietzsche",
        "original_language": "German",
        "year": 1886,
        "genre": "philosophy",
        "description": (
            "Nietzsche's critique of past philosophers and call for a revaluation of all "
            "values, introducing the will to power and the concept of the master morality."
        ),
        "texts": [
            {
                "ia_identifier": "beyondgoodandevil00niet",
                "title": "Beyond Good and Evil",
                "translator": "Helen Zimmern",
                "edition": "T.N. Foulis, 1907",
                "year_translated": 1907,
                "full_text_url": "https://archive.org/download/beyondgoodandevil00niet/beyondgoodandevil00niet_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "On the Genealogy of Morality",
        "author": "Friedrich Nietzsche",
        "original_language": "German",
        "year": 1887,
        "genre": "philosophy",
        "description": (
            "Three polemical essays examining the origins of moral concepts such as "
            "good, evil, guilt, and ascetic ideals."
        ),
        "texts": [
            {
                "ia_identifier": "genealogyofmorals00niet",
                "title": "The Genealogy of Morals",
                "translator": "Horace B. Samuel",
                "edition": "T.N. Foulis, 1913",
                "year_translated": 1913,
                "full_text_url": "https://archive.org/download/genealogyofmorals00niet/genealogyofmorals00niet_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "Two Treatises of Government",
        "author": "John Locke",
        "original_language": "English",
        "year": 1689,
        "genre": "philosophy",
        "description": (
            "Locke's foundational arguments for natural rights, consent of the governed, "
            "and the right of revolution — the philosophical bedrock of liberal democracy."
        ),
        "texts": [
            {
                "ia_identifier": "twotreatisesofgo00lock",
                "title": "Two Treatises of Government",
                "translator": None,
                "edition": "Whitmore and Fenn, 1821",
                "year_translated": None,
                "full_text_url": "https://archive.org/download/twotreatisesofgo00lock/twotreatisesofgo00lock_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "Notes from Underground",
        "author": "Fyodor Dostoevsky",
        "original_language": "Russian",
        "year": 1864,
        "genre": "fiction",
        "description": (
            "A bitter, isolated narrator rails against rationalism and the utopian "
            "optimism of his age in this proto-existentialist novella."
        ),
        "texts": [
            {
                "ia_identifier": "notesfromundergro00dost",
                "title": "Notes from the Underground",
                "translator": "Constance Garnett",
                "edition": "Macmillan, 1918",
                "year_translated": 1918,
                "full_text_url": "https://archive.org/download/notesfromundergro00dost/notesfromundergro00dost_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "The Brothers Karamazov",
        "author": "Fyodor Dostoevsky",
        "original_language": "Russian",
        "year": 1880,
        "genre": "fiction",
        "description": (
            "Dostoevsky's final novel: a passionate philosophical novel set in 19th-century "
            "Russia that enters deeply into the ethical debates of God, free will, and morality "
            "through the story of three brothers and the murder of their father."
        ),
        "texts": [
            {
                "ia_identifier": "brotherskaramazov00dost",
                "title": "The Brothers Karamazov",
                "translator": "Constance Garnett",
                "edition": "William Heinemann, 1912",
                "year_translated": 1912,
                "full_text_url": "https://archive.org/download/brotherskaramazov00dost/brotherskaramazov00dost_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "The Trial",
        "author": "Franz Kafka",
        "original_language": "German",
        "year": 1925,
        "genre": "fiction",
        "description": (
            "Josef K. is arrested and prosecuted by a remote, inaccessible authority "
            "for an unspecified crime. Kafka's nightmare allegory of modern bureaucracy and guilt."
        ),
        "texts": [
            {
                "ia_identifier": "trial00kafk",
                "title": "The Trial",
                "translator": "Willa and Edwin Muir",
                "edition": "Victor Gollancz, 1937",
                "year_translated": 1937,
                "full_text_url": "https://archive.org/download/trial00kafk/trial00kafk_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "The Metamorphosis",
        "author": "Franz Kafka",
        "original_language": "German",
        "year": 1915,
        "genre": "fiction",
        "description": (
            "Gregor Samsa wakes one morning transformed into a monstrous insect. "
            "Kafka's most celebrated story of alienation, family, and the meaning of human existence."
        ),
        "texts": [
            {
                "ia_identifier": "metamorphosis00kafk",
                "title": "The Metamorphosis",
                "translator": "A.L. Lloyd",
                "edition": "Vanguard Press, 1946",
                "year_translated": 1946,
                "full_text_url": "https://archive.org/download/metamorphosis00kafk/metamorphosis00kafk_djvu.txt",
                "has_chapter_markers": False,
            },
        ],
    },
    {
        "title": "Les Fleurs du Mal",
        "author": "Charles Baudelaire",
        "original_language": "French",
        "year": 1857,
        "genre": "poetry",
        "description": (
            "Baudelaire's landmark collection exploring themes of beauty, sexuality, "
            "mortality, and the corruption lurking beneath Parisian modernity."
        ),
        "texts": [
            {
                "ia_identifier": "fleursdumalbaud00baud",
                "title": "Flowers of Evil",
                "translator": "Cyril Scott",
                "edition": "Elkin Mathews, 1909",
                "year_translated": 1909,
                "full_text_url": "https://archive.org/download/fleursdumalbaud00baud/fleursdumalbaud00baud_djvu.txt",
                "has_chapter_markers": False,
            },
        ],
    },
    {
        "title": "To the Lighthouse",
        "author": "Virginia Woolf",
        "original_language": "English",
        "year": 1927,
        "genre": "fiction",
        "description": (
            "A modernist landmark following the Ramsay family across two visits to their "
            "summer house, meditating on time, loss, art, and consciousness."
        ),
        "texts": [
            {
                "ia_identifier": "tothelighthouse00wool",
                "title": "To the Lighthouse",
                "translator": None,
                "edition": "Hogarth Press, 1927",
                "year_translated": None,
                "full_text_url": "https://archive.org/download/tothelighthouse00wool/tothelighthouse00wool_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "A Room of One's Own",
        "author": "Virginia Woolf",
        "original_language": "English",
        "year": 1929,
        "genre": "essay",
        "description": (
            "Woolf's extended essay arguing that a woman must have money and a room of her own "
            "if she is to write fiction — a foundational feminist text."
        ),
        "texts": [
            {
                "ia_identifier": "roomofones00wool",
                "title": "A Room of One's Own",
                "translator": None,
                "edition": "Hogarth Press, 1929",
                "year_translated": None,
                "full_text_url": "https://archive.org/download/roomofones00wool/roomofones00wool_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "The Republic",
        "author": "Plato",
        "original_language": "Ancient Greek",
        "year": -375,
        "genre": "philosophy",
        "description": (
            "Plato's inquiry into justice and the ideal state, told through Socratic dialogue. "
            "Contains the allegory of the cave and the theory of Forms."
        ),
        "texts": [
            {
                "ia_identifier": "republic00plat",
                "title": "The Republic",
                "translator": "Benjamin Jowett",
                "edition": "Clarendon Press, 1894",
                "year_translated": 1894,
                "full_text_url": "https://archive.org/download/republic00plat/republic00plat_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "Symposium",
        "author": "Plato",
        "original_language": "Ancient Greek",
        "year": -385,
        "genre": "philosophy",
        "description": (
            "A series of speeches on the nature of Eros (love) delivered at an Athenian banquet, "
            "culminating in Socrates' account of the ascent to the Form of Beauty."
        ),
        "texts": [
            {
                "ia_identifier": "symposium00plat",
                "title": "Symposium",
                "translator": "Benjamin Jowett",
                "edition": "Clarendon Press, 1892",
                "year_translated": 1892,
                "full_text_url": "https://archive.org/download/symposium00plat/symposium00plat_djvu.txt",
                "has_chapter_markers": False,
            },
        ],
    },
    {
        "title": "The Iliad",
        "author": "Homer",
        "original_language": "Ancient Greek",
        "year": -750,
        "genre": "poetry",
        "description": (
            "The ancient Greek epic poem set during the Trojan War, following the wrath of "
            "Achilles and its consequences among gods and mortals."
        ),
        "texts": [
            {
                "ia_identifier": "iliad00home",
                "title": "The Iliad",
                "translator": "Andrew Lang, Walter Leaf, and Ernest Myers",
                "edition": "Macmillan, 1883",
                "year_translated": 1883,
                "full_text_url": "https://archive.org/download/iliad00home/iliad00home_djvu.txt",
                "has_chapter_markers": True,
            },
            {
                "ia_identifier": "iliadhomer00home",
                "title": "The Iliad",
                "translator": "Richmond Lattimore",
                "edition": "University of Chicago Press, 1951",
                "year_translated": 1951,
                "full_text_url": "https://archive.org/download/iliadhomer00home/iliadhomer00home_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
    {
        "title": "The Odyssey",
        "author": "Homer",
        "original_language": "Ancient Greek",
        "year": -725,
        "genre": "poetry",
        "description": (
            "Homer's epic following Odysseus on his ten-year journey home after the fall of "
            "Troy — a foundational text of Western literature."
        ),
        "texts": [
            {
                "ia_identifier": "odyssey00home",
                "title": "The Odyssey",
                "translator": "Samuel Butler",
                "edition": "A.C. Fifield, 1900",
                "year_translated": 1900,
                "full_text_url": "https://archive.org/download/odyssey00home/odyssey00home_djvu.txt",
                "has_chapter_markers": True,
            },
            {
                "ia_identifier": "odysseyhome00home",
                "title": "The Odyssey",
                "translator": "Richmond Lattimore",
                "edition": "Harper & Row, 1967",
                "year_translated": 1967,
                "full_text_url": "https://archive.org/download/odysseyhome00home/odysseyhome00home_djvu.txt",
                "has_chapter_markers": True,
            },
        ],
    },
]


def run_seed():
    seeded_works = 0
    seeded_texts = 0

    for entry in SEED_DATA:
        existing = Work.query.filter_by(
            title=entry["title"], author=entry["author"]
        ).first()
        if existing:
            work = existing
        else:
            work = Work(
                title=entry["title"],
                author=entry["author"],
                original_language=entry["original_language"],
                year=entry["year"],
                genre=entry["genre"],
                description=entry["description"],
                is_curated=True,
            )
            db.session.add(work)
            db.session.flush()
            seeded_works += 1

        for t in entry["texts"]:
            existing_text = Text.query.filter_by(
                work_id=work.id, ia_identifier=t["ia_identifier"]
            ).first()
            if not existing_text:
                text = Text(
                    work_id=work.id,
                    ia_identifier=t["ia_identifier"],
                    title=t["title"],
                    translator=t["translator"],
                    edition=t["edition"],
                    year_translated=t["year_translated"],
                    source="curated",
                    full_text_url=t["full_text_url"],
                    has_chapter_markers=t["has_chapter_markers"],
                )
                db.session.add(text)
                seeded_texts += 1

    db.session.commit()
    return seeded_works, seeded_texts


@click.command("seed")
@with_appcontext
def seed_command():
    """Seed the database with curated works and texts."""
    works, texts = run_seed()
    click.echo(f"Seeded {works} works and {texts} texts.")
