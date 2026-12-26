import pandas as pd
import joblib
import math

from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import GridSearchCV
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)


def run():

    data = pd.read_pickle("data/split.pkl")
    X_train = data["X_train"]
    X_test = data["X_test"]
    y_train = data["y_train"]
    y_test = data["y_test"]

    model = RandomForestRegressor(random_state=42)

    # Parameter Grid
    param_grid = {
        "n_estimators": [50, 100, 200],
        "max_depth": [5, 10, 15, None],
        "min_samples_split": [2, 5, 10],
        "min_samples_leaf": [1, 2, 4]
    }

    grid = GridSearchCV(
        estimator=model,
        param_grid=param_grid,
        cv=5,
        scoring="r2"
    )

    print("Training... Please wait.")

    grid.fit(X_train, y_train)
    best_model = grid.best_estimator_
    joblib.dump(best_model, "data/best_model.pkl")


    prediction = best_model.predict(X_test)

    mae = mean_absolute_error(y_test, prediction)
    mse = mean_squared_error(y_test, prediction)
    rmse = math.sqrt(mse)
    r2 = r2_score(y_test, prediction)

    print("Best Parameters")
    print(grid.best_params_)
    print("Best Cross Validation Score")
    print(round(grid.best_score_, 3))

    print("Test Results")
    print("MAE :", round(mae, 3))
    print("MSE :", round(mse, 3))
    print("RMSE:", round(rmse, 3))
    print("R2  :", round(r2, 3))
    return best_model

if __name__ == "__main__":

    run()