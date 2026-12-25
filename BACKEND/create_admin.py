
from getpass import getpass
from datetime import datetime, timezone

from database import db
from auth import hash_password

users = db["users"]

print("EV-SmartCharge - Create Platform Admin")

name = input("Admin name: ").strip()
email = input("Admin email: ").strip().lower()
password = getpass("Admin password: ")
confirm_password = getpass("Confirm password: ")

if len(name) < 2:
    raise ValueError("Name must contain at least 2 characters")

if len(password) < 12:
    raise ValueError("Admin password must contain at least 12 characters")

if password != confirm_password:
    raise ValueError("Passwords do not match")

existing_admin = users.find_one({"role": "admin"})

if existing_admin:
    raise ValueError("A Platform Admin already exists")

if users.find_one({"email": email}):
    raise ValueError("An account with this email already exists")

admin = {
    "name": name,
    "email": email,
    "password": hash_password(password),
    "role": "admin",
    "is_active": True,
    "created_at": datetime.now(timezone.utc)
}

users.insert_one(admin)

print("Platform Admin created successfully!")
