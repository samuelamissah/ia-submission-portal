import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase/server";
import type { AdminProfile } from "./types";

export interface CurrentAdmin {
  userId: string;
  email: string;
  profile: AdminProfile;
}

/**
 * Resolve the signed-in teacher and confirm they hold an active admin profile.
 * Returns null when unauthenticated or not authorised.
 */
export async function getCurrentAdmin(): Promise<CurrentAdmin | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!profile) return null;

  return {
    userId: user.id,
    email: user.email ?? (profile as AdminProfile).email,
    profile: profile as AdminProfile,
  };
}

/** Server-component guard: redirect to login when not an authorised teacher. */
export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
