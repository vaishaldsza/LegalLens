# LegalLens
### A Steerable Semantic Space for Contract Risk Exploration

**Resurrect 2026 | Problem Statement 5: Embedding Model with Vector Steering and Semantic Space Visualizer**

> Don't just search a contract. Explore the risks hidden in its meaning.

## 1. Problem Statement

People regularly sign rental agreements, employment contracts, subscription agreements and online terms of service without fully understanding the obligations and risks contained within them.

Important clauses involving automatic renewals, termination conditions, financial penalties, arbitration and liability restrictions are often difficult to identify because legal documents use complex language, indirect wording and different expressions to describe similar concepts.

Traditional keyword-based search depends on exact words and phrases, while conventional embedding-based semantic search represents meaning in a high-dimensional vector space that is difficult for users to interpret or control.

Although embeddings can retrieve semantically similar clauses, users cannot easily explore how clauses relate to specific risk categories or deliberately steer the search towards the type of contractual risk they want to investigate.

**The core problem is the lack of an interpretable and controllable semantic space for exploring contract risks.**

## 2. Proposed Solution

LegalLens is an AI-powered contract risk exploration platform that transforms legal documents into an interactive, steerable semantic embedding space.

The system extracts individual clauses from contracts and converts them into numerical embeddings using a pretrained sentence-transformer model. Using labelled contract clauses, it learns separate semantic steering directions for specific risk categories, such as:

- Auto-renewal
- Termination conditions
- Liability
- Arbitration

Users can adjust the steering strength for a selected risk category and observe how semantic retrieval and clause relationships change.

An interactive semantic visualizer displays clauses as points in a reduced-dimensional space, allowing users to explore clusters, relationships and changes between original and steered representations.

A separate risk-probing model evaluates whether the steering operation actually moves embeddings towards the intended risk concept. This separation allows the system to measure steering effectiveness independently rather than evaluating a transformation using the same mechanism that created it.

LegalLens defines risk according to its labelled dataset and provides document understanding and exploration, not legal advice.

## 3. Solution Architecture

The architecture consists of six major stages:

1. Document ingestion and clause extraction
2. Embedding generation
3. Risk-specific vector steering
4. Independent risk probing
5. Semantic space visualization and retrieval
6. Evaluation and quality verification

### High-Level Architecture

```mermaid
flowchart TD
    A["Contract Documents"] --> B["Document Ingestion"]
    B --> C["Clause Extraction"]
    C --> D["Pretrained Sentence Encoder"]
    D --> E["Clause Embeddings"]

    E --> F["Steer Split"]
    E --> G["Probe Split"]
    E --> H["Test Split"]

    F --> I["Learn Risk Steering Directions"]
    G --> J["Train Independent Risk Probes"]

    I --> K["Vector Steering Engine"]
    J --> L["Independent Risk Evaluation"]

    K --> M["Steered Embeddings"]
    M --> N["Semantic Retrieval"]
    M --> O["Semantic Space Visualizer"]

    N --> P["Before / After Results"]
    O --> P

    H --> Q["Evaluation Engine"]
    L --> Q
    P --> R["LegalLens Dashboard"]
    Q --> S["Evaluation Reports"]
```

### 3.1 Document Ingestion and Clause Extraction

The system accepts contract documents in PDF format.

- Extract text using PyMuPDF.
- Divide documents into individual clauses or meaningful text segments.
- Preserve document identifiers and page references.
- Prepare labelled clauses for embedding generation.

For the initial evaluation, LegalLens uses pre-extracted and labelled clauses from the CUAD dataset. PDF upload and extraction provide the live demonstration workflow.

### 3.2 Embedding Generation Engine

Each extracted clause is converted into a numerical vector using a pretrained sentence-transformer model.

**Primary encoder:** `all-MiniLM-L6-v2`

- Generates 384-dimensional sentence embeddings.
- Represents the semantic meaning of contract clauses.
- Provides the original, unmodified embedding space.
- Supplies vectors for steering, retrieval and visualization.

The original embeddings are retained as the reference representation for all comparisons.

### 3.3 Risk-Specific Vector Steering Engine

This is the core innovation of LegalLens.

The system learns a separate steering direction for each supported risk category using labelled examples from the steering dataset.

For a risk category, the steering direction is calculated using the difference between the mean embeddings of positive and negative examples:

\[
v_r = \mu_{positive,r} - \mu_{negative,r}
\]

Where:

- \(v_r\) is the steering direction for risk category \(r\).
- \(\mu_{positive,r}\) is the mean embedding of clauses labelled with that risk.
- \(\mu_{negative,r}\) is the mean embedding of clauses without that risk.

The user can control steering strength through an interactive slider.

\[
e_{steered} = e_{original} + \alpha \hat{v}_r
\]

Where:

- \(e_{original}\) is the original embedding.
- \(\hat{v}_r\) is the normalized risk-specific steering direction.
- \(\alpha\) is the user-controlled steering strength.

The system compares the original and transformed representations to understand how semantic retrieval changes as steering strength increases.

### 3.4 Independent Risk Probing Engine

To avoid circular evaluation, the risk probe is trained separately from the steering direction.

The labelled dataset is divided by contract into three non-overlapping subsets:

| Dataset split | Purpose | Approximate share |
|---|---|---:|
| Steering split | Learn risk-specific steering directions | 40% |
| Probe split | Train independent logistic-regression risk classifiers | 30% |
| Test split | Evaluate all reported results | 30% |

A separate logistic-regression probe is trained for each risk category using the probe split.

These classifiers remain independent of the steering-vector calculation and are used to measure changes in risk-related embedding scores.

**Important:** Clauses from the same contract must never appear in different splits. This prevents data leakage and produces a more reliable evaluation.

### 3.5 Semantic Space Visualizer

The visualizer makes the high-dimensional embedding space understandable through interactive 2D or 3D representations.

Using dimensionality reduction techniques such as UMAP or PCA, the system displays:

- Individual contract clauses as points.
- Clusters of semantically related clauses.
- Risk-specific semantic regions.
- Steering directions and their transformations.
- Original versus steered embedding positions.
- Changes in similarity and nearest-neighbour relationships.

Users can select a risk category, adjust its steering strength and explore how the semantic representation changes.

The visualizer also includes faithfulness measurements to determine how accurately the reduced-dimensional representation preserves relationships from the original embedding space.

### 3.6 Semantic Retrieval and Risk Explorer

The retrieval engine allows users to search contracts using natural-language queries.

For example:

**User query:** "What happens if I terminate this agreement early?"

LegalLens retrieves relevant clauses even when the document uses different terminology.

The risk explorer displays:

- Retrieved clause text.
- Document name and page reference.
- Similarity score.
- Independent risk-probe score.
- Original and steered ranking.
- Optional plain-English explanation.

Users can compare results before and after steering to understand which clauses become more or less relevant.

### 3.7 Evaluation and Verification Engine

The evaluation engine measures whether vector steering is controllable, predictable and preserves useful semantic information.

It compares three approaches:

1. **Unsteered baseline:** Original embeddings without transformation.
2. **Random-vector control:** Random steering vectors with equal norm.
3. **Proposed approach:** Learned risk-specific steering directions.

Evaluation metrics include:

| Evaluation objective | Metrics |
|---|---|
| Steering controllability | Dose-response curve, Spearman correlation |
| Predictability | R², variance across seeds and data splits |
| Off-target leakage | Changes in unrelated risk-probe scores |
| Retrieval quality | nDCG@10, Precision@K, Recall@K |
| Semantic preservation | k-NN overlap, STS-B |
| Visualization faithfulness | Trustworthiness, continuity |

The system also reports confidence intervals, dataset size, category-wise performance and failure cases.

## 4. System Workflow

```mermaid
flowchart TD
    A["Upload Contract"] --> B["Extract Clauses"]
    B --> C["Generate Embeddings"]
    C --> D["Select Risk Category"]
    D --> E["Adjust Steering Strength"]
    E --> F["Transform Embeddings"]
    F --> G["Calculate Semantic Similarity"]
    G --> H["Independent Risk Probing"]
    H --> I["Retrieve Relevant Clauses"]
    I --> J["Visualize Semantic Changes"]
    J --> K["Compare Original and Steered Results"]
    K --> L["Display Evaluation Metrics"]
```

## 5. Key Features

| Feature | Description |
|---|---|
| Semantic Clause Search | Finds relevant clauses based on meaning rather than exact keywords. |
| Risk-Specific Steering | Explores contracts through learned risk directions. |
| Interactive Semantic Map | Visualizes clause embeddings and their relationships. |
| Before-and-After Comparison | Shows how steering changes semantic retrieval. |
| Independent Risk Probes | Measures risk-related changes independently of steering. |
| Clause-Level Risk Explorer | Displays risk scores and relevant contractual clauses. |
| Evaluation Dashboard | Reports steering performance, retrieval quality and semantic preservation. |

## 6. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Tailwind CSS |
| Visualization | Plotly.js, UMAP |
| Backend | Python, FastAPI |
| Embedding Model | Sentence Transformers (`all-MiniLM-L6-v2`) |
| Vector Processing | NumPy, scikit-learn |
| Vector Search | FAISS |
| Document Processing | PyMuPDF |
| Evaluation | scikit-learn, SciPy |
| Database | PostgreSQL |
| Deployment | Docker |

## 7. Dataset

**Primary dataset:** [CUAD – Contract Understanding Atticus Dataset](https://www.atticusprojectai.org/cuad)

CUAD provides contracts with expert-labelled clause categories that can support the initial risk exploration experiments.

Selected categories will be mapped to the supported risk dimensions:

- Auto-renewal and renewal-related terms
- Termination conditions
- Liability limitations
- Arbitration-related provisions

The mapping will be documented, since dataset categories do not necessarily correspond perfectly to real-world risk classifications.

Additional hand-labelled clauses may be introduced for rental and subscription agreement scenarios where the dataset does not provide sufficient examples.

## 8. Expected Outcome

LegalLens aims to demonstrate that semantic embedding spaces can be made more interpretable and controllable through learned risk-specific vector steering.

The final system will allow users to:

- Explore contract clauses based on semantic meaning.
- Steer searches towards specific risk categories.
- Visualize changes in semantic relationships.
- Compare original and transformed embeddings.
- Measure steering effectiveness independently.
- Evaluate whether semantic quality is preserved during steering.

Success will be determined by measured experimental results rather than assumed improvements.

## 9. Disclaimer

LegalLens is an experimental contract understanding and semantic exploration tool. Its risk categories are defined by the available labelled dataset and do not represent definitive legal risk assessments. It does not provide legal advice or replace consultation with a qualified legal professional.

---

**LegalLens — Making Contract Meaning Visible, Steerable and Measurable.**
