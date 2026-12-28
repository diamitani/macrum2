import { supabase } from "@/lib/supabase"

/** fetch for our own /api routes. Proves who is signed in. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await supabase().auth.getSession()
  const headers = new Headers(init.headers)
  if (data.session) headers.set("Authorization", `Bearer ${data.session.access_token}`)
  return fetch(path, { ...init, headers })
}
