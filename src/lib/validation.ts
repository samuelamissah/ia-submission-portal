import { z } from "zod";
import { COURSES, STUDENT_CATEGORIES } from "./constants";

const courseValues = COURSES.map((c) => c.value) as [string, ...string[]];
const categoryValues = STUDENT_CATEGORIES.map((c) => c.value) as [string, ...string[]];

/**
 * Student ID is deliberately format-agnostic: institutions use many schemes
 * (numeric, alphanumeric, with dashes/slashes). We only require 3–32 chars of
 * a safe character set so the value is usable for duplicate detection and
 * filenames, without assuming any particular institutional format.
 */
const studentIdRegex = /^[A-Za-z0-9][A-Za-z0-9\-_/.]{2,31}$/;

export const studentIdSchema = z
  .string()
  .trim()
  .min(3, "Student ID must be at least 3 characters.")
  .max(32, "Student ID must be at most 32 characters.")
  .regex(
    studentIdRegex,
    "Student ID may only contain letters, numbers and - _ / . and must start with a letter or number.",
  );

export const emailSchema = z
  .string()
  .trim()
  .min(5, "Email address is required.")
  .max(254, "Email address is too long.")
  .email("Please enter a valid email address (e.g. student@university.edu).");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Full name must be at least 2 characters.")
  .max(120, "Full name is too long.")
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u, "Please enter a valid full name.");

/** Client + server shared schema for the textual part of a submission. */
export const submissionFieldsSchema = z.object({
  fullName: nameSchema,
  studentId: studentIdSchema,
  email: emailSchema,
  course: z.enum(courseValues, { message: "Please select a course." }),
  studentCategory: z.enum(categoryValues, {
    message: "Please select a student category.",
  }),
});

export type SubmissionFields = z.infer<typeof submissionFieldsSchema>;

/** Flatten Zod errors into { field: message } for easy form display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
