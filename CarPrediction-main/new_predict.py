import os
import pandas as pd
import joblib


def run():
    model_path = "data/best_model.pkl" if os.path.exists("data/best_model.pkl") else "data/model.pkl"
    if not os.path.exists(model_path):
        print("[!] No trained model found (neither data/best_model.pkl nor data/model.pkl).")
        print("    Please run Task 6 (Train Random Forest Model) first.")
        return

    encoder_path = "data/car_name_encoder.pkl"
    if not os.path.exists(encoder_path):
        print("[!] Car name encoder not found (data/car_name_encoder.pkl).")
        print("    Please run Task 4 (Encoding) first.")
        return

    split_path = "data/split.pkl"
    if not os.path.exists(split_path):
        print("[!] Split dataset not found (data/split.pkl).")
        print("    Please run Task 5 (Train-Test Split) first.")
        return

    feature_eng_path = "data/feature_eng.pkl"
    if not os.path.exists(feature_eng_path):
        print("[!] Feature engineering data not found (data/feature_eng.pkl).")
        print("    Please run Task 3 (Feature Engineering) first.")
        return

    print(f"Loading model from: {model_path}")
    model = joblib.load(model_path)
    encoder = joblib.load(encoder_path)
    data = pd.read_pickle(split_path)
    X_train = data["X_train"]

    df = pd.read_pickle(feature_eng_path)
    median_km = df["Kms_Driven"].median()

    print("\nEnter car details for price prediction:")
    car_name = input("Car Name (e.g. swift, city, corolla): ").strip()
    try:
        year = int(input("Year of Manufacture (e.g. 2015): ").strip())
        present_price = float(input("Present / Showroom Price in ₹ Lakhs (e.g. 7.5): ").strip())
        kms = int(input("Kilometers Driven (e.g. 45000): ").strip())
        fuel = input("Fuel Type (Petrol/Diesel/CNG): ").strip().capitalize()
        seller = input("Seller Type (Dealer/Individual): ").strip().capitalize()
        transmission = input("Transmission (Manual/Automatic): ").strip().capitalize()
        owner = int(input("Number of Previous Owners (0, 1, 2, ...): ").strip())
    except ValueError:
        print("[!] Invalid numerical input. Please enter valid numbers.")
        return

    # Normalize car name match (check original, lower, upper)
    matched_name = None
    known_classes = list(encoder.classes_)
    known_classes_lower = {str(c).lower(): c for c in known_classes}

    if car_name in known_classes:
        matched_name = car_name
    elif car_name.lower() in known_classes_lower:
        matched_name = known_classes_lower[car_name.lower()]
    else:
        print(f"[!] Unknown Car Name '{car_name}'.")
        print(f"    Available names sample: {', '.join(known_classes[:10])} ...")
        return

    new_car = pd.DataFrame({
        "Car_Name": [matched_name],
        "Year": [year],
        "Present_Price": [present_price],
        "Kms_Driven": [kms],
        "Fuel_Type": [fuel],
        "Seller_Type": [seller],
        "Transmission": [transmission],
        "Owner": [owner]
    })

    new_car["Car_Age"] = 2026 - new_car["Year"]
    new_car["Mileage_per_Year"] = (
        new_car["Kms_Driven"] /
        (new_car["Car_Age"] + 1)
    )

    premium = ["Toyota", "Honda", "Hyundai", "BMW", "Audi", "Mercedes"]
    brand = car_name.split()[0].capitalize()
    new_car["Premium_Brand"] = 1 if brand in premium else 0
    new_car["High_Mileage"] = 1 if kms > median_km else 0

    new_car["Car_Name"] = encoder.transform(new_car["Car_Name"])

    new_car = pd.get_dummies(
        new_car,
        columns=[
            "Fuel_Type",
            "Seller_Type",
            "Transmission"
        ],
        drop_first=True
    )
    new_car = new_car.reindex(
        columns=X_train.columns,
        fill_value=0
    )

    price = model.predict(new_car)[0]
    print("\n" + "=" * 40)
    print(" PREDICTED SELLING PRICE")
    print("=" * 40)
    print(f" Estimated Price: ₹ {round(price, 2)} Lakhs")
    print("=" * 40 + "\n")


if __name__ == "__main__":
    run()