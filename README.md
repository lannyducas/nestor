# Nestor — Auth Slice Setup

## Prerequisites
- Python 3.11+
- Docker Desktop running

---

## 1. Project setup

```bash
# Create and activate a virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

---

## 2. Environment

```bash
cp .env.example .env
# Edit .env if you want to change credentials (defaults are fine for local dev)
```

---

## 3. Start the database

```bash
docker compose up -d
```

Postgres will be available at `localhost:5432`. Data persists in a Docker volume between restarts.

---

## 4. Run database migrations

```bash
flask --app run.py db init      # only needed once, creates the migrations/ folder
flask --app run.py db migrate -m "initial user table"
flask --app run.py db upgrade
```

---

## 5. Start the Flask server

```bash
python run.py
```

Server runs at `http://localhost:5000`.

---

## 6. Manual test — verify auth works

Use curl or any HTTP client (Postman, Insomnia, HTTPie).

### Register
```bash
curl -s -X POST http://localhost:5000/auth/register \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{
    "email": "test@example.com",
    "display_name": "Test User",
    "password": "password123",
    "password_confirm": "password123"
  }' | python -m json.tool
```
Expected: `201` with user object.

### Check session
```bash
curl -s http://localhost:5000/auth/me \
  -b cookies.txt | python -m json.tool
```
Expected: `200` with same user object.

### Logout
```bash
curl -s -X POST http://localhost:5000/auth/logout \
  -b cookies.txt -c cookies.txt | python -m json.tool
```
Expected: `200` with logout message.

### Verify session is gone
```bash
curl -s http://localhost:5000/auth/me \
  -b cookies.txt | python -m json.tool
```
Expected: `401 Not authenticated`.

### Login
```bash
curl -s -X POST http://localhost:5000/auth/login \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }' | python -m json.tool
```
Expected: `200` with user object.

### Validation errors
```bash
# Short password
curl -s -X POST http://localhost:5000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "bad@example.com",
    "display_name": "Bad User",
    "password": "short",
    "password_confirm": "short"
  }' | python -m json.tool
```
Expected: `422` with errors array containing password length message.

```bash
# Duplicate email
curl -s -X POST http://localhost:5000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "display_name": "Duplicate",
    "password": "password123",
    "password_confirm": "password123"
  }' | python -m json.tool
```
Expected: `409` with "Email already in use."

---

## Project structure (auth slice)

```
nestor/
├── docker-compose.yml
├── .env.example
├── requirements.txt
├── run.py
└── app/
    ├── __init__.py        # app factory
    ├── config.py
    ├── models/
    │   ├── __init__.py
    │   └── user.py
    └── routes/
        ├── __init__.py
        └── auth.py
```
