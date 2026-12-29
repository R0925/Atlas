import { ApiClientError } from "./api";
import type { Translate } from "./i18n/translate";

/** Turns unknown errors (especially API client errors) into a localized, human message. */
export function errorMessage(error: unknown, t: Translate): string {
  if (error instanceof ApiClientError) {
    switch (error.code) {
      case "NETWORK_ERROR":
        return t("errors.network");
      case "PLACE_NOT_FOUND":
        return t("errors.notFound");
      case "GEOCODING_UNAVAILABLE":
        return t("errors.geocoding");
      case "VALIDATION_ERROR":
        return t("validation.fixFields");
      case "INTERNAL_ERROR":
      case "UNKNOWN_ERROR":
        return t("errors.generic");
      default:
        return error.message;
    }
  }
  return t("errors.generic");
}
