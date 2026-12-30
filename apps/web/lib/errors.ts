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
      case "TRIP_NOT_FOUND":
        return t("errors.tripNotFound");
      case "TRIP_PLACE_INVALID":
        return t("errors.tripPlaceInvalid");
      case "TRIP_COVER_INVALID":
        return t("errors.tripCoverInvalid");
      case "GEOCODING_UNAVAILABLE":
        return t("errors.geocoding");
      case "IMAGE_TOO_LARGE":
        return t("detail.imageTooLarge");
      case "IMAGE_TYPE_UNSUPPORTED":
        return t("detail.imageTypeUnsupported");
      case "IMAGE_LIMIT_REACHED":
        return t("detail.imageLimit");
      case "IMAGE_NOT_FOUND":
        return t("detail.imageNotFound");
      case "IMAGE_REQUIRED":
      case "INVALID_IMAGE_UPLOAD":
        return t("detail.imageUploadFailed");
      case "VIDEO_TOO_LARGE":
        return t("detail.videoTooLarge");
      case "VIDEO_TYPE_UNSUPPORTED":
        return t("detail.videoTypeUnsupported");
      case "VIDEO_LIMIT_REACHED":
        return t("detail.videoLimit");
      case "VIDEO_NOT_FOUND":
        return t("detail.videoNotFound");
      case "VIDEO_REQUIRED":
      case "INVALID_VIDEO_UPLOAD":
        return t("detail.videoUploadFailed");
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
