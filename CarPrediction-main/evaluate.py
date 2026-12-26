import pandas as pd
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)
import math

def run():
    result = pd.read_pickle("data/predictions.pkl")

    actual = result["Actual"]
    predicted = result["Predicted"]
    mae = mean_absolute_error(actual, predicted)
    mse = mean_squared_error(actual, predicted)
    rmse = math.sqrt(mse)
    r2 = r2_score(actual, predicted)
    metrics = {
        "MAE": mae,
        "MSE": mse,
        "RMSE": rmse,
        "R2 Score": r2
    }

    pd.to_pickle(metrics, "data/metrics.pkl")
    print("Model Evaluation")
    print("MAE      :", round(mae, 3))
    print("MSE      :", round(mse, 3))
    print("RMSE     :", round(rmse, 3))
    print("R2 Score :", round(r2, 3))
    return metrics

if __name__ == "__main__":
    run()