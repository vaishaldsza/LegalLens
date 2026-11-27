import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

/**
 * Returns true if valid Supabase environment variables are present.
 */
export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith("https://") &&
    supabaseUrl.includes(".supabase.co") &&
    !supabaseUrl.includes("your-project-id")
  );
};

/**
 * Supabase client instance. If not configured, defaults to a safe mock/fallback
 * so app imports do not crash when environment variables are omitted.
 */
export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/* ══════════════════════════════════════════════════════════════════
   AUTHENTICATION HELPERS
   ══════════════════════════════════════════════════════════════════ */

/**
 * Register a new user with email, password, and optional full name.
 */
export async function signUpWithEmail(email, password, fullName = "") {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },
    },
  });

  if (error) throw error;
  return data;
}

/**
 * Sign in with email and password.
 */
export async function signInWithEmail(email, password) {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;
  return data;
}

/**
 * Sign in using Google OAuth provider.
 */
export async function signInWithGoogle() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/dashboard`,
    },
  });

  if (error) throw error;
  return data;
}

/**
 * Sign out the currently logged in user.
 */
export async function signOutUser() {
  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }
  localStorage.removeItem("userInfo");
}

/**
 * Get current user session.
 */
export async function getCurrentSession() {
  if (!isSupabaseConfigured()) return null;
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

/**
 * Get current authenticated user details.
 */
export async function getCurrentUser() {
  if (!isSupabaseConfigured()) return null;
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/**
 * Subscribe to Supabase auth state changes (login, logout, token refresh).
 */
export function onAuthStateChange(callback) {
  if (!isSupabaseConfigured()) return { data: { subscription: { unsubscribe: () => {} } } };
  return supabase.auth.onAuthStateChange(callback);
}

/* ══════════════════════════════════════════════════════════════════
   CONTRACT VAULT & STORAGE HELPERS
   ══════════════════════════════════════════════════════════════════ */

/**
 * Upload a contract PDF/document file to the Supabase Storage bucket.
 */
export async function uploadContractFile(file, userId) {
  if (!isSupabaseConfigured()) return null;

  const fileExt = file.name.split(".").pop();
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
  const filePath = `${userId}/${fileName}`;

  const { data, error } = await supabase.storage
    .from("contracts")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (error) throw error;
  return filePath;
}

/**
 * Retrieve a secure signed URL to download or preview a stored contract.
 */
export async function getContractSignedUrl(storagePath, expiresIn = 3600) {
  if (!isSupabaseConfigured() || !storagePath) return null;

  const { data, error } = await supabase.storage
    .from("contracts")
    .createSignedUrl(storagePath, expiresIn);

  if (error) throw error;
  return data?.signedUrl;
}

/**
 * Save an analyzed contract and its metrics to Supabase 'contracts' table.
 */
export async function saveContractToSupabase(analysisData, storagePath = null) {
  if (!isSupabaseConfigured()) return null;

  const user = await getCurrentUser();
  if (!user) return null;

  const record = {
    user_id: user.id,
    filename: analysisData.filename ?? "Unnamed Contract",
    storage_path: storagePath,
    overall_score: analysisData.overall_score ?? 0,
    risk_label: analysisData.risk_label ?? "Unknown",
    high_risk_count: analysisData.high_risk_count ?? (analysisData.clauses?.filter(c => c.risk_level === "high-risk" || c.risk_level === "high").length ?? 0),
    warning_count: analysisData.warning_count ?? (analysisData.clauses?.filter(c => c.risk_level === "warning").length ?? 0),
    traps_count: analysisData.trap_chains?.length ?? 0,
    analysis_data: analysisData,
    analyzed_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("contracts")
    .insert([record])
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Fetch all contracts stored for the authenticated user.
 */
export async function fetchUserContracts() {
  if (!isSupabaseConfigured()) return [];

  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("contracts")
    .select("*")
    .order("analyzed_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Delete a contract record and its corresponding storage file.
 */
export async function deleteContractFromSupabase(contractId, storagePath = null) {
  if (!isSupabaseConfigured()) return;

  if (storagePath) {
    try {
      await supabase.storage.from("contracts").remove([storagePath]);
    } catch (_) {
      // Continue even if file delete fails
    }
  }

  const { error } = await supabase
    .from("contracts")
    .delete()
    .eq("id", contractId);

  if (error) throw error;
}
