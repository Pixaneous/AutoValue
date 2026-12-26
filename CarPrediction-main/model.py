import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor

def run():
    data = pd.read_pickle("data/split.pkl")
    X_train = data["X_train"]
    X_test = data["X_test"]
    y_train = data["y_train"]
    y_test = data["y_test"]
    model = RandomForestRegressor(
        n_estimators=100,
        random_state=42
    )
    model.fit(X_train, y_train)
    joblib.dump(model, "data/model.pkl")
    return model


if __name__ == "__main__":

    model = run()
    data = pd.read_pickle("data/split.pkl")
    X_train = data["X_train"]
    y_train = data["y_train"]
    score = model.score(X_train, y_train)
    print("Training R² Score:", score)