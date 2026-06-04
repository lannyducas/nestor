from flask import session, jsonify


def require_auth():
    """
    Returns (user_id, None) if a valid session exists,
    or (None, error_response) if not authenticated.
    """
    user_id = session.get("user_id")
    if not user_id:
        return None, (jsonify({"error": "Not authenticated."}), 401)
    return user_id, None
