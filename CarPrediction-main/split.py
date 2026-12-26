import pandas as pd
from sklearn.model_selection import train_test_split


def run():
    df = pd.read_pickle("data/Encoding.pkl")
    print("Dataset Shape:", df.shape)
    y = df["Selling_Price"]
    X = df.drop("Selling_Price", axis=1)

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=42
    )

    data = {
        "X_train": X_train,
        "X_test": X_test,
        "y_train": y_train,
        "y_test": y_test
    }
    pd.to_pickle(data, "data/split.pkl")
    return data


if __name__ == "__main__":
    data = run()
    print("Train-Test Shapes")
    print("X_train:", data["X_train"].shape)
    print("X_test :", data["X_test"].shape)
    print("y_train:", data["y_train"].shape)
    print("y_test :", data["y_test"].shape)
    print("Feature Columns:")
    print(data["X_train"].columns.tolist())
    print("Data Types:")
    print(data["X_train"].dtypes)