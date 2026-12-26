import pandas as pd

def run(df=None):
    if df is None:
        df = pd.read_pickle("data/load.pkl")
    print("Original Shape",df.shape)
    
    df["Car_Age"] = 2026 - df["Year"]
    df["Mileage_per_Year"] = df["Kms_Driven"] / (df["Car_Age"] + 1)
    premium_brands = ["Toyota", "Honda", "Hyundai", "BMW", "Audi", "Mercedes"]

    df["Premium_Brand"] = (
        df["Car_Name"]
        .str.split()
        .str[0]
        .isin(premium_brands)
        .astype(int)
    )

    median_km = df["Kms_Driven"].median()
    df["High_Mileage"] = (df["Kms_Driven"] > median_km).astype(int)
    df.to_pickle("data/feature_eng.pkl")
    return df

if __name__ == "__main__":
    df = run()
    print(df[[
        "Car_Name",
        "Car_Age",
        "Mileage_per_Year",
        "Premium_Brand",
        "High_Mileage"
    ]].head())
    print("Number of premium cars")
    print(df["Premium_Brand"].value_counts())
    print("High Mileage Count")
    print(df["High_Mileage"].value_counts())