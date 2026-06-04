from flask import Blueprint, request, jsonify, session
from app import db
from app.models.user import User

auth_bp = Blueprint("auth", __name__)


def _validate_registration(data: dict) -> list[str]:
    """Returns a list of validation error messages, empty if valid."""
    errors = []

    email = data.get("email", "").strip()
    display_name = data.get("display_name", "").strip()
    password = data.get("password", "")
    password_confirm = data.get("password_confirm", "")

    if not email or "@" not in email:
        errors.append("A valid email address is required.")

    if not display_name:
        errors.append("Display name is required.")

    if len(password) < 8:
        errors.append("Password must be at least 8 characters.")

    if password != password_confirm:
        errors.append("Passwords do not match.")

    return errors


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Invalid or missing JSON body."}), 400

    errors = _validate_registration(data)
    if errors:
        return jsonify({"errors": errors}), 422

    email = data["email"].strip().lower()

    # Check for existing user
    if User.query.filter_by(email=email).first():
        return jsonify({"errors": ["Email already in use."]}), 409

    user = User(
        email=email,
        display_name=data["display_name"].strip(),
    )
    user.set_password(data["password"])

    db.session.add(user)
    db.session.commit()

    # Log the user in immediately after registration
    session.permanent = True
    session["user_id"] = user.id

    return jsonify({"user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Invalid or missing JSON body."}), 400

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    user = User.query.filter_by(email=email).first()

    # Deliberate vagueness: don't reveal which field failed
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email or password."}), 401

    session.permanent = True
    session["user_id"] = user.id

    return jsonify({"user": user.to_dict()}), 200


@auth_bp.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.route("/me", methods=["GET"])
def me():
    """Returns the current session's user. Useful for frontend session checks."""
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"error": "Not authenticated."}), 401

    user = User.query.get(user_id)
    if not user:
        session.clear()
        return jsonify({"error": "User not found."}), 401

    return jsonify({"user": user.to_dict()}), 200
