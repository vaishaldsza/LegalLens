# LegalLens FastAPI Backend

Production-grade Backend API for interactive contract risk exploration, activation steering, and end-to-end document intelligence.

## Run Command

Start the server using `uvicorn`:

```bash
python -m uvicorn backend.main:app --reload --port 8000
```

- API Base: `http://localhost:8000`
- Interactive Swagger Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`

## Environment Configuration

Copy `.env.example` to `.env`:

```env
PORT=8000
HOST=0.0.0.0
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000
VITE_API_BASE=http://localhost:8000
```

## API Endpoints

### 1. Document Ingestion & Live Risk Analysis
- `POST /api/upload` (and `POST /api/analyze-contract`):
  - Accepts `multipart/form-data` with `file` (PDF, DOCX, DOC, TXT).
  - Validates document size (max 25 MB) and file extension.
  - Page-by-page text extraction with PyMuPDF (`fitz`) and `python-docx`.
  - Automatic detection of scanned PDFs and OCR handling / reporting.
  - Context-aware contract clause segmentation.
  - Embeddings generated via Sentence Transformer (`all-MiniLM-L6-v2`, 384 dimensions).
  - Real-time scoring against 5 learned steering directions and independent logistic regression risk probes:
    - Auto-Renewal (`auto_renewal`)
    - Termination (`termination`)
    - Liability (`liability`)
    - Penalty (`penalty`)
    - Lock-in (`lock_in`)
  - Returns structured document health score, dominant risk, executive summary, category breakdown, and clause-level findings with exact page numbers.

### 2. Semantic Space & Steered Search
- `GET /api/health` - Runtime mode (`real`), status, and OCR availability.
- `GET /api/risks` - Risk categories, display metadata, icons, and descriptions.
- `GET /api/map?method=pca` - Dimensionality reduction (PCA / UMAP) with distortion metrics.
- `POST /api/search` - Steered vs. unsteered query retrieval comparison across CUAD test corpus.
- `GET /api/eval` - Measured benchmark evaluation metrics (dose-response curves, leakage matrix, retrieval nDCG, STS-B semantic preservation).
- `GET /api/faithfulness` - 2D map manifold preservation metrics (trustworthiness, continuity, Shepard correlation).

### 3. Rapid Knowledge Internalization (Resurrect 2026 Problem Statement 1)
- `POST /api/upload`:
  - Returns complete structured knowledge extraction:
    - **Parties & Roles**: Identified principal entities and aliases.
    - **Obligations**: Who must perform what, by when, and under which conditions.
    - **Rights & Entitlements**: Permissions, discretionary powers, license grants.
    - **Deadlines & Clocks**: Notice windows, cure periods, renewal cutoffs.
    - **Penalties & Liabilities**: Liquidated damages, default charges, uncapped liabilities.
    - **Conditions & Restrictions**: Non-competes, exclusivity, non-solicitation, territorial limits.
    - **Clause Relationships**: Cross-references, conditional dependencies, and detected contradictions.
    - **Contract Knowledge Graph**: Connected nodes and edges with original evidence links.
    - **Guided Knowledge Exploration**: 6-step cognitive reading journey.
    - **Knowledge Coverage Dashboard**: Document coverage %, ambiguity audit, 100% source trace verification.
    - **Internalization Evaluation**: Quantitative benchmark comparing Raw Document vs Conventional AI Summary vs LegalLens.
- `POST /api/knowledge/ask`:
  - Evidence-Based AI Assistant answering queries strictly based on contract clauses.
  - Every finding cited with `[Clause #X, Page Y]`.
  - Zero hallucination guarantee.
- `POST /api/knowledge/evaluate`:
  - Computes empirical evaluation metrics (Comprehension Accuracy, Decision Quality, Task Completion Time, NASA-TLX Cognitive Load, 48-Hour Retention).

## Example Upload Request

```bash
curl -X POST "http://localhost:8000/api/upload" \
     -F "file=@path/to/contract.pdf"
```
