"""
main.py - Menu-driven driver for Used Car Price Prediction project.

Each task is implemented in its own file (task1_load.py ... task11_predict_new.py),
each exposing a run() function. This script just presents a menu and dispatches
to the right task, with basic checks for prerequisite files.
"""

import load
import EDA
import feature_eng
import Encoding
import split
import model
import predict
import evaluate
import tuning
import feature_imp
import new_predict


# Map menu option -> (task module, description, required file(s) that must already exist)
TASKS = {
    "1": ("Load Dataset", load, []),
    "2": ("Exploratory Data Analysis", EDA, ["data/load.pkl"]),
    "3": ("Feature Engineering", feature_eng, ["data/load.pkl"]),
    "4": ("Data Transformation / Encoding", Encoding, ["data/feature_eng.pkl"]),
    "5": ("Train-Test Split", split, ["data/Encoding.pkl"]),
    "6": ("Train Random Forest Model", model, ["data/split.pkl"]),
    "7": ("Predict on Test Set", predict, [("data/best_model.pkl", "data/model.pkl"), "data/split.pkl"]),
    "8": ("Evaluate Model", evaluate, ["data/predictions.pkl"]),
    "9": ("Hyperparameter Tuning (GridSearchCV)", tuning, ["data/split.pkl"]),
    "10": ("Feature Importance", feature_imp, [("data/best_model.pkl", "data/model.pkl"), "data/split.pkl"]),
    "11": ("Predict New Car Price", new_predict, [("data/best_model.pkl", "data/model.pkl"), "data/car_name_encoder.pkl", "data/split.pkl", "data/feature_eng.pkl"]),
}


def file_exists(path):
    """Check if a file exists without using the os module."""
    try:
        with open(path, "rb"):
            pass
        return True
    except FileNotFoundError:
        return False


def ensure_folder(path):
    """Create a folder if it doesn't exist, without using the os module."""
    from pathlib import Path
    Path(path).mkdir(parents=True, exist_ok=True)


def check_prerequisites(required_files):
    """Return a list of any required files that are missing."""
    missing = []
    for f in required_files:
        if isinstance(f, (list, tuple)):
            if not any(file_exists(item) for item in f):
                missing.append(" / ".join(f))
        elif not file_exists(f):
            missing.append(f)
    return missing


def print_menu():
    print("\n" + "=" * 55)
    print(" USED CAR PRICE PREDICTION - PROJECT MENU")
    print("=" * 55)
    for key in sorted(TASKS.keys(), key=lambda x: int(x)):
        desc, _, _ = TASKS[key]
        print(f"  {key:>2}. {desc}")
    print("   0. Exit")
    print("=" * 55)


def run_task(choice):
    desc, module, required_files = TASKS[choice]

    missing = check_prerequisites(required_files)
    if missing:
        print(f"\n[!] Cannot run '{desc}' yet. Missing prerequisite file(s):")
        for m in missing:
            print(f"    - {m}")
        print("    Please run the earlier task(s) that generate these files first.")
        return

    print(f"\n--- Running: {desc} ---")
    try:
        module.run()
        print(f"--- Done: {desc} ---")
    except Exception as e:
        print(f"[!] Error while running '{desc}': {e}")


def main():
    # Ensure expected folders exist so tasks can freely save into them
    ensure_folder("data")
    ensure_folder("models")

    while True:
        print_menu()
        choice = input("Select a task (0 to exit): ").strip()

        if choice == "0":
            print("Exiting. Goodbye!")
            raise SystemExit(0)

        if choice not in TASKS:
            print("[!] Invalid choice. Please select a valid option from the menu.")
            continue

        run_task(choice)


if __name__ == "__main__":
    main()