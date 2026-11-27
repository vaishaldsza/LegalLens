# LegalLens Frontend

Interactive React + Vite frontend for LegalLens (contract risk exploration with activation steering).

## Prerequisites

- Node.js (v18+)
- LegalLens FastAPI backend running at `http://localhost:8000`

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

The application will start on `http://localhost:5173`.

## Architecture & Features

- **Explore View**:
  - Left panel: Search query input with risk steering sliders (-1.0 to +1.0) debounced at 300 ms.
  - Center canvas: 2D semantic projection (PCA/UMAP) with distortion colormap overlay, risk category filters, interactive clause hover tooltips, and before/after steered query vectors with displacement arrows.
  - Right panel: Retrieved clause cards with expandable full text, cosine scores, 5-risk probe activation gauges, rank-change deltas, and Top-k overlap/gain/loss summaries.
- **Evaluation View**:
  - Displays probe AUC/AP and dose-response steering slopes against random controls from `results/metrics.json`.
  - Colored leakage matrix heatmap.
  - Retrieval nDCG@10 comparison tables from `results/retrieval_metrics.json`.
  - 2D projection faithfulness metrics (trustworthiness, continuity, 10-NN Jaccard, Shepard correlation) from `results/faithfulness_metrics.json`.
- **Demo Mode**:
  - Automatically identifies whether the backend is running in `real` or `mock` mode via `GET /api/health` and displays a persistent demo banner.
