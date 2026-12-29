import type { Translate } from "./i18n/translate";

export interface ValidationIssue {
  code: string;
  path: readonly PropertyKey[];
}

function firstField(path: readonly PropertyKey[]): string {
  const first = path[0];
  return typeof first === "string" ? first : "";
}

/** Localizes a client-side Zod issue produced by the shared place schema. */
export function validationMessage(issue: ValidationIssue, t: Translate): string {
  switch (firstField(issue.path)) {
    case "name":
      return issue.code === "too_big" ? t("validation.nameTooLong") : t("validation.nameRequired");
    case "country":
      return t("validation.countryTooLong");
    case "notes":
      return t("validation.notesTooLong");
    case "lat":
      return t("validation.latRange");
    case "lng":
      return t("validation.lngRange");
    case "rating":
      return t("validation.rating");
    default:
      return t("validation.generic");
  }
}

/** Localizes a field error the API returned in `error.details`. */
export function serverFieldMessage(field: string, t: Translate): string {
  switch (field) {
    case "name":
      return t("validation.nameRequired");
    case "country":
      return t("validation.countryTooLong");
    case "notes":
      return t("validation.notesTooLong");
    case "lat":
      return t("validation.latRange");
    case "lng":
      return t("validation.lngRange");
    case "rating":
      return t("validation.rating");
    default:
      return t("validation.generic");
  }
}
