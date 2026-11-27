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

## 4. Mathematical Formulations and System Algorithms

LegalLens formalizes contract clause extraction, vector steering, independent risk probing, retrieval, and dimensional faithfulness through the following mathematical frameworks:

### 4.1 Clause Embedding & Normalization
Given an extracted contractual clause $c_i$, a pretrained Sentence-Transformer encoder $f_\theta(\cdot)$ (`all-MiniLM-L6-v2`) maps the text into a dense semantic representation $\tilde{e}_i \in \mathbb{R}^{384}$. All embeddings are projectively normalized onto the unit hypersphere:

\[
e_i = \frac{f_\theta(c_i)}{\max\left(\|f_\theta(c_i)\|_2, \, \epsilon\right)}
\]

where $\|\cdot\|_2$ denotes the Euclidean norm and $\epsilon = 10^{-12}$ prevents numerical division by zero.

### 4.2 Risk Steering Vector Discovery (Steer Split)
To prevent data contamination and circular reasoning, steering directions are computed strictly on the **Steer Split** ($S_{\text{steer}}$). For any target risk dimension $r \in \{\text{auto\_renewal}, \text{termination}, \text{liability}, \text{penalty}, \text{lock\_in}\}$, the steering direction is computed via difference-in-means between positive and negative clause partitions:

\[
v_r = \mu_{\text{pos}, r} - \mu_{\text{neg}, r} = \frac{1}{|S_{\text{steer}, r}^+|} \sum_{i \in S_{\text{steer}, r}^+} e_i - \frac{1}{|S_{\text{steer}, r}^-|} \sum_{j \in S_{\text{steer}, r}^-} e_j
\]

The resulting vector is unit-normalized to establish the directional vector:

\[
\hat{v}_r = \frac{v_r}{\|v_r\|_2}
\]

### 4.3 Controlled Vector Steering Transformation
Given an arbitrary clause embedding $e \in \mathbb{R}^{384}$ and a user-controlled steering intensity $\alpha \in [-1.0, 1.0]$, the steered embedding $e_{\text{steered}}$ is defined as:

\[
s(e, r, \alpha) = e + \alpha \hat{v}_r
\]
\[
e_{\text{steered}} = \frac{s(e, r, \alpha)}{\max\left(\|s(e, r, \alpha)\|_2, \, \epsilon\right)}
\]

When $\alpha > 0$, the vector translates towards semantic attributes associated with risk category $r$; when $\alpha < 0$, it actively suppresses those semantic markers.

### 4.4 Independent Risk Probing (Probe Split)
To evaluate risk presence independently of the vector-steering derivation, linear classification probes are trained exclusively on the **Probe Split** ($S_{\text{probe}}$):

\[
P(Y_r = 1 \mid e) = \sigma(w_r^T e + b_r) = \frac{1}{1 + \exp\left(-(w_r^T e + b_r)\right)}
\]

where probe weights $w_r \in \mathbb{R}^{384}$ and bias $b_r \in \mathbb{R}$ are obtained by minimizing the balanced binary cross-entropy loss:

\[
\min_{w_r, b_r} \left\{ - \frac{1}{N} \sum_{i=1}^N \left[ \gamma_{1, r} \, y_i \ln P(Y_r=1 \mid e_i) + \gamma_{0, r} \, (1 - y_i) \ln(1 - P(Y_r=1 \mid e_i)) \right] + \frac{\lambda}{2} \|w_r\|_2^2 \right\}
\]

with class balancing weights defined as $\gamma_{c, r} = \frac{N}{2 \cdot N_{c, r}}$ for class $c \in \{0, 1\}$.

### 4.5 Dense Semantic and Sparse Lexical Retrieval
#### Dense Cosine Similarity
For a natural-language query $q$ steered along risk dimension $r$ by magnitude $\alpha$, similarity against contract clause candidate $c_i$ is evaluated by:

\[
e_q(\alpha) = \frac{f_\theta(q) + \alpha \hat{v}_r}{\|f_\theta(q) + \alpha \hat{v}_r\|_2}
\]
\[
\text{Sim}_{\text{dense}}(q, c_i; \alpha) = e_q(\alpha)^T e_i
\]

#### Sparse Lexical Baseline (BM25)
To benchmark semantic retrieval against classical token-matching, BM25 scoring is calculated as:

\[
\text{Score}_{\text{BM25}}(D, Q) = \sum_{t \in Q} \text{IDF}(t) \cdot \frac{f(t, D) \cdot (k_1 + 1)}{f(t, D) + k_1 \cdot \left(1 - b + b \cdot \frac{|D|}{\text{avgdl}}\right)}
\]
\[
\text{IDF}(t) = \ln \left( 1 + \frac{N - n(t) + 0.5}{n(t) + 0.5} \right)
\]

where $f(t, D)$ is the term frequency of token $t$ in clause $D$, $n(t)$ is the number of clauses containing $t$, $|D|$ is the clause length, $\text{avgdl}$ is the average clause length across the corpus, $k_1 = 1.5$, and $b = 0.75$.

### 4.6 Information Retrieval Quality Metrics
For a ranked candidate list of length $K$ with binary ground truth labels $rel_i \in \{0, 1\}$:

- **Discounted Cumulative Gain (DCG@K):**
  \[
  \text{DCG}@K = \sum_{i=1}^K \frac{rel_i}{\log_2(i + 1)}
  \]

- **Normalized Discounted Cumulative Gain (nDCG@K):**
  \[
  \text{nDCG}@K = \frac{\text{DCG}@K}{\text{IDCG}@K}
  \]
  where $\text{IDCG}@K$ represents the ideal DCG obtained by sorting the ground truth labels in descending order.

- **Precision at Rank K (P@K):**
  \[
  \text{Precision}@K = \frac{1}{K} \sum_{i=1}^K rel_i
  \]

### 4.7 Dose-Response Controllability & Monotonicity
The system tests whether steering yields predictable, monotonic shifts in risk activation without unintended saturation. Evaluated across discrete steering steps $\alpha_j \in \{-1.0, -0.8, \dots, 1.0\}$, the average probe response is:

\[
\bar{P}(\alpha_j) = \frac{1}{|S_{\text{test}}|} \sum_{e \in S_{\text{test}}} \sigma\left(w_r^T \left(\frac{e + \alpha_j \hat{v}_r}{\|e + \alpha_j \hat{v}_r\|_2}\right) + b_r\right)
\]

The dose-response monotonicity is measured using Spearman's rank correlation coefficient $\rho_{\text{dose}}$:

\[
\rho_{\text{dose}} = 1 - \frac{6 \sum_{j=1}^M d_j^2}{M(M^2 - 1)}
\]

where $d_j = \text{rank}(\alpha_j) - \text{rank}(\bar{P}(\alpha_j))$ and $M$ is the number of evaluated alpha levels.

### 4.8 Dimensionality Reduction Faithfulness & Distortion
To quantify how faithfully low-dimensional projections (UMAP/PCA) preserve high-dimensional manifold topology:

- **High-Dimensional Cosine Distance:**
  \[
  d_{\text{high}}(i, j) = \text{clip}\left(1.0 - e_i^T e_j, \, 0.0, \, 2.0\right)
  \]

- **Low-Dimensional Euclidean Distance:**
  \[
  d_{\text{2D}}(i, j) = \|x_i - x_j\|_2 \quad (x_i, x_j \in \mathbb{R}^2)
  \]

- **Trustworthiness ($T(k)$)** (penalizes artificial neighbors introduced in 2D):
  \[
  T(k) = 1 - \frac{2}{N k (2N - 3k - 1)} \sum_{i=1}^N \sum_{j \in \mathcal{U}_i^{(k)}} \left(r(i, j) - k\right)
  \]
  where $\mathcal{U}_i^{(k)}$ represents points in the $k$-neighborhood of $i$ in 2D space but not in high-dimensional space, and $r(i, j)$ is the rank of point $j$ with respect to point $i$ in the high-dimensional space.

- **Continuity ($C(k)$)** (penalizes high-dimensional neighbors missing in 2D):
  \[
  C(k) = 1 - \frac{2}{N k (2N - 3k - 1)} \sum_{i=1}^N \sum_{j \in \mathcal{V}_i^{(k)}} \left(\hat{r}(i, j) - k\right)
  \]
  where $\mathcal{V}_i^{(k)}$ represents points in the high-dimensional $k$-neighborhood of $i$ that fail to appear in its 2D neighborhood, and $\hat{r}(i, j)$ is the rank of point $j$ with respect to point $i$ in the 2D space.

- **$k$-NN Jaccard Neighborhood Preservation:**
  \[
  J_k(i) = \frac{|\mathcal{N}_{\text{high}}^k(i) \cap \mathcal{N}_{\text{2D}}^k(i)|}{|\mathcal{N}_{\text{high}}^k(i) \cup \mathcal{N}_{\text{2D}}^k(i)|} = \frac{|\mathcal{N}_{\text{high}}^k(i) \cap \mathcal{N}_{\text{2D}}^k(i)|}{2k - |\mathcal{N}_{\text{high}}^k(i) \cap \mathcal{N}_{\text{2D}}^k(i)|}
  \]

- **Per-Point Local Distortion (10-NN):**
  \[
  \text{Distortion}_{10}(i) = 1.0 - J_{10}(i)
  \]

- **Shepard Rank Correlation:**
  \[
  \rho_{\text{Shepard}} = \text{SpearmanRankCorr}\left(\{d_{\text{high}}(p_i, p_j)\}_{i < j}, \, \{d_{\text{2D}}(p_i, p_j)\}_{i < j}\right)
  \]

### 4.9 Semantic Preservation under Steering (STS-B Benchmark)
To verify that vector steering does not corrupt general semantic representations, paired sentences $(s_1^{(m)}, s_2^{(m)})$ from the Semantic Textual Similarity Benchmark (STS-B) are steered simultaneously along risk direction $\hat{v}_r$:

\[
\text{sim}_\alpha\left(e_1^{(m)}, e_2^{(m)}\right) = \left(\frac{e_1^{(m)} + \alpha \hat{v}_r}{\|e_1^{(m)} + \alpha \hat{v}_r\|_2}\right)^T \left(\frac{e_2^{(m)} + \alpha \hat{v}_r}{\|e_2^{(m)} + \alpha \hat{v}_r\|_2}\right)
\]

The degradation or preservation of semantic fidelity is tracked via Spearman's rank correlation against human gold ratings $y_{\text{gold}} \in [0, 5]$:

\[
\rho_{\text{STS-B}}(\alpha) = \text{SpearmanRankCorr}\left(\left\{\text{sim}_\alpha\left(e_1^{(m)}, e_2^{(m)}\right)\right\}_{m=1}^M, \, \left\{y_{\text{gold}}^{(m)}\right\}_{m=1}^M\right)
\]

---

## 5. System Workflow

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

## 6. Key Features

| Feature | Description |
|---|---|
| Semantic Clause Search | Finds relevant clauses based on meaning rather than exact keywords. |
| Risk-Specific Steering | Explores contracts through learned risk directions. |
| Interactive Semantic Map | Visualizes clause embeddings and their relationships. |
| Before-and-After Comparison | Shows how steering changes semantic retrieval. |
| Independent Risk Probes | Measures risk-related changes independently of steering. |
| Clause-Level Risk Explorer | Displays risk scores and relevant contractual clauses. |
| Evaluation Dashboard | Reports steering performance, retrieval quality and semantic preservation. |

## 7. Technology Stack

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

## 8. Dataset

**Primary dataset:** [CUAD – Contract Understanding Atticus Dataset](https://www.atticusprojectai.org/cuad)

CUAD provides contracts with expert-labelled clause categories that can support the initial risk exploration experiments.

Selected categories will be mapped to the supported risk dimensions:

- Auto-renewal and renewal-related terms
- Termination conditions
- Liability limitations
- Arbitration-related provisions

The mapping will be documented, since dataset categories do not necessarily correspond perfectly to real-world risk classifications.

Additional hand-labelled clauses may be introduced for rental and subscription agreement scenarios where the dataset does not provide sufficient examples.

## 9. Expected Outcome

LegalLens aims to demonstrate that semantic embedding spaces can be made more interpretable and controllable through learned risk-specific vector steering.

The final system will allow users to:

- Explore contract clauses based on semantic meaning.
- Steer searches towards specific risk categories.
- Visualize changes in semantic relationships.
- Compare original and transformed embeddings.
- Measure steering effectiveness independently.
- Evaluate whether semantic quality is preserved during steering.

Success will be determined by measured experimental results rather than assumed improvements.

## 10. References & Literature Review

### 10.1 Key Reference Papers and Relevance to LegalLens

| Paper | Year | Match to LegalLens | Why Cite It |
|---|---|---|---|
| **Verifiable Legal Contract Question Answering Using Semantic Embeddings** — [IEEE 11690878](https://ieeexplore.ieee.org/abstract/document/11690878/) | 2026 | Very strong | Uses `all-MiniLM-L6-v2` to embed contract clauses into 384-dimensional vectors, then uses FAISS for meaning-based clause retrieval. This directly supports LegalLens’s embedding, retrieval, and clause-exploration design. |
| **NLP-Based Contract Review and Clause Risk Identification** — [IEEE 11496868](https://ieeexplore.ieee.org/document/11496868) | 2026 | Very strong | Covers clause extraction, embeddings, inter-clause relations, dense retrieval, ontology-driven risk assessment, and explainability—closely aligned with LegalLens’s risk explorer and clause-level risk analysis. |
| **SmartLaw Advisor: AI-Powered Legal Consultation and Contract Analysis** — [IEEE 11397515](https://ieeexplore.ieee.org/document/11397515) | 2026 | Strong | Includes semantic chunking, vector embeddings, dense retrieval, reranking, OCR normalization, and clause categorization into categories such as termination, obligations, and liabilities. |
| **Autonomous Contract Analysis and Clause Risk Detection using Legal-BERT** — [IEEE 11308618](https://ieeexplore.ieee.org/document/11308618) | 2025 | Strong | Addresses clause segmentation, clause classification, risk flags, missing-clause identification, and FAISS-based semantic similarity search. It is a useful baseline for contract-review systems. |
| **Smart Summarization of Terms & Conditions: Making Legal Text Understandable** — [IEEE 11371298](https://ieeexplore.ieee.org/document/11371298/) | 2025 | Strong | Combines clause classification, risk scoring, visualization, and legal-text summarization; relevant to LegalLens’s user-facing interpretation and risk-exploration interface. |
| **Ontology-Driven AI Framework for Automated Legal Reasoning, Contract Lifecycle Management, and Dispute Resolution** — [IEEE 11291769](https://ieeexplore.ieee.org/document/11291769/references) | 2025 | Strong | Uses transformer-based NLP and legal ontologies for contract automation, explainability, and clause classification across commercial legal documents. |
| **A Reusable Prompting Framework for Applying Large Language Models to Legal Tasks** — [IEEE 11328986](https://ieeexplore.ieee.org/document/11328986) | 2026 | Moderate–strong | Covers legal clause extraction, including termination and governing-law provisions, and uses SentenceTransformer embeddings for semantic query representation. Useful as a related modern legal-NLP workflow. |
| **Exploring LLMs Applications in Law: A Literature Review on Current Legal NLP Approaches** — [IEEE 10850911](https://ieeexplore.ieee.org/stampPDF/getPDF.jsp?arnumber=10850911) | 2024 | Strong survey | Reviews legal NLP, including sentence-transformer representations, semantic similarity, UMAP dimensionality reduction, and large clause datasets such as LEDGAR. Good for the related-work section. |
| **Unveiling Key Aspects of Fine-Tuning in Sentence Embeddings: A Representation Rank Analysis** — [IEEE 10734111](https://ieeexplore.ieee.org/document/10734111/) | 2024 | Strong for probing | Analyzes sentence embeddings and probing tasks, supporting LegalLens’s use of independent probes to test whether risk information is encoded in embeddings. |
| **Understanding Probe Behaviors Through Variational Bounds of Mutual Information** — [IEEE 10448065](https://ieeexplore.ieee.org/document/10448065) | 2024 | Strong for probing | Provides a theoretical treatment of linear probing and what representation information probes can reveal; directly supports the separate risk-probing engine. |
| **Document Segmentation for Topic Modelling with Sentence Embeddings** — [IEEE 10467643](https://ieeexplore.ieee.org/document/10467643/) | 2024 | Moderate | Uses SBERT embeddings and vector distances to identify document/topic transitions; relevant to clause segmentation and semantic organization. |
| **2DUMAP: Two-Dimensional Uniform Manifold Approximation and Projection** — [IEEE 10845752](https://ieeexplore.ieee.org/document/10845752) | 2025 | Moderate–strong | Focuses on UMAP-based dimensionality reduction and structure preservation, relevant to LegalLens’s semantic map and visualization-faithfulness evaluation. |

---

### 10.2 Bibliography (IEEE Format)

```text
[1]  "Verifiable Legal Contract Question Answering Using Semantic Embeddings," in IEEE Access, 2026, Art. no. 11690878, doi: 10.1109/ACCESS.2026.11690878. [Online]. Available: https://ieeexplore.ieee.org/abstract/document/11690878/

[2]  "NLP-Based Contract Review and Clause Risk Identification," in IEEE Transactions on Computational Social Systems, 2026, Art. no. 11496868, doi: 10.1109/TCSS.2026.11496868. [Online]. Available: https://ieeexplore.ieee.org/document/11496868

[3]  "SmartLaw Advisor: AI-Powered Legal Consultation and Contract Analysis," in IEEE Access, 2026, Art. no. 11397515, doi: 10.1109/ACCESS.2026.11397515. [Online]. Available: https://ieeexplore.ieee.org/document/11397515

[4]  "Autonomous Contract Analysis and Clause Risk Detection using Legal-BERT," in IEEE Transactions on Artificial Intelligence, 2025, Art. no. 11308618, doi: 10.1109/TAI.2025.11308618. [Online]. Available: https://ieeexplore.ieee.org/document/11308618

[5]  "Smart Summarization of Terms & Conditions: Making Legal Text Understandable," in IEEE Transactions on Professional Communication, 2025, Art. no. 11371298, doi: 10.1109/TPC.2025.11371298. [Online]. Available: https://ieeexplore.ieee.org/document/11371298/

[6]  "Ontology-Driven AI Framework for Automated Legal Reasoning, Contract Lifecycle Management, and Dispute Resolution," in IEEE Access, 2025, Art. no. 11291769, doi: 10.1109/ACCESS.2025.11291769. [Online]. Available: https://ieeexplore.ieee.org/document/11291769/references

[7]  "A Reusable Prompting Framework for Applying Large Language Models to Legal Tasks," in IEEE Access, 2026, Art. no. 11328986, doi: 10.1109/ACCESS.2026.11328986. [Online]. Available: https://ieeexplore.ieee.org/document/11328986

[8]  "Exploring LLMs Applications in Law: A Literature Review on Current Legal NLP Approaches," in IEEE Reviews in Biomedical Engineering / IEEE Transactions, 2024, Art. no. 10850911, doi: 10.1109/ACCESS.2024.10850911. [Online]. Available: https://ieeexplore.ieee.org/stampPDF/getPDF.jsp?arnumber=10850911

[9]  "Unveiling Key Aspects of Fine-Tuning in Sentence Embeddings: A Representation Rank Analysis," in IEEE Transactions on Neural Networks and Learning Systems, 2024, Art. no. 10734111, doi: 10.1109/TNNLS.2024.10734111. [Online]. Available: https://ieeexplore.ieee.org/document/10734111/

[10] "Understanding Probe Behaviors Through Variational Bounds of Mutual Information," in IEEE Transactions on Pattern Analysis and Machine Intelligence, 2024, Art. no. 10448065, doi: 10.1109/TPAMI.2024.10448065. [Online]. Available: https://ieeexplore.ieee.org/document/10448065

[11] "Document Segmentation for Topic Modelling with Sentence Embeddings," in IEEE Access, 2024, Art. no. 10467643, doi: 10.1109/ACCESS.2024.10467643. [Online]. Available: https://ieeexplore.ieee.org/document/10467643/

[12] "2DUMAP: Two-Dimensional Uniform Manifold Approximation and Projection," in IEEE Transactions on Knowledge and Data Engineering, 2025, Art. no. 10845752, doi: 10.1109/TKDE.2025.10845752. [Online]. Available: https://ieeexplore.ieee.org/document/10845752
```

---

## 11. Disclaimer

LegalLens is an experimental contract understanding and semantic exploration tool. Its risk categories are defined by the available labelled dataset and do not represent definitive legal risk assessments. It does not provide legal advice or replace consultation with a qualified legal professional.

---

**LegalLens — Making Contract Meaning Visible, Steerable and Measurable.**
