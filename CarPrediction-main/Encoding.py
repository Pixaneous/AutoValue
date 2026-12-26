import pandas as pd
from sklearn.preprocessing import LabelEncoder
import joblib

def run(df=None):
    if df is None:
        df = pd.read_pickle("data/feature_eng.pkl")
    print(df.shape)
    le = LabelEncoder()
    df["Car_Name"] = le.fit_transform(df["Car_Name"])
    joblib.dump(le, "data/car_name_encoder.pkl")

    df = pd.get_dummies(
        df,
        columns=["Fuel_Type", "Seller_Type", "Transmission"],
        drop_first=True
    )
    df.to_pickle("data/Encoding.pkl")
    return df

if __name__ == "__main__":
    df = run()
    print("Final Columns:")
    print(df.columns.tolist())
    print("Shape After Encoding")
    print(df.shape)