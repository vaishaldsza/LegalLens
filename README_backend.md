# LegalLens FastAPI Backend

Backend API for interactive contract risk exploration and activation steering.

## Run Command

Start the server using `uvicorn`:

```bash
uvicorn backend.main:app --reload --port 8000
```

- API Base: `http://localhost:8000`
- Interactive Swagger Docs: `http://localhost:8000/docs`

## Endpoints

- `GET /api/health` - Health check, runtime mode (`real` or `mock`), `mock_reason`, and missing artifacts.
- `GET /api/risks` - Risk categories, display names, and descriptions.
- `GET /api/map?method=pca` - 2D projection points for the test corpus with distortion (`method_used`, `method_note`).
- `POST /api/search` - Steered vs. unsteered retrieval comparison (`original`, `steered`, `query_point_before`, `query_point_after`, `rank_change`).
- `GET /api/eval` - Evaluation metrics from pipeline outputs.
- `GET /api/faithfulness` - 2D map faithfulness metrics.

## Rank Change Convention

For items returned in `/api/search` (`original` and `steered` lists):
- `rank_change = rank in the other list minus rank in this list`
- Positive means the item ranks higher (better) in this list.
- Negative means the item ranks lower in this list.
- `null` if the item is absent from the other list.

## Example `curl` for `/api/search`

```bash
curl -X POST "http://localhost:8000/api/search" \
     -H "Content-Type: application/json" \
     -d '{
       "query": "agreement renewal terms and notice requirements",
       "steer": {
         "auto_renewal": 0.5,
         "liability": -0.25
       },
       "k": 10,
       "method": "pca"
     }'
```
