# Supabase Setup for LegalLens

LegalLens now includes native Supabase support for **Authentication**, **Cloud Contract Vault (PostgreSQL)**, **Contract File Storage (PDF Uploads)**, and **pgvector Clause Search**.

---

## 1. Quick Setup (3 Steps)

### Step 1: Create a Supabase Project
1. Sign up / log in to [supabase.com](https://supabase.com).
2. Click **New Project** and name it `LegalLens`.
3. In **Project Settings** $\rightarrow$ **API**, copy your **Project URL** and **Anon Key**.

### Step 2: Configure Environment Variables
In [frontend/.env](file:///d:/Legal/frontend/.env):
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

*(Optional)* For the Python backend:
```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### Step 3: Run Database & Storage Schema
Open the **SQL Editor** in your Supabase dashboard and run the complete SQL script located at:
👉 [supabase/schema.sql](file:///d:/Legal/supabase/schema.sql)

This script sets up:
- `profiles` table with automatic user creation trigger on signup.
- `contracts` table for the Contract Vault with Row-Level Security (RLS).
- `clauses` table with 384-dimensional `pgvector` HNSW indexes and `search_clauses()` function.
- `contracts` Storage Bucket with user isolation policies.

---

## 2. Integrated Features

| Feature | Local Behavior | With Supabase Configured |
|---|---|---|
| **User Authentication** | Local / Custom auth server | Supabase Email/Password + Google OAuth with automatic JWT session management |
| **Contract Vault** | Browser `localStorage` | Cloud PostgreSQL `contracts` table synced with RLS |
| **Document Storage** | In-memory / temporary | Supabase Storage (`contracts` bucket) with secure signed URLs |
| **Vector Search** | In-memory NumPy / FAISS | Scalable PostgreSQL `pgvector` via `search_clauses` RPC |

---

## 3. Key Files Added

- [frontend/src/services/supabase.js](file:///d:/Legal/frontend/src/services/supabase.js) – Client initialization, auth helpers, storage uploads, and vault queries.
- [supabase/schema.sql](file:///d:/Legal/supabase/schema.sql) – Full schema with RLS, triggers, storage bucket, and pgvector search.
- [frontend/.env.example](file:///d:/Legal/frontend/.env.example) – Template for frontend environment variables.
- [backend/supabase_client.py](file:///d:/Legal/backend/supabase_client.py) – Optional Python backend client for pgvector RPC and server-side data persistence.
