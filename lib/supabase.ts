import { createClient, type SupabaseClient } from "@supabase/supabase-js"

// Both values are meant to be public: they ship to every visitor's browser.
// What each person can read or change is enforced by the database's row rules
// (supabase/migrations). Never put a secret or service_role key here.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://zuhacughnenhongixfre.supabase.co"
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_xYy_gCTN5FVDuJUxG8ShrA_TDMIYtu3"

let browserClient: SupabaseClient | null = null

/** The signed-in person's client. Browser only. */
export function supabase(): SupabaseClient {
  browserClient ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: "macrum_session" } })
  return browserClient
}

/** A client for one server request. `headers` is how agent keys and status links identify themselves. */
export function serverClient(headers: Record<string, string> = {}): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers, fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  })
}
