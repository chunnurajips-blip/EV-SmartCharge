from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from pymongo.errors import DuplicateKeyError

from database import db
from auth import hash_password, verify_password, create_access_token
from schemas import UserRegister, UserLogin

from fastapi import Depends
from auth_dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])

users_collection = db["users"]

# Ensure email addresses are unique
users_collection.create_index("email", unique=True)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(user: UserRegister):

    email = str(user.email).lower().strip()

    existing_user = users_collection.find_one({"email": email})

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists"
        )

    user_data = {
        "name": user.name.strip(),
        "email": email,
        "password": hash_password(user.password),
        "role": user.role,
        "is_active": True,
        "created_at": datetime.now(timezone.utc)
    }

    # Station owners must wait for platform admin approval
    if user.role == "station_owner":
        user_data["owner_status"] = "pending"

    try:
        result = users_collection.insert_one(user_data)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists"
        )

    return {
        "message": "Account created successfully",
        "user": {
            "id": str(result.inserted_id),
            "name": user_data["name"],
            "email": email,
            "role": user_data["role"],
            "owner_status": user_data.get("owner_status")
        }
    }


@router.post("/login")
def login_user(user: UserLogin):

    email = str(user.email).lower().strip()

    existing_user = users_collection.find_one({
        "email": email
    })

    if not existing_user or not verify_password(
        user.password,
        existing_user["password"]
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    if not existing_user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive"
        )

    token_data = {
        "sub": str(existing_user["_id"]),
        "role": existing_user["role"]
    }

    if existing_user["role"] == "station_owner":
        token_data["owner_status"] = existing_user.get(
            "owner_status", "pending"
        )

    access_token = create_access_token(token_data)

    return {
        "message": "Login successful",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": str(existing_user["_id"]),
            "name": existing_user["name"],
            "email": existing_user["email"],
            "role": existing_user["role"],
            "owner_status": existing_user.get("owner_status")
        }
    }


@router.get("/me")
def get_my_profile(current_user: dict = Depends(get_current_user)):
    return {
        "id": str(current_user["_id"]),
        "name": current_user["name"],
        "email": current_user["email"],
        "role": current_user["role"],
        "owner_status": current_user.get("owner_status")
    }
