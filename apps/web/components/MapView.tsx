"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import L, { type Map as LeafletMap } from "leaflet";
import { AttributionControl, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { LoaderCircle, LocateFixed, Maximize2, Minus, Plus } from "lucide-react";
import { CATEGORY_META, type Place, type PlaceCategory } from "@atlas/shared";
import { CategoryIcon } from "./CategoryIcon";
import { cx } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

const INITIAL_CENTER: [number, number] = [24, 8];
const INITIAL_ZOOM = 2.25;
const ALL_CATEGORIES = Object.keys(CATEGORY_META) as PlaceCategory[];

export interface MapFocus {
  lat: number;
  lng: number;
  zoom?: number;
  nonce: number;
}

export interface MapRoute {
  id: string;
  places: Place[];
}

interface MapViewProps {
  places: Place[];
  route: MapRoute | null;
  selectedId: string | null;
  focus: MapFocus | null;
  pinMode: boolean;
  onSelect: (id: string) => void;
  onMapClick: (lat: number, lng: number) => void;
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/** Height of the mobile places drawer currently covering the bottom of the map (0 on desktop). */
function sheetInset(map: LeafletMap): number {
  const raw = getComputedStyle(map.getContainer()).getPropertyValue("--atlas-sheet-height");
  const sheet = Number.parseFloat(raw);
  if (!Number.isFinite(sheet) || sheet <= 0) return 0;
  return Math.min(sheet, map.getSize().y);
}

/** Shift a target so it lands in the centre of the map area visible above the mobile drawer. */
function centerAboveSheet(map: LeafletMap, lat: number, lng: number, zoom: number): [number, number] {
  const inset = sheetInset(map);
  if (inset <= 0) return [lat, lng];
  const center = map.unproject(map.project([lat, lng], zoom).add([0, inset / 2]), zoom);
  return [center.lat, center.lng];
}

function fitAllPlaces(map: LeafletMap, places: Place[], animate = true): void {
  if (places.length === 0) {
    map.flyTo(centerAboveSheet(map, INITIAL_CENTER[0], INITIAL_CENTER[1], INITIAL_ZOOM), INITIAL_ZOOM, {
      duration: animate ? 0.8 : 0,
      animate,
    });
    return;
  }

  if (places.length === 1) {
    const only = places[0]!;
    map.flyTo(centerAboveSheet(map, only.lat, only.lng, 7), 7, { duration: animate ? 0.9 : 0, animate });
    return;
  }

  const bounds = L.latLngBounds(places.map((place) => [place.lat, place.lng] as [number, number]));
  const size = map.getSize();
  const inset = sheetInset(map);
  const visibleHeight = Math.max(120, size.y - inset);
  const compact = size.x < 640 || visibleHeight < 430;
  const topPadding = compact ? 74 : 76;
  const bottomPadding =
    inset > 0
      ? Math.min(inset + 16, Math.max(0, size.y - topPadding - 120))
      : compact
        ? 92
        : 86;
  map.flyToBounds(bounds, {
    paddingTopLeft: compact ? [28, topPadding] : [48, topPadding],
    paddingBottomRight: compact ? [32, bottomPadding] : [64, bottomPadding],
    maxZoom: 5.5,
    duration: animate ? 1 : 0,
    animate,
  });
}

function fitRoute(map: LeafletMap, routePlaces: Place[]): void {
  if (routePlaces.length === 0) return;
  if (routePlaces.length === 1) {
    const only = routePlaces[0]!;
    map.flyTo(centerAboveSheet(map, only.lat, only.lng, 8), 8, { duration: 1 });
    return;
  }
  const bounds = L.latLngBounds(routePlaces.map((place) => [place.lat, place.lng] as [number, number]));
  const size = map.getSize();
  const inset = sheetInset(map);
  const compact = size.x < 640 || size.y - inset < 430;
  const topPadding = compact ? 78 : 80;
  const bottomPadding =
    inset > 0
      ? Math.min(inset + 28, Math.max(0, size.y - topPadding - 130))
      : compact
        ? 96
        : 90;
  map.flyToBounds(bounds, {
    paddingTopLeft: compact ? [30, topPadding] : [56, topPadding],
    paddingBottomRight: compact ? [34, bottomPadding] : [72, bottomPadding],
    maxZoom: 8,
    duration: 1,
    animate: true,
  });
}

function MapBridge({
  places,
  route,
  pinMode,
  onMapClick,
  focus,
}: {
  places: Place[];
  route: MapRoute | null;
  pinMode: boolean;
  onMapClick: (lat: number, lng: number) => void;
  focus: MapFocus | null;
}) {
  const map = useMap();
  const initialFitDone = useRef(false);
  const lastRouteId = useRef<string | null>(null);
  const lastRouteCount = useRef(0);

  useMapEvents({
    click(event) {
      if (pinMode) onMapClick(event.latlng.lat, event.latlng.lng);
    },
  });

  /* Frame the whole collection once places are available, whatever the screen shape. */
  useEffect(() => {
    if (initialFitDone.current || places.length === 0) return;
    initialFitDone.current = true;
    fitAllPlaces(map, places, false);
  }, [map, places]);

  useEffect(() => {
    if (!focus) return;
    const zoom = focus.zoom ?? 6.5;
    map.flyTo(centerAboveSheet(map, focus.lat, focus.lng, zoom), zoom, { duration: 1.05 });
  }, [focus, map]);

  /* Frame the active chapter's route whenever it changes or its stops are edited. */
  useEffect(() => {
    if (!route) {
      lastRouteId.current = null;
      lastRouteCount.current = 0;
      return;
    }
    if (lastRouteId.current === route.id && lastRouteCount.current === route.places.length) return;
    lastRouteId.current = route.id;
    lastRouteCount.current = route.places.length;
    fitRoute(map, route.places);
  }, [map, route]);

  return null;
}

function MapTools({ places, onNotify }: { places: Place[]; onNotify: MapViewProps["onNotify"] }) {
  const { t } = useI18n();
  const map = useMap();
  const [locating, setLocating] = useState(false);

  function locate() {
    if (!("geolocation" in navigator)) {
      onNotify(t("map.geoUnsupported"), "error");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const { latitude, longitude } = position.coords;
        map.flyTo(centerAboveSheet(map, latitude, longitude, 10), 10, { duration: 1.1 });
        onNotify(t("map.geoLocated"), "info");
      },
      () => {
        setLocating(false);
        onNotify(t("map.geoDenied"), "error");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  }

  return (
    <div className="atlas-map-tools" role="group" aria-label={t("map.controls")}>
      <button type="button" className="atlas-map-tool" onClick={() => map.zoomIn(0.75)} aria-label={t("map.zoomIn")} title={t("map.zoomIn")}>
        <Plus className="h-4 w-4" strokeWidth={2.4} />
      </button>
      <button type="button" className="atlas-map-tool" onClick={() => map.zoomOut(0.75)} aria-label={t("map.zoomOut")} title={t("map.zoomOut")}>
        <Minus className="h-4 w-4" strokeWidth={2.4} />
      </button>
      <span className="atlas-map-tool-divider" aria-hidden="true" />
      <button
        type="button"
        className="atlas-map-tool"
        onClick={() => fitAllPlaces(map, places)}
        aria-label={t("map.fitAll")}
        title={t("map.fitAllTitle")}
      >
        <Maximize2 className="h-4 w-4" strokeWidth={2.3} />
      </button>
      <button type="button" className="atlas-map-tool" onClick={locate} aria-label={t("map.locate")} title={t("map.locate")}>
        {locating ? (
          <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={2.3} />
        ) : (
          <LocateFixed className="h-4 w-4" strokeWidth={2.3} />
        )}
      </button>
    </div>
  );
}

export default memo(function MapView({
  places,
  route,
  selectedId,
  focus,
  pinMode,
  onSelect,
  onMapClick,
  onNotify,
}: MapViewProps) {
  const { t } = useI18n();
  const routePositions = useMemo(
    () => (route ? route.places.map((place) => [place.lat, place.lng] as [number, number]) : []),
    [route],
  );
  const icons = useMemo(() => {
    const glyphs = Object.fromEntries(
      ALL_CATEGORIES.map((category) => [category, renderToStaticMarkup(<CategoryIcon category={category} />)]),
    ) as Record<PlaceCategory, string>;

    const result: Record<string, L.DivIcon> = {};
    for (const place of places) {
      const selected = place.id === selectedId;
      const meta = CATEGORY_META[place.category];
      const label = selected ? `<span class="atlas-pin-label">${escapeHtml(place.name)}</span>` : "";
      result[place.id] = L.divIcon({
        className: "atlas-pin-host",
        html: `<div class="atlas-pin${selected ? " atlas-pin-selected" : ""}" style="--pin-color:${meta.color}"><span class="atlas-pin-badge">${glyphs[place.category]}</span>${label}</div>`,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });
    }
    return result;
  }, [places, selectedId]);

  return (
    <div
      className={cx(
        "relative h-full w-full overflow-hidden bg-paper lg:rounded-[26px] lg:shadow-[0_18px_50px_-28px_rgba(28,42,36,0.45)] lg:ring-1 lg:ring-ink/10",
        pinMode && "atlas-map-pinning",
      )}
    >
      <MapContainer
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        zoomSnap={0.25}
        zoomDelta={0.75}
        wheelPxPerZoomLevel={90}
        minZoom={0.5}
        maxZoom={18}
        worldCopyJump
        scrollWheelZoom
        zoomControl={false}
        attributionControl={false}
        className="atlas-map-canvas h-full w-full"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution={t("map.attribution")}
          maxZoom={19}
        />
        <AttributionControl position="bottomleft" prefix={false} />

        {routePositions.length > 1 ? (
          <>
            <Polyline
              positions={routePositions}
              pathOptions={{ color: "#FBF6EC", weight: 8, opacity: 0.85, lineCap: "round", lineJoin: "round" }}
              interactive={false}
            />
            <Polyline
              positions={routePositions}
              pathOptions={{ color: "#E2634A", weight: 4, opacity: 0.95, dashArray: "1 10", lineCap: "round" }}
              interactive={false}
            />
          </>
        ) : null}

        {places.map((place) => {
          const selected = place.id === selectedId;
          return (
            <Marker
              key={place.id}
              position={[place.lat, place.lng]}
              icon={icons[place.id]}
              zIndexOffset={selected ? 1000 : 0}
              keyboard
              title={place.name}
              eventHandlers={{ click: () => onSelect(place.id) }}
            />
          );
        })}

        <MapBridge places={places} route={route} pinMode={pinMode} onMapClick={onMapClick} focus={focus} />
        <MapTools places={places} onNotify={onNotify} />
      </MapContainer>
    </div>
  );
});
