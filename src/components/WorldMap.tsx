import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import type {
  EarthquakeItem,
  PlateBoundaryCategory,
  PlateBoundaryCollection,
  PlateBoundaryProperties,
  PlateBoundaryVisibility,
} from '../types/earthquake';
import { PLATE_BOUNDARY_STYLES } from '../utils/plateBoundaries';
import {
  formatDepth,
  formatKstDateTime,
  formatMagnitudeValue,
  getDepthStyle,
  getMagnitudeRadius,
  isFiniteNumber,
} from '../utils/usgsFeed';

const INITIAL_LAT = 20;
const INITIAL_LNG = 0;
const INITIAL_ZOOM = 2;
const MIN_ZOOM = 2;
const ZOOM_SNAP = 1;

const BOUNDARY_CATEGORIES: PlateBoundaryCategory[] = [
  'convergent',
  'divergent',
  'transform',
  'other',
];

interface MapViewState {
  lat: number;
  lng: number;
  zoom: number;
}

interface WorldMapProps {
  earthquakes: EarthquakeItem[];
  plateBoundaries: PlateBoundaryCollection | null;
  showPlateBoundaries: boolean;
  visibleBoundaryTypes: PlateBoundaryVisibility;
  onSelectEarthquake: (quake: EarthquakeItem) => void;
  onSelectBoundary: (boundary: PlateBoundaryProperties) => void;
}

function formatLatitude(lat: number): string {
  const abs = Math.abs(lat).toFixed(1);
  if (lat > 0.05) return `북위 ${abs}°`;
  if (lat < -0.05) return `남위 ${abs}°`;
  return `적도 0.0°`;
}

function formatLongitude(lng: number): string {
  const normalized = ((((lng + 180) % 360) + 360) % 360) - 180;
  const abs = Math.abs(normalized).toFixed(1);
  if (normalized > 0.05) return `동경 ${abs}°`;
  if (normalized < -0.05) return `서경 ${abs}°`;
  return `본초자오선 0.0°`;
}

function appendDetailRow(
  list: HTMLDListElement,
  label: string,
  value: string,
): void {
  const row = document.createElement('div');
  row.className =
    'flex items-baseline justify-between gap-3 py-1 border-b border-slate-100 last:border-b-0';

  const dt = document.createElement('dt');
  dt.className = 'text-xs text-slate-500 shrink-0';
  dt.textContent = label;

  const dd = document.createElement('dd');
  dd.className = 'text-xs font-medium text-slate-800 text-right tabular-nums';
  dd.textContent = value;

  row.appendChild(dt);
  row.appendChild(dd);
  list.appendChild(row);
}

function buildSafePopupElement(quake: EarthquakeItem): HTMLElement {
  const root = document.createElement('div');
  root.className = 'min-w-[235px] max-w-[290px] text-slate-900';

  const title = document.createElement('p');
  title.className = 'text-sm font-semibold text-slate-900 leading-snug mb-2';
  title.textContent = quake.place ?? '위치 설명 정보 없음';
  root.appendChild(title);

  const depthStyle = getDepthStyle(quake.depthKm);
  const depthText = isFiniteNumber(quake.depthKm)
    ? `${formatDepth(quake.depthKm)} (${depthStyle.label} · ${depthStyle.colorName})`
    : `${depthStyle.label} (${depthStyle.colorName})`;

  const list = document.createElement('dl');
  list.className = 'space-y-0.5 mb-2';

  appendDetailRow(list, '규모', formatMagnitudeValue(quake.mag));

  if (quake.magType) {
    appendDetailRow(list, '규모 종류', quake.magType);
  }

  appendDetailRow(list, '깊이', depthText);
  appendDetailRow(list, '발생 시각', formatKstDateTime(quake.timeMs));

  root.appendChild(list);

  if (isFiniteNumber(quake.depthKm) && quake.depthKm < 0) {
    const negNote = document.createElement('p');
    negNote.className =
      'text-[11px] leading-relaxed text-slate-600 bg-slate-50 border border-slate-200 rounded px-2 py-1.5 mb-2';
    negNote.textContent =
      '음수 깊이는 원자료 값을 유지한 것으로, 기준면(해수면) 또는 깊이 추정값과 관련될 수 있습니다.';
    root.appendChild(negNote);
  }

  const linkWrap = document.createElement('div');
  linkWrap.className = 'pt-1.5 border-t border-slate-200';

  if (quake.usgsUrl) {
    const link = document.createElement('a');
    link.href = quake.usgsUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className =
      'inline-block text-xs font-medium text-sky-700 underline hover:text-sky-900';
    link.textContent = 'USGS 상세 페이지 보기';
    linkWrap.appendChild(link);
  } else {
    const noLink = document.createElement('span');
    noLink.className = 'text-xs text-slate-500';
    noLink.textContent = '유효한 USGS 상세 링크 없음';
    linkWrap.appendChild(noLink);
  }

  root.appendChild(linkWrap);
  return root;
}

function buildSafeBoundaryPopupElement(
  props: PlateBoundaryProperties,
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'min-w-[210px] max-w-[270px] text-slate-900';

  const heading = document.createElement('p');
  heading.className = 'text-xs font-medium text-slate-500 mb-0.5';
  heading.textContent = '판 경계선';
  root.appendChild(heading);

  const labelEl = document.createElement('p');
  labelEl.className = 'text-sm font-semibold text-slate-900 mb-2';
  labelEl.textContent = props.translatedLabel;
  root.appendChild(labelEl);

  const list = document.createElement('dl');
  list.className = 'space-y-0.5';

  if (props.name) {
    appendDetailRow(list, '원문 이름(NAME)', props.name);
  } else {
    appendDetailRow(list, '원문 이름(NAME)', '기록 없음');
  }

  root.appendChild(list);
  return root;
}

export default function WorldMap({
  earthquakes,
  plateBoundaries,
  showPlateBoundaries,
  visibleBoundaryTypes,
  onSelectEarthquake,
  onSelectBoundary,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const plateLayersRef = useRef<
    Partial<Record<PlateBoundaryCategory, L.GeoJSON>>
  >({});

  const onSelectEarthquakeRef = useRef(onSelectEarthquake);
  const onSelectBoundaryRef = useRef(onSelectBoundary);

  useEffect(() => {
    onSelectEarthquakeRef.current = onSelectEarthquake;
  }, [onSelectEarthquake]);

  useEffect(() => {
    onSelectBoundaryRef.current = onSelectBoundary;
  }, [onSelectBoundary]);

  const [viewState, setViewState] = useState<MapViewState>({
    lat: INITIAL_LAT,
    lng: INITIAL_LNG,
    zoom: INITIAL_ZOOM,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [INITIAL_LAT, INITIAL_LNG],
      zoom: INITIAL_ZOOM,
      minZoom: MIN_ZOOM,
      maxZoom: 18,
      zoomSnap: ZOOM_SNAP,
      zoomDelta: 1,
      scrollWheelZoom: true,
      attributionControl: true,
    });

    mapRef.current = map;

    // Ensure plate boundaries always render below earthquake circles so circle clicks are never blocked
    const platePane = map.createPane('plateBoundariesPane');
    platePane.style.zIndex = '380';

    const eqPane = map.createPane('earthquakesPane');
    eqPane.style.zIndex = '450';

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
    }).addTo(map);

    const markerLayer = L.layerGroup().addTo(map);
    markerLayerRef.current = markerLayer;

    const syncViewState = () => {
      const center = map.getCenter();
      setViewState({
        lat: center.lat,
        lng: center.lng,
        zoom: map.getZoom(),
      });
    };

    map.on('moveend zoomend', syncViewState);

    const handleWheelCapture = (event: WheelEvent) => {
      if (event.deltaY > 0) {
        const nextZoom = map.getZoom() - ZOOM_SNAP;
        if (nextZoom < map.getMinZoom()) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    };

    container.addEventListener('wheel', handleWheelCapture, {
      capture: true,
      passive: false,
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ pan: false });
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      container.removeEventListener('wheel', handleWheelCapture, {
        capture: true,
      });
      map.off('moveend zoomend', syncViewState);
      BOUNDARY_CATEGORIES.forEach((cat) => {
        const layer = plateLayersRef.current[cat];
        if (layer) {
          layer.remove();
        }
      });
      plateLayersRef.current = {};
      markerLayer.clearLayers();
      markerLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Build reusable L.geoJSON layers once when plate boundary collection loads
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    BOUNDARY_CATEGORIES.forEach((cat) => {
      const existing = plateLayersRef.current[cat];
      if (existing) {
        map.removeLayer(existing);
        delete plateLayersRef.current[cat];
      }
    });

    if (!plateBoundaries) {
      return;
    }

    BOUNDARY_CATEGORIES.forEach((cat) => {
      const styleCfg = PLATE_BOUNDARY_STYLES[cat];
      const categoryFeatures = plateBoundaries.features.filter(
        (f) => f.properties.category === cat,
      );

      if (categoryFeatures.length === 0) {
        return;
      }

      const geoJsonLayer = L.geoJSON(
        {
          type: 'FeatureCollection',
          features: categoryFeatures,
        } as GeoJSON.FeatureCollection,
        {
          pane: 'plateBoundariesPane',
          style: () => ({
            color: styleCfg.color,
            weight: styleCfg.weight,
            opacity: styleCfg.opacity,
            dashArray: styleCfg.dashArray,
            lineCap: 'butt',
          }),
          onEachFeature: (feature, layer) => {
            const props = feature.properties as
              | PlateBoundaryProperties
              | undefined;
            if (!props) return;
            layer.bindPopup(() => buildSafeBoundaryPopupElement(props), {
              maxWidth: 280,
            });
            layer.on('click', () => {
              onSelectBoundaryRef.current(props);
            });
          },
        },
      );

      plateLayersRef.current[cat] = geoJsonLayer;
    });
  }, [plateBoundaries]);

  // Reuse cached L.geoJSON layers when toggling master switch or boundary types
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    BOUNDARY_CATEGORIES.forEach((cat) => {
      const layer = plateLayersRef.current[cat];
      if (!layer) return;

      const shouldShow = showPlateBoundaries && visibleBoundaryTypes[cat];
      const currentlyOnMap = map.hasLayer(layer);

      if (shouldShow && !currentlyOnMap) {
        layer.addTo(map);
      } else if (!shouldShow && currentlyOnMap) {
        map.removeLayer(layer);
      }
    });
  }, [plateBoundaries, showPlateBoundaries, visibleBoundaryTypes]);

  useEffect(() => {
    const markerLayer = markerLayerRef.current;
    if (!markerLayer) return;

    markerLayer.clearLayers();

    earthquakes.forEach((quake) => {
      const depthStyle = getDepthStyle(quake.depthKm);
      const radius = getMagnitudeRadius(quake.mag);

      // Pass [latitude, longitude] to Leaflet circleMarker in earthquakesPane (above plate boundaries)
      const marker = L.circleMarker([quake.lat, quake.lng], {
        pane: 'earthquakesPane',
        radius,
        color: depthStyle.strokeColor,
        weight: 1.5,
        fillColor: depthStyle.fillColor,
        fillOpacity: 0.72,
      });

      marker.bindPopup(() => buildSafePopupElement(quake), {
        maxWidth: 310,
      });

      marker.on('click', () => {
        onSelectEarthquakeRef.current(quake);
      });

      marker.addTo(markerLayer);
    });
  }, [earthquakes]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([INITIAL_LAT, INITIAL_LNG], INITIAL_ZOOM);
  };

  return (
    <section
      aria-label="세계지도 탐색 영역"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 sm:px-5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-600">
          <span className="font-medium text-slate-800">현재 지도 위치</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-700">
            {formatLatitude(viewState.lat)}, {formatLongitude(viewState.lng)}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-700">
            확대 수준 {viewState.zoom}
          </span>
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-sky-800 bg-white border border-slate-300 rounded-lg hover:bg-sky-50 hover:border-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>처음 위치로</span>
        </button>
      </div>

      <div
        ref={containerRef}
        className="w-full h-[420px] sm:h-[500px] lg:h-[580px] relative z-0"
        role="region"
        aria-label="세계지도"
      />
    </section>
  );
}
