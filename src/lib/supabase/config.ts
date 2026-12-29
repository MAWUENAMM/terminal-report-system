// Fail closed when environment variables are missing: previews must never
// silently fall back to the production Supabase project.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

export const configured = Boolean(supabaseUrl && supabaseKey);
export const setupMessage = "Sign-in requires a Supabase connection. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in the app environment and rebuild.";

if (
  process.env.NEXT_PUBLIC_EDUREPORT_TESTING === "true" &&
  supabaseUrl !== "https://ymoyqresvsxetvnkwsxq.supabase.co"
) {
  throw new Error("EduReport testing preview must use the isolated staging Supabase project.");
}
