import os
import pandas as pd
import joblib
import matplotlib.pyplot as plt


def run():
    model_path = "data/best_model.pkl" if os.path.exists("data/best_model.pkl") else "data/model.pkl"
    if not os.path.exists(model_path):
        raise FileNotFoundError("Neither data/best_model.pkl nor data/model.pkl exists. Please train a model first (Task 6).")
    print(f"Loading model from {model_path}...")
    model = joblib.load(model_path)
    data = pd.read_pickle("data/split.pkl")

    X_train = data["X_train"]

    importance = model.feature_importances_
    feature_df = pd.DataFrame({
        "Feature": X_train.columns,
        "Importance": importance
    })

    feature_df = feature_df.sort_values(
        by="Importance",
        ascending=False
    )

    print("\nFeature Importance:")
    print(feature_df)
    feature_df.to_csv("data/feature_importance.csv", index=False)

    plt.figure(figsize=(8,6))
    plt.barh(
        feature_df["Feature"],
        feature_df["Importance"]
    )
    plt.xlabel("Importance")
    plt.ylabel("Features")
    plt.title("Feature Importance")
    plt.gca().invert_yaxis()
    plt.show()
    return feature_df

if __name__ == "__main__":
    run()