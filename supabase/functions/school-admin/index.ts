// Privileged Auth operations stay inside Supabase. No service key is returned to the app.
import { createClient } from "npm:@supabase/supabase-js@2.117.2";
const url = Deno.env.get("SUPABASE_URL")!;
const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-setup-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const roles = ["ADMIN", "ACCOUNTANT", "HEADTEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER"];
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}
function check(error: any) {
  if (error) throw new Error(error.message);
}
function value(x: unknown, min = 1, max = 150) {
  if (typeof x !== "string" || x.trim().length < min || x.trim().length > max)
    throw new Error("A required field is missing or invalid.");
  return x.trim();
}
function email(x: unknown) {
  const e = value(x, 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    throw new Error("Enter a valid email address.");
  return e;
}
function normalizedPhone(input: unknown) {
  if (input == null) return null;
  if (typeof input !== "string") throw new Error("Enter a valid Ghana mobile number.");
  const raw = input.trim().replace(/[\s()-]/g, "");
  if (!raw) return null;
  if (/^0[25]\d{8}$/.test(raw)) return "+233" + raw.slice(1);
  if (/^233[25]\d{8}$/.test(raw)) return "+" + raw;
  if (/^\+233[25]\d{8}$/.test(raw)) return raw;
  throw new Error("Enter a valid Ghana mobile number, e.g. 0241234567.");
}
// Omitted values leave the stored number and its SMS consent untouched.
function phoneChange(input: unknown, current: string | null) {
  if (input === undefined || input === current) return {};
  const phone = normalizedPhone(input);
  return phone === current ? {} : { phone };
}
function password() {
  return "Edu!" + crypto.randomUUID().replaceAll("-", "").slice(0, 20);
}
async function hash(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
async function createIdentity(address: string, name: string) {
  const temporaryPassword = password();
  const { data, error } = await service.auth.admin.createUser({
    email: address,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  check(error);
  if (!data.user) throw new Error("Account could not be created.");
  return { user: data.user, temporaryPassword };
}
async function createSchool(
  address: string,
  contact: string,
  schoolName: string,
  operator = false,
) {
  const identity = await createIdentity(address, contact);
  let schoolId: string | undefined;
  try {
    const { data: school, error } = await service
      .from("schools")
      .insert({
        name: schoolName,
        email: address,
        academic_year: "2026/2027",
        current_term: 1,
      })
      .select()
      .single();
    check(error);
    schoolId = school.id;
    const { error: staffError } = await service.from("school_users").insert({
      auth_user_id: identity.user.id,
      school_id: schoolId,
      email: address,
      full_name: contact,
      role: "ADMIN",
      must_change_password: true,
    });
    check(staffError);
    const { error: termError } = await service
      .from("academic_terms")
      .insert({ school_id: schoolId, academic_year: "2026/2027", term: 1 });
    check(termError);
    if (operator) {
      const { error } = await service
        .from("platform_operators")
        .insert({ auth_user_id: identity.user.id });
      check(error);
    }
    return {
      schoolId,
      email: address,
      temporaryPassword: identity.temporaryPassword,
    };
  } catch (e) {
    if (schoolId) await service.from("schools").delete().eq("id", schoolId);
    await service.auth.admin.deleteUser(identity.user.id);
    throw e;
  }
}
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return reply({ error: "POST required." }, 405);
  try {
    const raw = await request.text();
    if (raw.length > 20000) return reply({ error: "Request too large." }, 413);
    const body = JSON.parse(raw);
    const action = body.action;
    if (action === "bootstrap") {
      // Out-of-band one-use secret is the authentication for initial owner setup.
      const token = request.headers.get("x-setup-token") || "";
      if (token.length < 40)
        return reply({ error: "Setup token required." }, 401);
      const { count } = await service
        .from("platform_operators")
        .select("*", { count: "exact", head: true });
      if (count !== 0)
        return reply(
          { error: "Initial setup has already been completed." },
          409,
        );
      const { data: address, error } = await service.rpc(
        "consume_setup_token",
        { hash: await hash(token) },
      );
      check(error);
      if (!address)
        return reply({ error: "Setup token is invalid or expired." }, 401);
      return reply(
        await createSchool(
          address,
          value(body.full_name),
          value(body.school_name),
          true,
        ),
      );
    }
    // JWT verification is implemented here to support both current signing keys and legacy keys.
    const authorization = request.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer "))
      return reply({ error: "Sign in to continue." }, 401);
    const token = authorization.slice(7);
    const {
      data: { user },
      error: authError,
    } = await service.auth.getUser(token);
    if (authError || !user)
      return reply({ error: "Your session has expired. Sign in again." }, 401);
    const { data: profile, error: profileError } = await service
      .from("school_users")
      .select("*")
      .eq("auth_user_id", user.id)
      .single();
    if (profileError || !profile || !profile.active)
      return reply(
        {
          error: "Your school account is inactive or has not been provisioned.",
        },
        403,
      );
    if (action === "set_password") {
      const nextPassword = value(body.password, 12, 128);
      const { error } = await service.auth.admin.updateUserById(user.id, {
        password: nextPassword,
      });
      check(error);
      const { error: clear } = await service
        .from("school_users")
        .update({ must_change_password: false })
        .eq("id", profile.id);
      check(clear);
      return reply({ success: true });
    }
    if (profile.must_change_password)
      return reply(
        { error: "Choose your own password before continuing." },
        403,
      );
    const { data: operator, error: operatorError } = await service
      .from("platform_operators")
      .select("auth_user_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    check(operatorError);
    if (
      [
        "approve_request",
        "resolve_request",
        "create_school",
        "clear_request",
        "clear_resolved_requests",
      ].includes(action)
    ) {
      if (!operator)
        return reply({ error: "Platform administrator access required." }, 403);
      // The caller's JWT is forwarded so database functions recheck platform authority.
      const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      async function provision(
        address: string,
        name: string,
        details: unknown,
        requestId: string | null = null,
      ) {
        const identity = await createIdentity(address, name);
        const { data: schoolId, error } = await caller.rpc(
          "platform_create_school",
          {
            identity_id: identity.user.id,
            admin_name: name,
            admin_email: address,
            details,
            request_id: requestId,
          },
        );
        if (error) {
          await service.auth.admin.deleteUser(identity.user.id);
          check(error);
        }
        return {
          schoolId,
          email: address,
          temporaryPassword: identity.temporaryPassword,
        };
      }
      if (action === "create_school") {
        return reply(
          await provision(
            email(body.admin_email),
            value(body.admin_name, 2, 120),
            body.details,
          ),
        );
      }
      if (action === "clear_resolved_requests") {
        const { data: cleared, error } = await service
          .from("school_requests")
          .delete()
          .neq("status", "PENDING")
          .select("id");
        check(error);
        return reply({ success: true, cleared: cleared?.length || 0 });
      }
      if (action === "clear_request") {
        const requestId = value(body.request_id);
        const { data: targetRequest, error: targetError } = await service
          .from("school_requests")
          .select("id,status")
          .eq("id", requestId)
          .single();
        check(targetError);
        if (targetRequest.status === "PENDING")
          return reply(
            { error: "Resolve or decline this request before clearing it." },
            409,
          );
        const { data: cleared, error } = await service
          .from("school_requests")
          .delete()
          .eq("id", requestId)
          .neq("status", "PENDING")
          .select("id")
          .single();
        check(error);
        return reply({ success: !!cleared });
      }
      const { data: entry, error } = await service
        .from("school_requests")
        .select("*")
        .eq("id", value(body.request_id))
        .eq("status", "PENDING")
        .single();
      check(error);
      if (action === "resolve_request") {
        const { data: changed, error } = await service
          .from("school_requests")
          .update({
            status: entry.kind === "CONTACT" ? "RESOLVED" : "DECLINED",
          })
          .eq("id", entry.id)
          .eq("status", "PENDING")
          .select("id")
          .single();
        check(error);
        return reply({ success: !!changed });
      }
      if (entry.kind !== "ACCESS")
        return reply(
          { error: "This is a contact message, not a school application." },
          400,
        );
      return reply(
        await provision(
          entry.email,
          entry.contact_name,
          {
            name: entry.school_name,
            email: entry.email,
            phone: entry.phone,
            academic_year: "2026/2027",
            current_term: 1,
            active: true,
          },
          entry.id,
        ),
      );
    }
    const { data: school, error: schoolError } = await service
      .from("schools")
      .select("active,deleted_at")
      .eq("id", profile.school_id)
      .single();
    check(schoolError);
    if (
      (!school?.active || school.deleted_at) &&
      !(operator && action === "update_profile")
    )
      return reply(
        {
          error:
            "Your school workspace is inactive. Contact the Platform Administrator.",
        },
        403,
      );
    if (action === "update_profile") {
      const { error } = await service
        .from("school_users")
        .update({
          full_name: value(body.full_name),
          ...phoneChange(body.phone, profile.phone),
        })
        .eq("id", profile.id);
      check(error);
      return reply({ success: true });
    }
    if (profile.role !== "ADMIN")
      return reply(
        { error: "Only a school administrator can manage staff." },
        403,
      );
    if (action === "create_staff") {
      const address = email(body.email),
        name = value(body.full_name),
        role = value(body.role);
      if (!roles.includes(role)) throw new Error("Choose a valid staff role.");
      const phone = normalizedPhone(body.phone);
      const identity = await createIdentity(address, name);
      try {
        const { error } = await service.from("school_users").insert({
          auth_user_id: identity.user.id,
          school_id: profile.school_id,
          full_name: name,
          email: address,
          role,
          phone,
          must_change_password: true,
        });
        check(error);
      } catch (cause) {
        // A lost response can follow a committed insert. Only clean up an
        // identity created here after confirming that it has no staff record.
        const { data: saved, error: lookupError } = await service
          .from("school_users")
          .select("school_id")
          .eq("auth_user_id", identity.user.id)
          .maybeSingle();
        if (lookupError || (saved && saved.school_id !== profile.school_id))
          throw new Error("Staff account status could not be verified. Check the staff list before retrying.");
        if (!saved) {
          const { error: cleanupError } = await service.auth.admin.deleteUser(identity.user.id);
          if (cleanupError)
            throw new Error("Staff creation failed and the new login needs administrator review.");
          throw cause;
        }
      }
      return reply({
        email: address,
        temporaryPassword: identity.temporaryPassword,
      });
    }
    const { data: target, error } = await service
      .from("school_users")
      .select("*")
      .eq("id", value(body.staff_id))
      .eq("school_id", profile.school_id)
      .single();
    check(error);
    if (action === "update_staff") {
      const role = value(body.role);
      if (!roles.includes(role) || typeof body.active !== "boolean")
        throw new Error("Invalid role or account status.");
      if (target.id === profile.id && (role !== "ADMIN" || !body.active))
        throw new Error("Another administrator must change your own access.");
      const { error } = await service
        .from("school_users")
        .update({
          full_name: value(body.full_name), role, active: body.active,
          ...phoneChange(body.phone, target.phone),
        })
        .eq("id", target.id)
        .eq("school_id", profile.school_id);
      check(error);
      return reply({ success: true });
    }
    if (action === "reset_staff_password") {
      if (target.id === profile.id)
        throw new Error("Change your own password from My profile.");
      const temporaryPassword = password();
      const { error: lock } = await service
        .from("school_users")
        .update({ must_change_password: true })
        .eq("id", target.id);
      check(lock);
      const { error } = await service.auth.admin.updateUserById(
        target.auth_user_id,
        { password: temporaryPassword },
      );
      check(error);
      return reply({ email: target.email, temporaryPassword });
    }
    return reply({ error: "Unknown action." }, 400);
  } catch (e) {
    return reply(
      { error: e instanceof Error ? e.message : "Request failed." },
      400,
    );
  }
});
