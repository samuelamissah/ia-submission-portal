/**
 * Domain constants shared across the student portal and admin dashboard.
 * These are the single source of truth for courses and categories.
 */

export const COURSES = [
  {
    value: "Public International Law",
    short: "PIL",
    description:
      "Public International Law — treaties, state responsibility and the law of nations.",
  },
  {
    value: "International Trade Law",
    short: "ITL",
    description:
      "International Trade Law — WTO framework, trade in goods, services and dispute settlement.",
  },
] as const;

export type Course = (typeof COURSES)[number]["value"];

export const STUDENT_CATEGORIES = [
  {
    value: "Regular",
    label: "Regular Student",
    description: "Enrolled as a regular student on the course.",
  },
  {
    value: "PfD",
    label: "Post First Degree (PfD)",
    description: "Enrolled on a Post First Degree programme.",
  },
] as const;

export type StudentCategory = (typeof STUDENT_CATEGORIES)[number]["value"];

/**
 * The four fixed submission categories. `code` is the reference prefix and the
 * storage folder name. `slug` values are used for URL segments.
 */
export type CategoryCode = "PIL-REG" | "PIL-PFD" | "ITL-REG" | "ITL-PFD";

export interface CategoryDefinition {
  code: CategoryCode;
  course: Course;
  studentCategory: StudentCategory;
  label: string;
  shortLabel: string;
  slug: string;
  courseSlug: string;
  categorySlug: "Regular" | "PfDs";
}

export const CATEGORIES: CategoryDefinition[] = [
  {
    code: "PIL-REG",
    course: "Public International Law",
    studentCategory: "Regular",
    label: "Public International Law — Regular Students",
    shortLabel: "PIL · Regular",
    slug: "pil-regular",
    courseSlug: "Public_International_Law",
    categorySlug: "Regular",
  },
  {
    code: "PIL-PFD",
    course: "Public International Law",
    studentCategory: "PfD",
    label: "Public International Law — Post First Degree (PfD)",
    shortLabel: "PIL · PfD",
    slug: "pil-pfd",
    courseSlug: "Public_International_Law",
    categorySlug: "PfDs",
  },
  {
    code: "ITL-REG",
    course: "International Trade Law",
    studentCategory: "Regular",
    label: "International Trade Law — Regular Students",
    shortLabel: "ITL · Regular",
    slug: "itl-regular",
    courseSlug: "International_Trade_Law",
    categorySlug: "Regular",
  },
  {
    code: "ITL-PFD",
    course: "International Trade Law",
    studentCategory: "PfD",
    label: "International Trade Law — Post First Degree (PfD)",
    shortLabel: "ITL · PfD",
    slug: "itl-pfd",
    courseSlug: "International_Trade_Law",
    categorySlug: "PfDs",
  },
];

export const CATEGORY_BY_CODE: Record<CategoryCode, CategoryDefinition> =
  CATEGORIES.reduce(
    (acc, c) => ({ ...acc, [c.code]: c }),
    {} as Record<CategoryCode, CategoryDefinition>,
  );

export const CATEGORY_BY_SLUG: Record<string, CategoryDefinition> =
  CATEGORIES.reduce(
    (acc, c) => ({ ...acc, [c.slug]: c }),
    {} as Record<string, CategoryDefinition>,
  );

/** Resolve a category definition from a (course, studentCategory) pair. */
export function resolveCategory(
  course: string,
  studentCategory: string,
): CategoryDefinition | undefined {
  return CATEGORIES.find(
    (c) => c.course === course && c.studentCategory === studentCategory,
  );
}

/** Allowed upload types. Extension is authoritative; MIME is best-effort. */
export const ALLOWED_FILE_TYPES = [
  {
    extension: "pdf",
    mime: "application/pdf",
    magic: [0x25, 0x50, 0x44, 0x46], // %PDF
  },
  {
    extension: "docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    magic: [0x50, 0x4b, 0x03, 0x04], // PK.. (zip container)
  },
  {
    extension: "doc",
    mime: "application/msword",
    magic: [0xd0, 0xcf, 0x11, 0xe0], // OLE2 compound file
  },
] as const;

export const ALLOWED_EXTENSIONS: readonly string[] = ALLOWED_FILE_TYPES.map((t) => t.extension);

export const STORAGE_BUCKET = "ia-submissions";

export const DEFAULT_MAX_UPLOAD_MB = 25;

export const SETTING_KEYS = {
  submissionsOpen: "submissions_open",
  maxUploadMb: "max_upload_mb",
  confirmationEmailNote: "confirmation_email_note",
  submissionDeadline: "submission_deadline",
  lateSubmissionsOpen: "late_submissions_open",
  lateOpensAt: "late_opens_at",
  lateDeadline: "late_deadline",
} as const;

export const PAGE_SIZE = 15;
