import os
import pandas as pd


def run():
    csv_path = "data/car_data.csv" if os.path.exists("data/car_data.csv") else "data/car data.csv"
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Neither data/car_data.csv nor data/car data.csv was found.")
    df: pd.DataFrame = pd.read_csv(csv_path)

    print("First 10 rows:")
    print(df.head(10))
    print("\nShape:", df.shape)
    print("\nColumns:", df.columns.tolist())
    print("\nInfo:")
    print(df.info())
    print("\nSummary Statistics:")
    print(df.describe())
    df.to_pickle("data/load.pkl")
    print("\nDataset successfully loaded and saved to data/load.pkl")


if __name__ == "__main__":
    run()

