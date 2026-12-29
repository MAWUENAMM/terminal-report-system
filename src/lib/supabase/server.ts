import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { configured, setupMessage, supabaseKey, supabaseUrl } from "./config";
export async function serverClient() {
  if (!configured) throw new Error(setupMessage);
  const jar = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        try {
          items.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          /* Middleware persists refresh cookies for Server Components. */
        }
      },
    },
  });
}
