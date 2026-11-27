import os
import numpy as np
import pandas as pd
from sentence_transformers import SentenceTransformer

MODEL_NAME = "all-MiniLM-L6-v2"
BATCH_SIZE = 64
MAX_SEQ_LENGTH = 256


def main():
    clean_name = MODEL_NAME.replace("/", "_")
    output_file = f"embeddings_{clean_name}.npy"

    if os.path.exists(output_file):
        print(f"'{output_file}' already exists. Skipping encoding.")
        return

    print("Loading clauses.parquet...")
    df = pd.read_parquet("clauses.parquet")

    print(f"Loading '{MODEL_NAME}' (max_seq_length={MAX_SEQ_LENGTH})...")
    model = SentenceTransformer(MODEL_NAME)
    model.max_seq_length = MAX_SEQ_LENGTH

    print(f"Encoding {len(df)} clauses (batch_size={BATCH_SIZE}, normalized)...")
    embeddings = model.encode(
        df["text"].tolist(),
        batch_size=BATCH_SIZE,
        show_progress_bar=True,
        normalize_embeddings=True,
    ).astype(np.float32)

    np.save(output_file, embeddings)
    if not os.path.exists("embeddings.npy"):
        np.save("embeddings.npy", embeddings)
    print(f"Saved {embeddings.shape} embeddings to '{output_file}'.")


if __name__ == "__main__":
    main()
