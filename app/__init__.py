from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_cors import CORS

db = SQLAlchemy()
migrate = Migrate()


def create_app():
    app = Flask(__name__)

    # Load config
    from app.config import Config
    app.config.from_object(Config)

    # Init extensions
    db.init_app(app)
    migrate.init_app(app, db)

    # CORS — allow the Vercel frontend to send cookies with cross-origin requests.
    # supports_credentials requires an explicit origin list (not "*").
    CORS(
        app,
        origins=app.config["CORS_ORIGINS"],
        supports_credentials=True,
    )

    # Register blueprints
    from app.routes.auth import auth_bp
    app.register_blueprint(auth_bp, url_prefix="/auth")

    from app.routes.catalog import catalog_bp
    app.register_blueprint(catalog_bp)

    from app.routes.library import library_bp
    app.register_blueprint(library_bp)

    from app.routes.reader import reader_bp
    app.register_blueprint(reader_bp)

    from app.routes.annotations import annotations_bp
    app.register_blueprint(annotations_bp)

    from app.routes.tags import tags_bp
    app.register_blueprint(tags_bp)

    from app.routes.setup import setup_bp
    app.register_blueprint(setup_bp)

    # Import models so Flask-Migrate can detect them
    from app.models import user  # noqa: F401
    from app.models import work  # noqa: F401
    from app.models import library  # noqa: F401
    from app.models import chapter  # noqa: F401
    from app.models import tag  # noqa: F401
    from app.models import annotation  # noqa: F401
    from app.models import annotation_tag  # noqa: F401

    from app.seeds import seed_command
    app.cli.add_command(seed_command)

    return app
