"""
app.py - Upgraded Web UI backend for the Used Car Price Prediction System.

Provides:
- Simple session-based login (collects user details & triggers welcome view on every login)
- Menu-driven model metadata & dataset catalog APIs
- Real ML predictions with RandomForest tree-spread confidence range & feature breakdown
- Real model evaluation metrics & feature importances from training artifacts
- Project team details (Leader/Operator & Co-Operators)
"""

import os
import re
import secrets
import urllib.parse
import warnings
from datetime import datetime

warnings.filterwarnings("ignore")

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, render_template, request, session

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(BASE_DIR)


def get_csv_path():
    for p in [
        os.path.join(REPO_ROOT, "data", "car_data.csv"),
        os.path.join(REPO_ROOT, "data", "car data.csv"),
        os.path.join(REPO_ROOT, "car_data.csv"),
    ]:
        if os.path.exists(p):
            return p
    return os.path.join(REPO_ROOT, "data", "car_data.csv")


def get_model_path():
    for p in [
        os.path.join(REPO_ROOT, "data", "best_model.pkl"),
        os.path.join(REPO_ROOT, "data", "model.pkl"),
    ]:
        if os.path.exists(p):
            return p
    return os.path.join(REPO_ROOT, "data", "model.pkl")


ENCODER_PATH = os.path.join(REPO_ROOT, "data", "car_name_encoder.pkl")
SPLIT_PATH = os.path.join(REPO_ROOT, "data", "split.pkl")
FEATURE_ENG_PATH = os.path.join(REPO_ROOT, "data", "feature_eng.pkl")
METRICS_PATH = os.path.join(REPO_ROOT, "data", "metrics.pkl")
FEATURE_IMP_PATH = os.path.join(REPO_ROOT, "data", "feature_importance.csv")

# ---------------------------------------------------------------------------
# Team details
# ---------------------------------------------------------------------------
TEAM_INFO = {
    "project_name": "Used Car Price Prediction System",
    "brand_name": "AutoValuate",
    "leader": {
        "name": "Rohit Kumar",
        "roll": "2500460100151",
        "role": "Leader (Operator)",
        "initials": "RK",
    },
    "co_operators": [
        {
            "index": 1,
            "name": "Rudraksha Sharma",
            "roll": "2500460100154",
            "role": "Co-Operator",
            "initials": "RS",
        },
        {
            "index": 2,
            "name": "Riya Jain",
            "roll": "2500460100148",
            "role": "Co-Operator",
            "initials": "RJ",
        },
        {
            "index": 3,
            "name": "Somil Gupta",
            "roll": "2500460100188",
            "role": "Co-Operator",
            "initials": "SG",
        },
        {
            "index": 4,
            "name": "Yati Srivastava",
            "roll": "2500460100209",
            "role": "Co-Operator",
            "initials": "YS",
        },
    ],
}

# ---------------------------------------------------------------------------
# Category & display helpers for the menu-driven UI
# ---------------------------------------------------------------------------
SUV_MUV_MODELS = {
    "creta", "ertiga", "etios cross", "fortuner",
    "innova", "land cruiser", "omni", "s cross", "vitara brezza",
}
SEDAN_MODELS = {
    "amaze", "camry", "ciaz", "city", "corolla", "corolla altis",
    "dzire", "elantra", "etios g", "etios gd", "sx4", "verna", "xcent",
}
HATCHBACK_MODELS = {
    "800", "alto 800", "alto k10", "baleno", "brio", "eon",
    "etios liva", "grand i10", "i10", "i20", "ignis", "jazz",
    "ritz", "swift", "wagon r",
}

CAR_BRAND_MAP = {
    "800": "Maruti Suzuki",
    "alto 800": "Maruti Suzuki",
    "alto k10": "Maruti Suzuki",
    "baleno": "Maruti Suzuki",
    "ciaz": "Maruti Suzuki",
    "dzire": "Maruti Suzuki",
    "ertiga": "Maruti Suzuki",
    "ignis": "Maruti Suzuki",
    "omni": "Maruti Suzuki",
    "ritz": "Maruti Suzuki",
    "s cross": "Maruti Suzuki",
    "swift": "Maruti Suzuki",
    "sx4": "Maruti Suzuki",
    "vitara brezza": "Maruti Suzuki",
    "wagon r": "Maruti Suzuki",
    "amaze": "Honda",
    "brio": "Honda",
    "city": "Honda",
    "jazz": "Honda",
    "camry": "Toyota",
    "corolla": "Toyota",
    "corolla altis": "Toyota",
    "etios cross": "Toyota",
    "etios g": "Toyota",
    "etios gd": "Toyota",
    "etios liva": "Toyota",
    "fortuner": "Toyota",
    "innova": "Toyota",
    "land cruiser": "Toyota",
    "creta": "Hyundai",
    "elantra": "Hyundai",
    "eon": "Hyundai",
    "grand i10": "Hyundai",
    "i10": "Hyundai",
    "i20": "Hyundai",
    "verna": "Hyundai",
    "xcent": "Hyundai",
}


def clean_display_name(raw_name):
    cleaned = " ".join(str(raw_name).strip().split())
    if cleaned.lower() in {"800", "sx4", "i10", "i20"}:
        return cleaned.upper() if cleaned.lower() in {"sx4"} else cleaned
    return cleaned.title()


def infer_category(raw_name):
    key = " ".join(str(raw_name).strip().lower().split())
    if key in SUV_MUV_MODELS:
        return "SUV & MUV"
    if key in SEDAN_MODELS:
        return "Sedan"
    if key in HATCHBACK_MODELS:
        return "Hatchback"
    return "Two-Wheeler"


def infer_brand(raw_name):
    key = " ".join(str(raw_name).strip().lower().split())
    if key in CAR_BRAND_MAP:
        return CAR_BRAND_MAP[key]
    if key.startswith("activa"):
        return "Honda"
    if key.startswith("royal enfield"):
        return "Royal Enfield"
    if key.startswith("um "):
        return "UM"
    if key.startswith("ktm"):
        return "KTM"
    if key.startswith("tvs"):
        return "TVS"
    first = key.split()[0]
    return first.capitalize()


def format_inr_full(lakhs):
    rupees = int(round(lakhs * 100000))
    s = str(rupees)
    if len(s) <= 3:
        return f"₹ {s}"
    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    groups.reverse()
    return f"₹ {','.join(groups)},{last3}"


def normalize_fuel(fuel_str):
    f = str(fuel_str or "Petrol").strip()
    if f.upper() == "CNG":
        return "CNG"
    return f.capitalize()


def get_common_features(fuel_type, transmission, category="Sedan"):
    if category == "Two-Wheeler":
        features = ["Electric self-start", "Tubeless tyres", "Alloy wheels", "Combined braking system"]
        if str(fuel_type).lower() == "petrol":
            features += ["Refined air-cooled engine", "Low maintenance cost"]
        features += ["Digital/analog instrument cluster", "Ergonomic commuter seat"]
        return features

    features = ["Power steering", "Power windows", "ABS", "Front Airbags"]
    if str(transmission).lower().startswith("auto"):
        features += ["Automatic climate control", "Cruise control", "Paddle shifters"]
    else:
        features += ["Manual 5-speed transmission", "Standard AC"]
    if str(fuel_type).lower() == "diesel":
        features += ["High fuel economy (Turbo Diesel)", "High torque output"]
    elif str(fuel_type).lower() == "cng":
        features += ["Dual fuel kit (Petrol + CNG)", "Ultra-low running cost"]
    else:
        features += ["Smooth Multi-Point Fuel Injection (Petrol)", "Low cabin vibration"]
    if category == "SUV & MUV":
        features += ["High ground clearance", "Spacious family cabin"]
    return features


def build_marketplace_links(car_name, category="Sedan"):
    """Generates search-result links on real Indian marketplaces."""
    query = f"{car_name or ''}".strip()
    encoded = urllib.parse.quote_plus(query)
    if category == "Two-Wheeler":
        return [
            {
                "name": "BikeDekho",
                "desc": "Used bikes & scooters",
                "url": f"https://www.bikedekho.com/used-bikes?q={encoded}",
            },
            {
                "name": "BikeWale",
                "desc": "Verified listings",
                "url": f"https://www.bikewale.com/used/bikes-in-india/?q={encoded}",
            },
            {
                "name": "OLX",
                "desc": "Local owner deals",
                "url": f"https://www.olx.in/items/q-{encoded}",
            },
            {
                "name": "CarDekho",
                "desc": "Auto ecosystem",
                "url": f"https://www.cardekho.com/used-cars+in+india?q={encoded}",
            },
        ]
    return [
        {
            "name": "CarDekho",
            "desc": "Dealer & certified stock",
            "url": f"https://www.cardekho.com/used-cars+in+india?q={encoded}",
        },
        {
            "name": "Cars24",
            "desc": "Inspected fixed-price",
            "url": f"https://www.cars24.com/buy-used-car/?q={encoded}",
        },
        {
            "name": "Spinny",
            "desc": "Assured pre-owned",
            "url": f"https://www.spinny.com/used-cars/?q={encoded}",
        },
        {
            "name": "OLX",
            "desc": "Direct owner listings",
            "url": f"https://www.olx.in/items/q-{encoded}",
        },
    ]


# ---------------------------------------------------------------------------
# App + lazy data loading
# ---------------------------------------------------------------------------
app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "autovaluate-car-pred-dev-" + secrets.token_hex(8))

_df = None
_model = None
_encoder = None
_split_data = None
_median_km = None
_metrics = None
_feature_imp = None


def get_dataframe():
    global _df
    if _df is None:
        csv_p = get_csv_path()
        if not os.path.exists(csv_p):
            raise FileNotFoundError(
                f"Could not find dataset at {csv_p}. Make sure data/car_data.csv exists."
            )
        _df = pd.read_csv(csv_p)
    return _df


def get_model():
    global _model
    if _model is None:
        model_p = get_model_path()
        if not os.path.exists(model_p):
            raise FileNotFoundError(
                f"Could not find trained model at {model_p}. Run task 6 or task 9 from main.py first."
            )
        _model = joblib.load(model_p)
    return _model


def get_encoder():
    global _encoder
    if _encoder is None:
        if not os.path.exists(ENCODER_PATH):
            raise FileNotFoundError(
                f"Could not find encoder at {ENCODER_PATH}. Run task 4 (Encoding) from main.py first."
            )
        _encoder = joblib.load(ENCODER_PATH)
    return _encoder


def get_split_data():
    global _split_data
    if _split_data is None:
        if not os.path.exists(SPLIT_PATH):
            raise FileNotFoundError(
                f"Could not find split data at {SPLIT_PATH}. Run task 5 (Split) from main.py first."
            )
        _split_data = pd.read_pickle(SPLIT_PATH)
    return _split_data


def get_median_km():
    global _median_km
    if _median_km is None:
        if os.path.exists(FEATURE_ENG_PATH):
            fdf = pd.read_pickle(FEATURE_ENG_PATH)
            _median_km = float(fdf["Kms_Driven"].median())
        else:
            df = get_dataframe()
            _median_km = float(df["Kms_Driven"].median())
    return _median_km


def get_metrics():
    global _metrics
    if _metrics is None:
        if os.path.exists(METRICS_PATH):
            raw = joblib.load(METRICS_PATH)
            _metrics = {k: round(float(v), 4) for k, v in raw.items()}
        else:
            _metrics = {"MAE": 0.0, "MSE": 0.0, "RMSE": 0.0, "R2 Score": 0.0}
    return _metrics


def get_feature_importance():
    global _feature_imp
    if _feature_imp is None:
        if os.path.exists(FEATURE_IMP_PATH):
            fi_df = pd.read_csv(FEATURE_IMP_PATH)
            _feature_imp = [
                {
                    "feature": str(row["Feature"]).replace("_", " "),
                    "raw_feature": str(row["Feature"]),
                    "importance": round(float(row["Importance"]) * 100, 2),
                }
                for _, row in fi_df.iterrows()
            ]
        else:
            _feature_imp = []
    return _feature_imp


def build_models_metadata(df):
    models_meta = []
    grouped = df.groupby("Car_Name", sort=True)
    for raw_name, grp in grouped:
        cat = infer_category(raw_name)
        brand = infer_brand(raw_name)
        models_meta.append({
            "name": str(raw_name),
            "display_name": clean_display_name(raw_name),
            "category": cat,
            "brand": brand,
            "count": int(len(grp)),
            "avg_selling_price": round(float(grp["Selling_Price"].mean()), 2),
            "avg_present_price": round(float(grp["Present_Price"].mean()), 2),
            "min_year": int(grp["Year"].min()),
            "max_year": int(grp["Year"].max()),
            "default_year": int(round(grp["Year"].median())),
            "default_price": round(float(grp["Present_Price"].median()), 2),
            "default_kms": int(round(grp["Kms_Driven"].median())),
            "default_fuel": str(grp["Fuel_Type"].mode().iloc[0]),
            "default_transmission": str(grp["Transmission"].mode().iloc[0]),
            "default_seller": str(grp["Seller_Type"].mode().iloc[0]),
            "default_owner": int(grp["Owner"].mode().iloc[0]),
            "fuel_types": sorted(grp["Fuel_Type"].dropna().astype(str).unique().tolist()),
            "transmissions": sorted(grp["Transmission"].dropna().astype(str).unique().tolist()),
            "seller_types": sorted(grp["Seller_Type"].dropna().astype(str).unique().tolist()),
        })
    models_meta.sort(key=lambda m: (m["category"], m["brand"], m["display_name"].lower()))
    return models_meta


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/session", methods=["GET"])
def api_session():
    user = session.get("user")
    return jsonify({
        "authenticated": bool(user),
        "user": user,
        "show_welcome": bool(session.get("show_welcome", False)),
        "history": session.get("history", []),
    })


@app.route("/api/login", methods=["POST"])
def api_login():
    payload = request.get_json(force=True) or {}
    name = " ".join(str(payload.get("name", "")).strip().split())
    email = str(payload.get("email", "")).strip()
    raw_phone = str(payload.get("phone", "")).strip()
    phone_digits = re.sub(r"\D", "", raw_phone)
    if len(phone_digits) == 12 and phone_digits.startswith("91"):
        phone_digits = phone_digits[2:]
    city = " ".join(str(payload.get("city", "")).strip().split())
    purpose = str(payload.get("purpose", "Buying a Car")).strip()

    if len(name) < 2 or len(name) > 50 or not re.match(r"^[A-Za-z][A-Za-z\s.'-]{1,49}$", name):
        return jsonify({"error": "Please enter a valid full name (2–50 letters)."}), 400
    if not re.match(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$", email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    if not re.match(r"^[6-9]\d{9}$", phone_digits):
        return jsonify({"error": "Please enter a valid 10-digit Indian mobile number starting with 6–9."}), 400

    formatted_phone = f"+91 {phone_digits[:5]} {phone_digits[5:]}"
    initials = "".join(part[0].upper() for part in name.split()[:2] if part) or "U"
    login_count = int(session.get("login_count", 0)) + 1

    user = {
        "name": name,
        "email": email,
        "phone": formatted_phone,
        "phone_digits": phone_digits,
        "city": city or "India",
        "purpose": purpose or "Buying a Car",
        "initials": initials,
        "login_time": datetime.now().strftime("%d %b %Y, %I:%M %p"),
        "login_count": login_count,
    }
    session["user"] = user
    session["show_welcome"] = True  # Always show welcome screen on every login
    session["login_count"] = login_count
    if "history" not in session:
        session["history"] = []
    session.modified = True

    return jsonify({
        "authenticated": True,
        "user": user,
        "show_welcome": True,
        "history": session.get("history", []),
    })


@app.route("/api/welcome-dismiss", methods=["POST"])
def api_welcome_dismiss():
    session["show_welcome"] = False
    session.modified = True
    return jsonify({"ok": True})


@app.route("/api/logout", methods=["POST"])
def api_logout():
    session.clear()
    return jsonify({"ok": True})


@app.route("/api/history/clear", methods=["POST"])
def api_clear_history():
    session["history"] = []
    session.modified = True
    return jsonify({"ok": True, "history": []})


@app.route("/api/team", methods=["GET"])
def api_team():
    return jsonify(TEAM_INFO)


@app.route("/api/options")
def api_options():
    """Returns dropdown choices, ranges, and menu metadata pulled straight from the dataset."""
    try:
        df = get_dataframe()
        car_names = sorted(df["Car_Name"].dropna().astype(str).unique().tolist())
        fuel_types = sorted(df["Fuel_Type"].dropna().astype(str).unique().tolist())
        seller_types = sorted(df["Seller_Type"].dropna().astype(str).unique().tolist())
        transmissions = sorted(df["Transmission"].dropna().astype(str).unique().tolist())
        owners = sorted([int(x) for x in df["Owner"].dropna().unique().tolist()])
        models_meta = build_models_metadata(df)

        cat_counts = {}
        for m in models_meta:
            c = m["category"]
            cat_counts[c] = cat_counts.get(c, 0) + 1

        categories = [
            {
                "id": "SUV & MUV",
                "label": "SUVs & MUVs",
                "desc": "Fortuner, Innova, Creta, Brezza & family utility vehicles",
                "model_count": cat_counts.get("SUV & MUV", 0),
            },
            {
                "id": "Sedan",
                "label": "Sedans",
                "desc": "City, Ciaz, Verna, Dzire, Corolla Altis & executive cars",
                "model_count": cat_counts.get("Sedan", 0),
            },
            {
                "id": "Hatchback",
                "label": "Hatchbacks",
                "desc": "Swift, i20, Baleno, Grand i10, Alto & city compacts",
                "model_count": cat_counts.get("Hatchback", 0),
            },
            {
                "id": "Two-Wheeler",
                "label": "Two-Wheelers",
                "desc": "Royal Enfield, KTM, Bajaj Pulsar, Activa, TVS & Yamaha",
                "model_count": cat_counts.get("Two-Wheeler", 0),
            },
        ]

        return jsonify({
            "Car_Name": car_names,
            "Fuel_Type": fuel_types,
            "Seller_Type": seller_types,
            "Transmission": transmissions,
            "Owner": owners,
            "Year": {
                "min": int(df["Year"].min()),
                "max": int(df["Year"].max()),
                "default": int(df["Year"].median()),
            },
            "Present_Price": {
                "min": round(float(df["Present_Price"].min()), 2),
                "max": round(float(df["Present_Price"].max()), 2),
                "default": round(float(df["Present_Price"].median()), 2),
            },
            "Kms_Driven": {
                "min": int(df["Kms_Driven"].min()),
                "max": int(df["Kms_Driven"].max()),
                "default": int(df["Kms_Driven"].median()),
            },
            "median_km": round(get_median_km(), 0),
            "total_records": int(len(df)),
            "unique_models": len(car_names),
            "categories": categories,
            "models_meta": models_meta,
        })
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/insights")
def api_insights():
    """Returns real model evaluation metrics, feature importance, and dataset summaries."""
    try:
        df = get_dataframe()
        metrics = get_metrics()
        fi = get_feature_importance()
        model = get_model()

        cats = df["Car_Name"].apply(infer_category).value_counts().to_dict()
        fuels = df["Fuel_Type"].value_counts().to_dict()
        trans = df["Transmission"].value_counts().to_dict()
        sellers = df["Seller_Type"].value_counts().to_dict()

        return jsonify({
            "model_name": type(model).__name__,
            "n_estimators": int(getattr(model, "n_estimators", 0)),
            "total_records": int(len(df)),
            "unique_models": int(df["Car_Name"].nunique()),
            "year_min": int(df["Year"].min()),
            "year_max": int(df["Year"].max()),
            "avg_selling_price": round(float(df["Selling_Price"].mean()), 2),
            "max_selling_price": round(float(df["Selling_Price"].max()), 2),
            "median_km": int(round(get_median_km())),
            "metrics": metrics,
            "feature_importance": fi,
            "distributions": {
                "category": {str(k): int(v) for k, v in cats.items()},
                "fuel": {str(k): int(v) for k, v in fuels.items()},
                "transmission": {str(k): int(v) for k, v in trans.items()},
                "seller": {str(k): int(v) for k, v in sellers.items()},
            },
        })
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/catalog")
def api_catalog():
    """Returns dataset entries so users can browse & pick real listings to evaluate."""
    try:
        df = get_dataframe()
        rows = []
        for idx, row in df.iterrows():
            raw_name = str(row["Car_Name"])
            rows.append({
                "id": int(idx),
                "Car_Name": raw_name,
                "display_name": clean_display_name(raw_name),
                "category": infer_category(raw_name),
                "brand": infer_brand(raw_name),
                "Year": int(row["Year"]),
                "Selling_Price": round(float(row["Selling_Price"]), 2),
                "Present_Price": round(float(row["Present_Price"]), 2),
                "Kms_Driven": int(row["Kms_Driven"]),
                "Fuel_Type": str(row["Fuel_Type"]),
                "Seller_Type": str(row["Seller_Type"]),
                "Transmission": str(row["Transmission"]),
                "Owner": int(row["Owner"]),
            })
        return jsonify({"items": rows, "total": len(rows)})
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/predict", methods=["POST"])
def api_predict():
    """
    Builds a single-row input, applies feature engineering and encoding,
    and runs it through the trained RandomForest model.
    """
    try:
        payload = request.get_json(force=True)
        model = get_model()
        encoder = get_encoder()
        split_data = get_split_data()
        median_km = get_median_km()
        df = get_dataframe()

        car_name = str(payload.get("Car_Name", "")).strip()
        year = int(payload.get("Year", 2015))
        present_price = float(payload.get("Present_Price", 5.5))
        kms = int(payload.get("Kms_Driven", 30000))
        fuel = normalize_fuel(payload.get("Fuel_Type", "Petrol"))
        seller = str(payload.get("Seller_Type", "Dealer")).strip().capitalize()
        transmission = str(payload.get("Transmission", "Manual")).strip().capitalize()
        owner = int(payload.get("Owner", 0))

        if not (1995 <= year <= 2026):
            return jsonify({"error": "Manufacture year must be between 1995 and 2026."}), 400
        if not (0.1 <= present_price <= 200.0):
            return jsonify({"error": "Showroom price must be between ₹0.10L and ₹200.0L."}), 400
        if not (0 <= kms <= 2000000):
            return jsonify({"error": "Kilometers driven must be between 0 and 20,00,000 km."}), 400
        if not (0 <= owner <= 5):
            return jsonify({"error": "Previous owners must be between 0 and 5."}), 400

        # Match Car_Name against encoder classes (including whitespace-insensitive fallback)
        known_classes = list(encoder.classes_)
        known_classes_lower = {str(c).lower(): c for c in known_classes}
        known_classes_stripped = {" ".join(str(c).lower().split()): c for c in known_classes}
        norm_key = " ".join(car_name.lower().split())

        if car_name in known_classes:
            matched_name = car_name
        elif car_name.lower() in known_classes_lower:
            matched_name = known_classes_lower[car_name.lower()]
        elif norm_key in known_classes_stripped:
            matched_name = known_classes_stripped[norm_key]
        elif known_classes:
            matched_name = known_classes[0]
        else:
            matched_name = car_name

        new_car = pd.DataFrame({
            "Car_Name": [matched_name],
            "Year": [year],
            "Present_Price": [present_price],
            "Kms_Driven": [kms],
            "Fuel_Type": [fuel],
            "Seller_Type": [seller],
            "Transmission": [transmission],
            "Owner": [owner],
        })

        car_age = 2026 - year
        mileage_per_year = kms / (car_age + 1)
        new_car["Car_Age"] = car_age
        new_car["Mileage_per_Year"] = mileage_per_year

        premium_brands = ["Toyota", "Honda", "Hyundai", "BMW", "Audi", "Mercedes"]
        brand_raw = matched_name.split()[0].capitalize()
        is_premium = 1 if brand_raw in premium_brands else 0
        is_high_mileage = 1 if kms > median_km else 0
        new_car["Premium_Brand"] = is_premium
        new_car["High_Mileage"] = is_high_mileage

        new_car["Car_Name"] = encoder.transform(new_car["Car_Name"])

        new_car = pd.get_dummies(
            new_car,
            columns=["Fuel_Type", "Seller_Type", "Transmission"],
            drop_first=True,
        )

        X_train = split_data["X_train"]
        new_car = new_car.reindex(columns=X_train.columns, fill_value=0)

        pred = float(model.predict(new_car)[0])
        predicted_price = max(0.05, round(pred, 2))

        # Estimate fair price range from individual RandomForest trees
        try:
            if hasattr(model, "estimators_") and len(model.estimators_) > 0:
                arr = new_car.to_numpy()
                tree_preds = np.array([float(t.predict(arr)[0]) for t in model.estimators_])
                low_price = max(0.05, round(float(np.percentile(tree_preds, 25)), 2))
                high_price = max(predicted_price, round(float(np.percentile(tree_preds, 75)), 2))
            else:
                low_price = max(0.05, round(predicted_price * 0.92, 2))
                high_price = round(predicted_price * 1.08, 2)
        except Exception:
            low_price = max(0.05, round(predicted_price * 0.92, 2))
            high_price = round(predicted_price * 1.08, 2)

        if low_price > predicted_price:
            low_price = max(0.05, round(predicted_price * 0.94, 2))
        if high_price < predicted_price:
            high_price = round(predicted_price * 1.06, 2)

        category = infer_category(matched_name)
        display_name = clean_display_name(matched_name)
        display_brand = infer_brand(matched_name)

        retention_pct = round(min(100.0, (predicted_price / present_price) * 100), 1) if present_price > 0 else 0.0
        depreciation_amt = round(max(0.0, present_price - predicted_price), 2)

        same_model = df[df["Car_Name"] == matched_name]
        similar_avg = round(float(same_model["Selling_Price"].mean()), 2) if len(same_model) > 0 else None
        similar_count = int(len(same_model))

        features = get_common_features(fuel, transmission, category)
        marketplaces = build_marketplace_links(display_name, category)

        result = {
            "predicted_price": predicted_price,
            "predicted_price_inr": f"₹ {predicted_price:.2f} Lakhs",
            "predicted_price_full": format_inr_full(predicted_price),
            "low_price": low_price,
            "high_price": high_price,
            "car_name": display_name,
            "raw_car_name": matched_name,
            "brand": display_brand,
            "category": category,
            "retention_pct": retention_pct,
            "depreciation_amt": depreciation_amt,
            "car_age": car_age,
            "mileage_per_year": int(round(mileage_per_year)),
            "is_high_mileage": bool(is_high_mileage),
            "median_km": int(round(median_km)),
            "similar_avg_price": similar_avg,
            "similar_count": similar_count,
            "inputs": {
                "Car_Name": matched_name,
                "Year": year,
                "Present_Price": present_price,
                "Kms_Driven": kms,
                "Fuel_Type": fuel,
                "Seller_Type": seller,
                "Transmission": transmission,
                "Owner": owner,
            },
            "features": features,
            "marketplaces": marketplaces,
            "timestamp": datetime.now().strftime("%I:%M %p"),
        }

        # Store compact history entry in session (last 12 valuations)
        history = list(session.get("history", []))
        history.insert(0, {
            "id": secrets.token_hex(4),
            "car_name": display_name,
            "raw_car_name": matched_name,
            "brand": display_brand,
            "category": category,
            "predicted_price": predicted_price,
            "low_price": low_price,
            "high_price": high_price,
            "retention_pct": retention_pct,
            "inputs": result["inputs"],
            "timestamp": result["timestamp"],
        })
        session["history"] = history[:12]
        session.modified = True

        result["history"] = session["history"]
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": f"Prediction failed: {exc}"}), 400


if __name__ == "__main__":
    print("\n* Starting AutoValuate - Used Car Price Prediction Web App...")
    print("* Access the UI at: http://127.0.0.1:5000\n")
    app.run(debug=True, port=5000)
