import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ZodError } from "zod";

export class ApiError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(status: ContentfulStatusCode, code: string, message: string, details?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function validationDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    const bucket = details[key] ?? [];
    bucket.push(issue.message);
    details[key] = bucket;
  }

  return details;
}

interface ParseableSchema<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false; error: ZodError };
}

export function parseWithSchema<T>(schema: ParseableSchema<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(422, "VALIDATION_ERROR", "Please check the highlighted fields.", validationDetails(result.error));
  }
  return result.data;
}
