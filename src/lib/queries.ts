import { createSupabaseAdminClient } from "./supabase/admin";
import { CATEGORIES, type CategoryCode } from "./constants";
import type { DashboardStats, EmailDeliveryLog, Submission } from "./types";

export interface ListParams {
  categoryCode?: CategoryCode;
  course?: string;
  studentCategory?: string;
  query?: string;
  dateFrom?: string; // yyyy-mm-dd
  dateTo?: string; // yyyy-mm-dd
  emailStatus?: string;
  /** Include submissions that a later submission replaced (default: hide them). */
  includeReplaced?: boolean;
  /** Only submissions made after the deadline. */
  lateOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export interface ListResult {
  rows: Submission[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function escapeFilter(value: string): string {
  // PostgREST `or` filter: escape commas/parens/quotes to avoid filter injection.
  return value.replace(/[(),]/g, " ");
}

/** Paginated, filterable submission listing (service role — admin only). */
export async function listSubmissions(params: ListParams): Promise<ListResult> {
  const supabase = createSupabaseAdminClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params.pageSize ?? 15));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase
    .from("submissions")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (!params.includeReplaced) q = q.neq("status", "replaced");
  if (params.lateOnly) q = q.eq("is_late", true);
  if (params.categoryCode) q = q.eq("category_code", params.categoryCode);
  if (params.course) q = q.eq("course", params.course);
  if (params.studentCategory) q = q.eq("student_category", params.studentCategory);
  if (params.emailStatus) q = q.eq("email_status", params.emailStatus);

  if (params.query && params.query.trim()) {
    const term = escapeFilter(params.query.trim());
    q = q.or(
      [
        `student_name.ilike.%${term}%`,
        `student_id.ilike.%${term}%`,
        `reference.ilike.%${term}%`,
        `student_email.ilike.%${term}%`,
      ].join(","),
    );
  }

  if (params.dateFrom) q = q.gte("created_at", `${params.dateFrom}T00:00:00.000Z`);
  if (params.dateTo) q = q.lte("created_at", `${params.dateTo}T23:59:59.999Z`);

  const { data, count, error } = await q;
  if (error) {
    // Before migration 0007 there is no is_late column, so there are no late submissions.
    if (params.lateOnly && /is_late/.test(error.message)) {
      return { rows: [], count: 0, page, pageSize, totalPages: 1 };
    }
    throw new Error(error.message);
  }

  const total = count ?? 0;
  return {
    rows: (data ?? []) as Submission[],
    count: total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getSubmission(id: string): Promise<Submission | null> {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase.from("submissions").select("*").eq("id", id).maybeSingle();
  return (data as Submission) ?? null;
}

/** Submissions linked by replacement: the one that replaced this, and those this replaced. */
export async function getReplacementLinks(
  submission: Submission,
): Promise<{ replacedBy: Submission | null; replaces: Submission[] }> {
  const supabase = createSupabaseAdminClient();
  const [byRes, replacesRes] = await Promise.all([
    submission.replaced_by
      ? supabase.from("submissions").select("*").eq("id", submission.replaced_by).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("submissions")
      .select("*")
      .eq("replaced_by", submission.id)
      .order("created_at", { ascending: false }),
  ]);
  return {
    replacedBy: (byRes.data as Submission | null) ?? null,
    replaces: (replacesRes.data ?? []) as Submission[],
  };
}

export async function getRecentSubmissions(limit = 6): Promise<Submission[]> {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("submissions")
    .select("*")
    .neq("status", "replaced")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as Submission[];
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = createSupabaseAdminClient();

  const countOf = async (build: (q: ReturnType<typeof baseQuery>) => ReturnType<typeof baseQuery>) => {
    const { count } = await build(baseQuery());
    return count ?? 0;
  };

  function baseQuery() {
    // Statistics count only current submissions, not ones a student replaced.
    return supabase
      .from("submissions")
      .select("*", { count: "exact", head: true })
      .neq("status", "replaced");
  }

  const [total, pil, itl, regular, pfd, emailFailed, late, ...perCategory] = await Promise.all([
    countOf((q) => q),
    countOf((q) => q.eq("course", "Public International Law")),
    countOf((q) => q.eq("course", "International Trade Law")),
    countOf((q) => q.eq("student_category", "Regular")),
    countOf((q) => q.eq("student_category", "PfD")),
    countOf((q) => q.eq("email_status", "failed")),
    countOf((q) => q.eq("is_late", true)),
    ...CATEGORIES.map((c) => countOf((q) => q.eq("category_code", c.code))),
  ]);

  const byCategory = CATEGORIES.reduce(
    (acc, c, i) => {
      acc[c.code] = perCategory[i];
      return acc;
    },
    {} as Record<CategoryCode, number>,
  );

  return { total, pil, itl, regular, pfd, emailFailed, late, byCategory };
}

export interface EmailLogWithSubmission extends EmailDeliveryLog {
  submissions: Pick<Submission, "reference" | "student_name" | "course" | "category_code"> | null;
}

export async function listEmailFailures(limit = 50): Promise<EmailLogWithSubmission[]> {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("email_delivery_logs")
    .select("*, submissions(reference, student_name, course, category_code)")
    .eq("status", "failed")
    .order("last_attempt_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as EmailLogWithSubmission[];
}

export async function getSubmissionEmailLogs(submissionId: string): Promise<EmailDeliveryLog[]> {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("email_delivery_logs")
    .select("*")
    .eq("submission_id", submissionId)
    .order("created_at", { ascending: false });
  return (data ?? []) as EmailDeliveryLog[];
}

/** Fetch every submission for a scope — used by ZIP / Excel exports. */
export async function listForExport(params: {
  categoryCode?: CategoryCode;
  course?: string;
  query?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<Submission[]> {
  const supabase = createSupabaseAdminClient();
  // Downloads and exports include only each student's current submission.
  let q = supabase
    .from("submissions")
    .select("*")
    .neq("status", "replaced")
    .order("created_at", { ascending: true });

  if (params.categoryCode) q = q.eq("category_code", params.categoryCode);
  if (params.course) q = q.eq("course", params.course);
  if (params.query && params.query.trim()) {
    const term = escapeFilter(params.query.trim());
    q = q.or(
      [
        `student_name.ilike.%${term}%`,
        `student_id.ilike.%${term}%`,
        `reference.ilike.%${term}%`,
      ].join(","),
    );
  }
  if (params.dateFrom) q = q.gte("created_at", `${params.dateFrom}T00:00:00.000Z`);
  if (params.dateTo) q = q.lte("created_at", `${params.dateTo}T23:59:59.999Z`);

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Submission[];
}
