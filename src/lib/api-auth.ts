import { NextResponse } from "next/server";
import { getCurrentAdmin, type CurrentAdmin } from "./auth";

/**
 * Authorise an admin API request. Returns the admin context, or a 401/403
 * NextResponse the caller should return immediately.
 */
export async function authorizeAdminRequest(): Promise<
  { admin: CurrentAdmin } | { response: NextResponse }
> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return {
      response: NextResponse.json({ error: "Unauthorised." }, { status: 401 }),
    };
  }
  return { admin };
}
