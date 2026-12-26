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
    X_test = data["X_test"]
    y_test = data["y_test"]
    predictions = model.predict(X_test)

    result = pd.DataFrame({
        "Actual": y_test,
        "Predicted": predictions
    })
    result["Difference"] = result["Actual"] - result["Predicted"]
    result.to_pickle("data/predictions.pkl")
    result.to_csv("data/predictions.csv", index=False)
    print("\nFirst 10 Predictions on Test Set:")
    print(result.head(10))
    print("\nSaved predictions to data/predictions.pkl and data/predictions.csv")
    return result


if __name__ == "__main__":
    result = run()
    plt.figure(figsize=(6, 6))
    plt.scatter(result["Actual"], result["Predicted"])
    plt.xlabel("Actual Selling Price")
    plt.ylabel("Predicted Selling Price")
    plt.title("Actual vs Predicted")
    plt.tight_layout()
    plt.show()