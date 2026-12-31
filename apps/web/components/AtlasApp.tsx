"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  calculateStats,
  sortTrips,
  type Place,
  type PlaceCategory,
  type PlaceInput,
  type PlaceStatus,
  type Trip,
  type TripInput,
} from "@atlas/shared";
import {
  Check,
  ChevronRight,
  CircleAlert,
  Compass,
  Info,
  LoaderCircle,
  LogOut,
  MapPin,
  Plus,
  UserRound,
  X,
} from "lucide-react";
import {
  avatarUrl,
  createPlace,
  createTrip,
  deletePlace,
  deleteTrip,
  fetchPlaces,
  fetchTrips,
  updatePlace,
  updateTrip,
} from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { cx, roundCoordinate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { useSheetDrawer } from "@/lib/useSheetDrawer";
import type { AuthUser } from "@/lib/auth";
import type { MapFocus } from "./MapView";
import { AppTour } from "./AppTour";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { PlaceDetail } from "./PlaceDetail";
import { PlaceModal, type PlaceModalState } from "./PlaceModal";
import { ProfileModal } from "./ProfileModal";
import { Sidebar, type SidebarTab } from "./Sidebar";
import { TripDetail } from "./TripDetail";
import { TripModal, type TripModalState } from "./TripModal";

function MapLoading() {
  const { t } = useI18n();
  return (
    <div className="flex h-full w-full items-center justify-center bg-paper lg:rounded-[26px] lg:ring-1 lg:ring-ink/10">
      <div className="flex flex-col items-center gap-3 text-center">
        <LoaderCircle className="h-6 w-6 animate-spin text-forest" strokeWidth={2.2} />
        <p className="font-display text-[17px] font-semibold text-ink/75">{t("app.mapLoading")}</p>
      </div>
    </div>
  );
}

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <MapLoading />,
});

const PLACE_ZOOM: Record<PlaceCategory, number> = {
  city: 7.5,
  culture: 7.5,
  nature: 6,
  food: 7.5,
  fun: 8,
  stay: 8.5,
};

type ToastTone = "success" | "error" | "info";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface FilterState {
  search: string;
  category: PlaceCategory | "all";
  status: PlaceStatus | "all";
}

interface AtlasAppProps {
  initialPlaces: Place[] | null;
  user: AuthUser;
  onSignOut: () => Promise<boolean>;
}

function matchesFilters(place: Place, filters: FilterState): boolean {
  if (filters.category !== "all" && place.category !== filters.category) return false;
  if (filters.status !== "all" && place.status !== filters.status) return false;
  const query = filters.search.trim().toLowerCase();
  if (!query) return true;
  return `${place.name} ${place.country} ${place.notes}`.toLowerCase().includes(query);
}

export function AtlasApp({ initialPlaces, user, onSignOut }: AtlasAppProps) {
  const { t, count, formatNumber } = useI18n();
  const { rootRef, snap: sheetSnap, revealMap, minimize, handleProps: sheetHandleProps } = useSheetDrawer();
  const [places, setPlaces] = useState<Place[]>(initialPlaces ?? []);
  const [loading, setLoading] = useState(initialPlaces === null);
  const [error, setError] = useState<string | null>(null);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("places");
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [tripModal, setTripModal] = useState<TripModalState | null>(null);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<PlaceCategory | "all">("all");
  const [status, setStatus] = useState<PlaceStatus | "all">("all");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [modal, setModal] = useState<PlaceModalState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser>(user);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [tourReplay, setTourReplay] = useState(0);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const accountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const focusNonce = useRef(0);

  const stats = useMemo(() => calculateStats(places), [places]);

  const filteredPlaces = useMemo(
    () => places.filter((place) => matchesFilters(place, { search, category, status })),
    [places, search, category, status],
  );

  const selectedPlace = useMemo(
    () => (selectedId ? places.find((place) => place.id === selectedId) ?? null : null),
    [places, selectedId],
  );

  const activeTrip = useMemo(
    () => (selectedTripId ? trips.find((trip) => trip.id === selectedTripId) ?? null : null),
    [trips, selectedTripId],
  );

  const tripStops = useMemo(() => {
    if (!activeTrip) return [];
    const placesById = new Map(places.map((place) => [place.id, place]));
    return activeTrip.placeIds
      .map((id) => placesById.get(id))
      .filter((place): place is Place => Boolean(place));
  }, [activeTrip, places]);

  const mapRoute = useMemo(
    () => (activeTrip ? { id: activeTrip.id, places: tripStops } : null),
    [activeTrip, tripStops],
  );

  const hasFilters = search.trim().length > 0 || category !== "all" || status !== "all";

  const notify = useCallback((message: string, tone: ToastTone = "success") => {
    setToast({ id: Date.now() + Math.random(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadPlaces = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPlaces();
      setPlaces(data);
    } catch (loadError) {
      setError(errorMessage(loadError, t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const loadTrips = useCallback(async () => {
    setTripsLoading(true);
    setTripsError(null);
    try {
      const data = await fetchTrips();
      setTrips(sortTrips(data));
    } catch (loadError) {
      setTripsError(errorMessage(loadError, t));
    } finally {
      setTripsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    let cancelled = false;
    fetchTrips()
      .then((data) => {
        if (cancelled) return;
        setTrips(sortTrips(data));
        setTripsError(null);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setTripsError(errorMessage(loadError, t));
      })
      .finally(() => {
        if (!cancelled) setTripsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  /* Only needed when the server-side fetch failed (e.g. API was still booting). */
  useEffect(() => {
    if (initialPlaces !== null) return;
    let cancelled = false;

    fetchPlaces()
      .then((data) => {
        if (cancelled) return;
        setPlaces(data);
        setError(null);
        setLoading(false);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(errorMessage(loadError, t));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialPlaces, t]);

  /* Focus the account menu while open, close on Escape, and keep focus inside it. */
  useEffect(() => {
    if (!accountMenuOpen) return;
    const frame = window.requestAnimationFrame(() => accountMenuRef.current?.focus());

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setAccountMenuOpen(false);
        accountTriggerRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const menu = accountMenuRef.current;
      if (!menu) return;
      const items = Array.from(
        menu.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      ).filter((item) => item.offsetParent !== null);
      if (items.length === 0) {
        event.preventDefault();
        menu.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === menu)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  /* Escape leaves pin-drop mode. */
  useEffect(() => {
    if (!pinMode) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPinMode(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [pinMode]);

  function flyToPlace(place: Place) {
    revealMap();
    focusNonce.current += 1;
    setFocus({
      lat: place.lat,
      lng: place.lng,
      zoom: PLACE_ZOOM[place.category],
      nonce: focusNonce.current,
    });
  }

  function applyFilters(next: Partial<FilterState>) {
    const merged: FilterState = {
      search: next.search ?? search,
      category: next.category ?? category,
      status: next.status ?? status,
    };
    setSearch(merged.search);
    setCategory(merged.category);
    setStatus(merged.status);

    if (selectedId) {
      const place = places.find((item) => item.id === selectedId);
      if (place && !matchesFilters(place, merged)) setSelectedId(null);
    }
  }

  function clearFilters() {
    applyFilters({ search: "", category: "all", status: "all" });
  }

  function selectFromList(place: Place) {
    setPinMode(false);
    setSelectedId(place.id);
    flyToPlace(place);
  }

  function selectFromSidebar(place: Place) {
    setSelectedTripId(null);
    selectFromList(place);
  }

  const selectFromMap = useCallback((id: string) => {
    setPinMode(false);
    setSelectedId(id);
  }, []);

  function selectTrip(trip: Trip) {
    setPinMode(false);
    setSelectedId(null);
    setTripModal(null);
    setSelectedTripId(trip.id);
    minimize();
  }

  function closeTrip() {
    setSelectedTripId(null);
  }

  function openTripCreate() {
    setPinMode(false);
    setModal(null);
    setTripModal({ key: `create-trip-${Date.now()}`, mode: "create" });
  }

  function openTripEdit() {
    if (!activeTrip) return;
    setPinMode(false);
    setTripModal({ key: `edit-trip-${activeTrip.id}-${Date.now()}`, mode: "edit", trip: activeTrip });
  }

  async function handleTripSubmit(input: TripInput, editingId?: string) {
    if (editingId) {
      const updated = await updateTrip(editingId, input);
      setTrips((previous) => sortTrips(previous.map((trip) => (trip.id === updated.id ? updated : trip))));
      setTripModal(null);
      setSelectedTripId(updated.id);
      notify(t("toast.tripUpdated", { name: updated.name }));
      return;
    }

    const created = await createTrip(input);
    setTrips((previous) => sortTrips([created, ...previous]));
    setTripModal(null);
    setSelectedId(null);
    setSelectedTripId(created.id);
    setSidebarTab("trips");
    revealMap();
    notify(t("toast.tripAdded", { name: created.name }));
  }

  async function handleTripDelete() {
    if (!activeTrip) return;
    const trip = activeTrip;
    try {
      await deleteTrip(trip.id);
      setTrips((previous) => previous.filter((item) => item.id !== trip.id));
      setSelectedTripId(null);
      notify(t("toast.tripRemoved", { name: trip.name }));
    } catch (deleteError) {
      notify(errorMessage(deleteError, t), "error");
      throw deleteError;
    }
  }

  function togglePinMode() {
    if (pinMode) {
      setPinMode(false);
      return;
    }
    setSelectedId(null);
    setModal(null);
    setTripModal(null);
    setPinMode(true);
    minimize();
  }

  const handleMapClick = useCallback((lat: number, lng: number) => {
    setPinMode(false);
    setSelectedId(null);
    setModal({
      key: `create-pin-${Date.now()}`,
      mode: "create",
      initialCoords: { lat: roundCoordinate(lat), lng: roundCoordinate(lng) },
    });
  }, []);

  function openCreateModal() {
    setPinMode(false);
    setTripModal(null);
    setModal({ key: `create-${Date.now()}`, mode: "create" });
  }

  function openEditModal() {
    if (!selectedPlace) return;
    setPinMode(false);
    setModal({ key: `edit-${selectedPlace.id}-${Date.now()}`, mode: "edit", place: selectedPlace });
  }

  async function handleModalSubmit(input: PlaceInput, editingId?: string) {
    if (editingId) {
      const updated = await updatePlace(editingId, input);
      setPlaces((previous) => previous.map((place) => (place.id === updated.id ? updated : place)));
      setModal(null);
      setSelectedId(updated.id);
      flyToPlace(updated);
      notify(t("toast.updated", { name: updated.name }));
      return;
    }

    const created = await createPlace(input);
    setPlaces((previous) => [created, ...previous]);
    applyFilters({ search: "", category: "all", status: "all" });
    setModal(null);
    setSelectedId(created.id);
    flyToPlace(created);
    notify(t("toast.added", { name: created.name }));
  }

  async function handleStatusChange(nextStatus: PlaceStatus) {
    if (!selectedPlace) return;
    try {
      const updated = await updatePlace(selectedPlace.id, { status: nextStatus });
      setPlaces((previous) => previous.map((place) => (place.id === updated.id ? updated : place)));
      notify(
        nextStatus === "visited"
          ? t("toast.markedVisited", { name: updated.name })
          : t("toast.moved", { name: updated.name, status: t(`status.${nextStatus}.label`) }),
      );
    } catch (updateError) {
      notify(errorMessage(updateError, t), "error");
    }
  }

  async function handleRatingChange(rating: number | null) {
    if (!selectedPlace) return;
    try {
      const updated = await updatePlace(selectedPlace.id, { rating });
      setPlaces((previous) => previous.map((place) => (place.id === updated.id ? updated : place)));
      notify(
        rating
          ? t("toast.rated", { name: updated.name, rating: formatNumber(rating) })
          : t("toast.ratingCleared", { name: updated.name }),
      );
    } catch (updateError) {
      notify(errorMessage(updateError, t), "error");
    }
  }

  async function handleNotesChange(notes: string) {
    if (!selectedPlace) return;
    try {
      const updated = await updatePlace(selectedPlace.id, { notes });
      setPlaces((previous) => previous.map((place) => (place.id === updated.id ? updated : place)));
    } catch (updateError) {
      notify(errorMessage(updateError, t), "error");
    }
  }

  async function handleDelete() {
    if (!selectedPlace) return;
    const place = selectedPlace;
    try {
      await deletePlace(place.id);
      setPlaces((previous) => previous.filter((item) => item.id !== place.id));
      setTrips((previous) =>
        previous.map((trip) => {
          if (!trip.placeIds.includes(place.id) && trip.cover?.placeId !== place.id) return trip;
          return {
            ...trip,
            placeIds: trip.placeIds.filter((id) => id !== place.id),
            cover: trip.cover?.placeId === place.id ? null : trip.cover,
          };
        }),
      );
      setSelectedId(null);
      notify(t("toast.removed", { name: place.name }));
    } catch (deleteError) {
      notify(errorMessage(deleteError, t), "error");
      throw deleteError;
    }
  }

  const overlayButtonBase =
    "inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold transition-[background-color,border-color,color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40";

  const summary = pinMode
    ? t("topbar.pickSpot")
    : hasFilters
      ? t("topbar.showing", {
          filtered: formatNumber(filteredPlaces.length),
          total: formatNumber(places.length),
        })
      : t("topbar.summary", {
          places: count(places.length, "common.placeCount.one", "common.placeCount.other"),
          countries: count(stats.countries, "common.countryCount.one", "common.countryCount.other"),
        });

  function toggleAccountMenu(trigger: HTMLButtonElement) {
    accountTriggerRef.current = trigger;
    setAccountMenuOpen((open) => !open);
  }

  function openProfile() {
    setAccountMenuOpen(false);
    setProfileOpen(true);
  }

  function startTour() {
    setAccountMenuOpen(false);
    setSidebarTab("places");
    setSelectedId(null);
    setSelectedTripId(null);
    setModal(null);
    setTripModal(null);
    setPinMode(false);
    setTourReplay((nonce) => nonce + 1);
  }

  function accountMenu() {
    if (!accountMenuOpen) return null;
    const menuAvatar = avatarUrl(currentUser.image);
    return (
      <>
        <div
          aria-hidden="true"
          onClick={() => {
            setAccountMenuOpen(false);
            accountTriggerRef.current?.focus();
          }}
          className="atlas-backdrop pointer-events-auto fixed inset-0 z-[1500] bg-ink/15 backdrop-blur-[2px]"
        />
        <div
          ref={accountMenuRef}
          role="menu"
          aria-label={t("auth.accountMenu")}
          tabIndex={-1}
          className="atlas-scroll atlas-menu pointer-events-auto fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-[1600] max-h-[min(78dvh,560px)] overflow-y-auto rounded-[26px] border border-line bg-cream p-3 shadow-[0_24px_60px_-22px_rgba(28,42,36,0.6)] focus:outline-none lg:absolute lg:inset-x-auto lg:bottom-auto lg:top-[76px] lg:end-7 lg:w-[280px] lg:rounded-2xl lg:p-2.5"
        >
          <button
            type="button"
            onClick={openProfile}
            aria-label={t("profile.menu")}
            className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-start transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-sage text-[12px] font-extrabold text-forest">
              {menuAvatar ? (
                <img src={menuAvatar} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-extrabold text-ink">{currentUser.name}</span>
              <span className="block truncate text-[12px] font-medium text-muted">{currentUser.email}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted rtl:rotate-180" aria-hidden="true" />
          </button>
          <div className="my-1.5 border-t border-line" />
          <LanguageSwitcher variant="menu" />
          <div className="my-1.5 border-t border-line" />
          <button
            type="button"
            onClick={startTour}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-start text-[13px] font-bold text-ink transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          >
            <Compass className="h-[18px] w-[18px] text-muted" aria-hidden="true" />
            {t("tour.replay")}
          </button>
          <button
            type="button"
            onClick={async () => {
              const signedOut = await onSignOut();
              if (signedOut) setAccountMenuOpen(false);
              else notify(t("auth.errorNetwork"), "error");
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-start text-[13px] font-bold text-coral transition-colors hover:bg-coral/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
            {t("auth.signOut")}
          </button>
        </div>
      </>
    );
  }

  return (
    <div
      ref={rootRef}
      data-sheet-snap={sheetSnap}
      className="atlas-app relative flex h-dvh w-full flex-col overflow-hidden bg-paper lg:flex-row"
    >
      <Sidebar
        places={places}
        filteredPlaces={filteredPlaces}
        trips={trips}
        activeTab={sidebarTab}
        selectedId={selectedId}
        selectedTripId={selectedTripId}
        loading={loading}
        error={error}
        tripsLoading={tripsLoading}
        tripsError={tripsError}
        search={search}
        category={category}
        status={status}
        hasFilters={hasFilters}
        sheetSnap={sheetSnap}
        sheetHandleProps={sheetHandleProps}
        onTabChange={setSidebarTab}
        onSearchChange={(value) => applyFilters({ search: value })}
        onCategoryChange={(value) => applyFilters({ category: value })}
        onStatusChange={(value) => applyFilters({ status: value })}
        onSelect={selectFromSidebar}
        onSelectTrip={selectTrip}
        onCreateTrip={openTripCreate}
        onRetry={() => void loadPlaces()}
        onRetryTrips={() => void loadTrips()}
        onClearFilters={clearFilters}
      />

      <main className="atlas-stage absolute inset-0 h-full lg:relative lg:inset-auto lg:order-2 lg:h-full lg:min-h-0 lg:flex-1 lg:p-4 lg:ps-0">
        <MapView
          places={places}
          route={mapRoute}
          selectedId={selectedId}
          focus={focus}
          pinMode={pinMode}
          onSelect={selectFromMap}
          onMapClick={handleMapClick}
          onNotify={notify}
        />

        {/* Floating top bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1400] flex items-start justify-between gap-2 p-3 lg:p-7">
          <div className="atlas-profile-slot-mobile pointer-events-auto relative flex items-center lg:hidden">
            <button
              type="button"
              data-account-menu-trigger
              data-tour="account"
              onClick={(event) => toggleAccountMenu(event.currentTarget)}
              aria-label={t("auth.accountMenu")}
              aria-haspopup="menu"
              aria-expanded={accountMenuOpen}
              title={currentUser.name}
              className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-white/70 bg-cream/90 text-ink shadow-[0_10px_28px_-14px_rgba(28,42,36,0.5)] backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              {avatarUrl(currentUser.image) ? (
                <img src={avatarUrl(currentUser.image)!} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-5 w-5" strokeWidth={2.2} />
              )}
            </button>
          </div>

          <div className="pointer-events-auto hidden items-center gap-2 rounded-full border border-white/60 bg-cream/85 px-3.5 py-2 shadow-[0_10px_28px_-16px_rgba(28,42,36,0.45)] backdrop-blur-md lg:flex">
            <span className={cx("h-1.5 w-1.5 rounded-full", pinMode ? "animate-pulse bg-coral" : "bg-forest")} />
            <p className="text-[11.5px] font-bold tracking-[0.01em] text-ink/80">{summary}</p>
          </div>

          <div className="atlas-profile-slot-desktop pointer-events-auto hidden items-center gap-2 lg:flex">
            <button
              type="button"
              data-tour="pin"
              onClick={togglePinMode}
              aria-pressed={pinMode}
              aria-label={pinMode ? t("topbar.cancelPin") : t("topbar.dropPin")}
              title={pinMode ? t("topbar.cancelPinTitle") : t("topbar.dropPinTitle")}
              className={cx(
                overlayButtonBase,
                "border shadow-[0_10px_28px_-16px_rgba(28,42,36,0.45)] backdrop-blur-md",
                pinMode
                  ? "border-transparent bg-ink text-cream"
                  : "border-white/60 bg-cream/90 text-ink hover:bg-white",
              )}
            >
              {pinMode ? <X className="h-4 w-4" strokeWidth={2.4} /> : <MapPin className="h-4 w-4" strokeWidth={2.3} />}
              <span>{pinMode ? t("topbar.cancelPin") : t("topbar.dropPin")}</span>
            </button>

            <button
              type="button"
              data-tour="add"
              onClick={openCreateModal}
              aria-label={t("topbar.addPlace")}
              title={t("topbar.addPlace")}
              className={cx(
                overlayButtonBase,
                "px-4",
                "bg-coral text-white shadow-[0_12px_26px_-12px_rgba(226,99,74,0.95)] hover:-translate-y-px hover:bg-coral-strong",
              )}
            >
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              <span>{t("topbar.addPlace")}</span>
            </button>

            <div className="relative hidden lg:block">
              <button
                type="button"
                data-account-menu-trigger
                data-tour="account"
                onClick={(event) => toggleAccountMenu(event.currentTarget)}
                aria-label={t("auth.accountMenu")}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                title={currentUser.name}
                className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-white/60 bg-cream/90 text-ink shadow-[0_10px_28px_-16px_rgba(28,42,36,0.45)] backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
              >
                {avatarUrl(currentUser.image) ? (
                  <img src={avatarUrl(currentUser.image)!} alt="" className="h-full w-full object-cover" />
                ) : (
                  <UserRound className="h-4 w-4" strokeWidth={2.2} />
                )}
              </button>
            </div>
          </div>
          {accountMenu()}
        </div>

        {/* Pin mode instructions */}
        {pinMode ? (
          <div className="atlas-pin-banner pointer-events-none absolute left-1/2 top-[64px] z-[1000] w-[calc(100%-24px)] max-w-[430px] -translate-x-1/2 lg:top-[88px]">
            <div className="flex items-center justify-center gap-2 rounded-full border border-white/20 bg-ink px-4 py-2.5 text-center text-[12px] font-bold text-cream shadow-[0_16px_36px_-16px_rgba(28,42,36,0.8)]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F2B39F]" strokeWidth={2.4} />
              {t("topbar.pinBanner")}
              <span className="hidden rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-cream/80 sm:inline">
                {t("topbar.escToCancel")}
              </span>
            </div>
          </div>
        ) : null}

        {/* Empty atlas hint on the map */}
        {!loading && !error && places.length === 0 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--atlas-sheet-height,58dvh)+86px)] z-[900] flex justify-center px-4 lg:bottom-10">
            <div className="rounded-2xl border border-white/60 bg-cream/90 px-4 py-3 text-center shadow-lg backdrop-blur-md">
              <p className="font-display text-[17px] font-semibold text-ink">{t("topbar.emptyMapTitle")}</p>
              <p className="mt-0.5 text-[11.5px] text-muted">{t("topbar.emptyMapBody")}</p>
            </div>
          </div>
        ) : null}

        {/* Thumb-zone floating actions */}
        {!selectedPlace && !activeTrip && !accountMenuOpen ? (
          <div className="atlas-fab-stack">
            <button
              type="button"
              data-tour="pin"
              onClick={togglePinMode}
              aria-pressed={pinMode}
              aria-label={pinMode ? t("topbar.cancelPin") : t("topbar.dropPin")}
              title={pinMode ? t("topbar.cancelPinTitle") : t("topbar.dropPinTitle")}
              className={cx(
                "atlas-fab border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2",
                pinMode
                  ? "border-transparent bg-ink text-cream shadow-[0_12px_28px_-4px_rgba(28,42,36,0.55),0_3px_8px_rgba(28,42,36,0.28)] focus-visible:ring-offset-ink"
                  : "border-white/70 bg-cream/95 text-ink shadow-[0_12px_30px_-4px_rgba(28,42,36,0.35),0_3px_8px_rgba(28,42,36,0.2)] backdrop-blur-md hover:bg-white",
              )}
            >
              {pinMode ? (
                <X className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <MapPin className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              data-tour="add"
              onClick={openCreateModal}
              aria-label={t("topbar.addPlace")}
              title={t("topbar.addPlace")}
              className="atlas-fab border border-transparent bg-coral text-white shadow-[0_12px_30px_-4px_rgba(226,99,74,0.6),0_3px_8px_rgba(28,42,36,0.25)] hover:bg-coral-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-coral"
            >
              <Plus className="h-6 w-6" strokeWidth={2.7} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {selectedPlace ? (
          <PlaceDetail
            key={selectedPlace.id}
            place={selectedPlace}
            onClose={() => setSelectedId(null)}
            onEdit={openEditModal}
            onStatusChange={handleStatusChange}
            onRatingChange={handleRatingChange}
            onNotesChange={handleNotesChange}
            onDelete={handleDelete}
          />
        ) : activeTrip ? (
          <TripDetail
            key={activeTrip.id}
            trip={activeTrip}
            stops={tripStops}
            onClose={closeTrip}
            onEdit={openTripEdit}
            onDelete={handleTripDelete}
            onSelectPlace={selectFromList}
          />
        ) : null}
      </main>

      {modal ? (
        <PlaceModal key={modal.key} state={modal} onClose={() => setModal(null)} onSubmit={handleModalSubmit} />
      ) : null}

      {tripModal ? (
        <TripModal
          key={tripModal.key}
          state={tripModal}
          places={places}
          onClose={() => setTripModal(null)}
          onSubmit={handleTripSubmit}
        />
      ) : null}

      {profileOpen ? (
        <ProfileModal
          user={currentUser}
          stats={{ places: places.length, countries: stats.countries, trips: trips.length }}
          onClose={() => setProfileOpen(false)}
          onUserChange={setCurrentUser}
          onNotify={notify}
        />
      ) : null}

      <AppTour userId={currentUser.id} ready={!loading} replayNonce={tourReplay} />

      {toast ? (
        <div
          key={toast.id}
          role={toast.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={cx(
            // Phones show the toast at the top centre, tucked under the top bar (and below the pin-mode banner when that is open); desktop keeps it bottom centre.
            "atlas-toast fixed left-1/2 z-[3000] flex w-max max-w-[calc(100vw-28px)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-white/10 bg-ink py-2.5 ps-3 pe-2 text-[12.5px] font-semibold text-cream shadow-[0_24px_50px_-18px_rgba(15,30,24,0.8)] lg:top-auto lg:bottom-8",
            pinMode ? "top-[114px]" : "top-16",
          )}
        >
          <span
            className={cx(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
              toast.tone === "success" && "bg-[#3C8A6A]/35 text-[#A6E3C9]",
              toast.tone === "error" && "bg-coral/25 text-[#FFB7A8]",
              toast.tone === "info" && "bg-white/10 text-cream",
            )}
          >
            {toast.tone === "success" ? (
              <Check className="h-3 w-3" strokeWidth={3} />
            ) : toast.tone === "error" ? (
              <CircleAlert className="h-3 w-3" strokeWidth={2.6} />
            ) : (
              <Info className="h-3 w-3" strokeWidth={2.6} />
            )}
          </span>
          <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label={t("topbar.dismissToast")}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-cream/60 transition-colors hover:bg-white/10 hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream/40"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
