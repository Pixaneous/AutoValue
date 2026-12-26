import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns


def run():
    df = pd.read_pickle("data/load.pkl")
    print(df.head(10))
    print(df.shape)
    print(df.columns)
    print(df.info())
    print(df.describe())

    # task 2
    print(df.isnull().sum())
    print("Duplicated rows:", df.duplicated().sum())
    print(df[['Selling_Price', 'Kms_Driven', 'Year']].describe())
    print("Zero or negative price:\n", df[df['Selling_Price'] <= 0])
    print("Zero kms driven:\n", df[df["Kms_Driven"] == 0])
    print("Future year:\n", df[df['Year'] > 2026])

    # Histogram
    plt.figure(figsize=(8, 5))
    plt.hist(df['Selling_Price'], bins=20, edgecolor="black")
    plt.title("Distribution of Selling Price")
    plt.xlabel("Selling price in lakhs")
    plt.ylabel("Number of cars")

    # Boxplots
    plt.figure(figsize=(6, 4))
    plt.boxplot(df['Selling_Price'])
    plt.title("Boxplot of Selling Price")
    plt.ylabel("Selling Price")

    plt.figure(figsize=(6, 4))
    plt.boxplot(df['Kms_Driven'])
    plt.title("Boxplot of Kms Driven")
    plt.ylabel("Kms Driven")

    plt.figure(figsize=(7, 5))
    plt.scatter(df["Present_Price"], df["Selling_Price"])
    plt.xlabel("Present Price")
    plt.ylabel("Selling Price")
    plt.title("Present Price vs Selling Price")

    plt.figure(figsize=(7, 5))
    plt.scatter(df["Year"], df["Selling_Price"])
    plt.xlabel("Year")
    plt.ylabel("Selling Price")
    plt.title("Year vs Selling Price")

    df["Car_Age"] = 2026 - df["Year"]
    plt.figure(figsize=(7, 5))
    plt.scatter(df["Car_Age"], df["Selling_Price"])
    plt.xlabel("Car Age")
    plt.ylabel("Selling Price")
    plt.title("Car Age vs Selling Price")

    # correlation heatmap
    numeric_df = df.select_dtypes(include=["number"])
    corr = numeric_df.corr()
    plt.figure(figsize=(8, 6))
    sns.heatmap(
        corr,
        annot=True,
        cmap='coolwarm',
        fmt=".2f"
    )
    plt.title("Correlation heatmap")
    plt.tight_layout()
    plt.show()


if __name__ == "__main__":
    run()