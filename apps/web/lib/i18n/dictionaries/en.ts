/**
 * English is the source of truth for translation keys.
 * `fa.ts` is typed against `Dictionary`, so a missing or extra key is a type error.
 */
export const en = {
  /* Document metadata */
  "meta.title": "Atlas — A map of places worth remembering",
  "meta.description":
    "Pin the places you dream about, plan your next adventure, and keep field notes from the ones you've lived. A travel journal on an interactive world map.",
  "meta.keywords": "travel journal, map, travel planner, places, bucket list",

  /* Shared bits */
  "common.placeCount.one": "{count} place",
  "common.placeCount.other": "{count} places",
  "common.countryCount.one": "{count} country",
  "common.countryCount.other": "{count} countries",
  "common.somewhere": "Somewhere on Earth",

  /* Language switcher */
  "language.switchTo": "Switch language to {language}",

  /* Loading states */
  "loading.tagline": "Unfolding your map",
  "app.mapLoading": "Unfolding the map…",

  /* Errors */
  "errors.generic": "Something went wrong. Please try again.",
  "errors.network": "We couldn't reach the Atlas server. Check your connection and try again.",
  "errors.notFound": "We couldn't find that place. It may have been removed.",
  "errors.geocoding": "Place search is taking a nap. You can still drop a pin on the map.",
  "errors.geocodeUnavailable": "Place search is unavailable right now.",
  "errors.saveGeneric": "Something went wrong while saving. Please try again.",

  /* Not found page */
  "notFound.eyebrow": "Off the map",
  "notFound.title": "This path doesn't lead anywhere.",
  "notFound.body": "The page you were looking for may have moved. Your places are waiting back on the map.",
  "notFound.cta": "Back to Atlas",

  /* Map top bar */
  "topbar.pickSpot": "Pick a spot on the map",
  "topbar.showing": "Showing {filtered} of {total}",
  "topbar.summary": "{places} across {countries}",
  "topbar.dropPin": "Drop a pin",
  "topbar.cancelPin": "Cancel pin",
  "topbar.dropPinTitle": "Click the map to drop a pin",
  "topbar.cancelPinTitle": "Cancel pin (Esc)",
  "topbar.addPlace": "Add a place",
  "topbar.pinBanner": "Click anywhere on the map to drop your pin",
  "topbar.escToCancel": "Esc to cancel",
  "topbar.dismissToast": "Dismiss notification",
  "topbar.emptyMapTitle": "Your map is a blank canvas",
  "topbar.emptyMapBody": "Use “Drop a pin” to save your first place.",

  /* Toasts */
  "toast.updated": "{name} updated.",
  "toast.added": "{name} added to your atlas.",
  "toast.markedVisited": "{name} marked as visited. Add a rating if you like.",
  "toast.moved": "{name} moved to {status}.",
  "toast.rated": "Rated {name} {rating} out of 5.",
  "toast.ratingCleared": "Rating cleared for {name}.",
  "toast.removed": "{name} removed from your atlas.",

  /* Sidebar */
  "sidebar.aria": "Your places",
  "sidebar.tagline": "A field journal for places worth remembering.",
  "sidebar.stat.places": "Places",
  "sidebar.stat.countries": "Countries",
  "sidebar.stat.visited": "Visited",
  "sidebar.stat.avgRating": "Avg rating",
  "sidebar.searchPlaceholder": "Search places, countries, notes…",
  "sidebar.searchLabel": "Search places",
  "sidebar.clearSearch": "Clear search",
  "sidebar.statusGroup": "Filter by status",
  "sidebar.all": "All",
  "sidebar.allTypes": "All types",
  "sidebar.placesHeading": "Your places",
  "sidebar.clearFilters": "Clear filters",
  "sidebar.latestFirst": "Latest first",
  "sidebar.sheetShowMore": "Show more places",
  "sidebar.sheetShowMap": "Show more of the map",
  "sidebar.errorTitle": "The map is out of reach",
  "sidebar.tryAgain": "Try again",
  "sidebar.noMatchTitle": "No places match",
  "sidebar.noMatchBody": "Try a different search, or loosen a filter to bring more of the map back.",
  "sidebar.emptyTitle": "A blank page",
  "sidebar.emptyBody":
    "Your atlas is waiting for its first pin. Add a place you've been — or one you can't stop thinking about.",

  /* Categories */
  "category.beach.label": "Beach escape",
  "category.beach.short": "Beach",
  "category.mountain.label": "Mountain retreat",
  "category.mountain.short": "Mountain",
  "category.city.label": "City break",
  "category.city.short": "City",
  "category.culture.label": "Culture & history",
  "category.culture.short": "Culture",
  "category.nature.label": "Nature & wilderness",
  "category.nature.short": "Nature",
  "category.food.label": "Food & drink",
  "category.food.short": "Food",

  /* Statuses */
  "status.dreaming.label": "Dreaming",
  "status.dreaming.description": "A place on your someday list.",
  "status.planned.label": "Planning",
  "status.planned.description": "Dates or a rough route are taking shape.",
  "status.visited.label": "Visited",
  "status.visited.description": "You have been there and lived it.",

  /* Map */
  "map.controls": "Map controls",
  "map.zoomIn": "Zoom in",
  "map.zoomOut": "Zoom out",
  "map.fitAll": "Fit all places on the map",
  "map.fitAllTitle": "Show every place",
  "map.locate": "Find my location",
  "map.geoUnsupported": "Your browser doesn't support location sharing.",
  "map.geoLocated": "You're on the map. Drop a pin to save this spot.",
  "map.geoDenied": "We couldn't access your location. Check your browser permissions.",
  "map.attribution":
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',

  /* Place details */
  "detail.aria": "Details for {name}",
  "detail.close": "Close place details",
  "detail.status": "Status",
  "detail.saving": "Saving…",
  "detail.changeStatus": "Change status",
  "detail.yourRating": "Your rating",
  "detail.clearRating": "Clear",
  "detail.tapToRate": "Tap to rate",
  "detail.rateGroup": "Rate this place from 1 to 5 stars",
  "detail.starAria.one": "{star} star",
  "detail.starAria.other": "{star} stars",
  "detail.fieldNotes": "Field notes",
  "detail.edit": "Edit",
  "detail.noNotes": "No notes yet. Add a few words about what drew you here.",
  "detail.coordinates": "Coordinates",
  "detail.openMap": "Open map",
  "detail.added": "Added {date}",
  "detail.updated": "Updated {date}",
  "detail.confirmTitle": "Remove {name} from your atlas?",
  "detail.confirmBody": "This place and its notes will be gone for good.",
  "detail.keepIt": "Keep it",
  "detail.removing": "Removing…",
  "detail.removePlace": "Remove place",
  "detail.editPlace": "Edit place",
  "detail.removeAria": "Remove {name}",

  /* Add / edit dialog */
  "modal.eyebrow.edit": "Edit place",
  "modal.eyebrow.newPin": "New pin",
  "modal.eyebrow.newPlace": "New place",
  "modal.title.edit": "Tend to this place",
  "modal.title.create": "Add a place to your atlas",
  "modal.subtitle.edit": "Refine the details, update your notes, or nudge the pin.",
  "modal.subtitle.create": "Search for a destination, or simply give it a name and a spot on the map.",
  "modal.close": "Close dialog",
  "modal.findDestination": "Find a destination",
  "modal.poweredBy": "Powered by OpenStreetMap",
  "modal.searchPlaceholder": "Try “Kyoto”, “Amalfi Coast”, “Patagonia”…",
  "modal.searching": "Searching",
  "modal.suggestions": "Destination suggestions",
  "modal.noResults": "No places matched “{query}”. Try a nearby town, or drop a pin on the map instead.",
  "modal.pickHint": "Pick a match to fill in the details, or type your own below.",
  "modal.name": "Place name",
  "modal.namePlaceholder": "e.g. Kyoto",
  "modal.country": "Country",
  "modal.countryPlaceholder": "e.g. Japan",
  "modal.categoryQuestion": "What kind of place is it?",
  "modal.categoryGroup": "Category",
  "modal.statusQuestion": "Where is it in your story?",
  "modal.statusGroup": "Status",
  "modal.yourRating": "Your rating",
  "modal.ratingSet": "{rating} out of 5 — worth remembering.",
  "modal.ratingEmpty": "Optional. Tap a star if you want to score it.",
  "modal.ratingGroup": "Rating",
  "modal.notes": "Field notes",
  "modal.notesCounter": "{count} / {max}",
  "modal.notesPlaceholder": "A memory, a plan, a small detail you don't want to forget…",
  "modal.location": "Location",
  "modal.locationHelp": "Enter latitude and longitude, or cancel to keep the current pin.",
  "modal.noPinYet": "No pin yet — search for a destination, or drop a pin on the map.",
  "modal.done": "Done",
  "modal.adjust": "Adjust",
  "modal.enterManually": "Enter manually",
  "modal.latitude": "Latitude",
  "modal.longitude": "Longitude",
  "modal.cancel": "Cancel",
  "modal.saving": "Saving…",
  "modal.saveChanges": "Save changes",
  "modal.addToAtlas": "Add to atlas",
  "modal.coordsRequired": "Add a location — search for a destination, enter coordinates, or drop a pin on the map.",

  /* Validation */
  "validation.nameRequired": "Give this place a name",
  "validation.nameTooLong": "Keep the name under 80 characters",
  "validation.countryTooLong": "Keep the country under 80 characters",
  "validation.notesTooLong": "Notes can be up to 2,000 characters",
  "validation.latRange": "Latitude must be between -90 and 90",
  "validation.lngRange": "Longitude must be between -180 and 180",
  "validation.rating": "Rating must be between 1 and 5",
  "validation.generic": "Please check this field.",
  "validation.fixFields": "Please check the highlighted fields.",
} as const;

export type DictionaryKey = keyof typeof en;

/** Any locale's dictionary must provide exactly the same keys, all as strings. */
export type Dictionary = Record<DictionaryKey, string>;
