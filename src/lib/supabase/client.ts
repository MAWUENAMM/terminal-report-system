import { createBrowserClient } from "@supabase/ssr";
import { configured, setupMessage, supabaseKey, supabaseUrl } from "./config";
export function browserClient() {
  if (!configured) throw new Error(setupMessage);
  return createBrowserClient(supabaseUrl, supabaseKey);
}
