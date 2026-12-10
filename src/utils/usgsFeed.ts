import type {
  DepthFilter,
  EarthquakeItem,
  FeedPeriod,
  ParsedUsgsFeed,
} from '../types/earthquake';

export interface PeriodOption {
  value: FeedPeriod;
  label: string;
  url: string;
}

export const PERIOD_OPTIONS: PeriodOption[] = [
  {
    value: 'day',
    label: '최근 24시간',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  },
  {
    value: 'week',
    label: '최근 7일',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson',
  },
  {
    value: 'month',
    label: '최근 30일',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson',
  },
];

export const DEFAULT_PERIOD: FeedPeriod = 'week';
export const DEFAULT_MIN_MAGNITUDE = 2.5;
export const DEFAULT_DEPTH_FILTER: DepthFilter = 'all';

export const MIN_MAGNITUDE_OPTIONS: number[] = [
  2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0,
];

export interface DepthFilterOption {
  value: DepthFilter;
  label: string;
}

export const DEPTH_FILTER_OPTIONS: DepthFilterOption[] = [
  { value: 'all', label: '전체' },
  { value: 'shallow', label: '70km 미만' },
  { value: 'intermediate', label: '70~300km 미만' },
  { value: 'deep', label: '300km 이상' },
  { value: 'unknown', label: '정보 없음' },
];

export function getPeriodOption(period: FeedPeriod): PeriodOption {
  return (
    PERIOD_OPTIONS.find((item) => item.value === period) ?? PERIOD_OPTIONS[1]
  );
}

export function getDepthFilterLabel(depthFilter: DepthFilter): string {
  return (
    DEPTH_FILTER_OPTIONS.find((item) => item.value === depthFilter)?.label ??
    '전체'
  );
}

export type DepthCategoryKey = 'shallow' | 'intermediate' | 'deep' | 'unknown';

export interface DepthStyleInfo {
  key: DepthCategoryKey;
  label: string;
  colorName: string;
  fillColor: string;
  strokeColor: string;
}

export const DEPTH_STYLE_LEGEND: DepthStyleInfo[] = [
  {
    key: 'shallow',
    label: '70km 미만',
    colorName: '주황색',
    fillColor: '#f97316',
    strokeColor: '#c2410c',
  },
  {
    key: 'intermediate',
    label: '70km 이상 300km 미만',
    colorName: '파란색',
    fillColor: '#2563eb',
    strokeColor: '#1d4ed8',
  },
  {
    key: 'deep',
    label: '300km 이상',
    colorName: '보라색',
    fillColor: '#9333ea',
    strokeColor: '#6b21a8',
  },
  {
    key: 'unknown',
    label: '깊이 정보 없음',
    colorName: '회색',
    fillColor: '#64748b',
    strokeColor: '#334155',
  },
];

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function getMagnitudeRadius(mag: number | null): number {
  if (!isFiniteNumber(mag)) {
    return 4;
  }
  return Math.max(4, Math.min(22, 4 + (mag - 2.5) * 3));
}

export function getDepthStyle(depthKm: number | null): DepthStyleInfo {
  if (!isFiniteNumber(depthKm)) {
    return DEPTH_STYLE_LEGEND[3];
  }
  if (depthKm < 70) {
    return DEPTH_STYLE_LEGEND[0];
  }
  if (depthKm < 300) {
    return DEPTH_STYLE_LEGEND[1];
  }
  return DEPTH_STYLE_LEGEND[2];
}

export function matchesDepthFilter(
  depthKm: number | null,
  depthFilter: DepthFilter,
): boolean {
  if (depthFilter === 'all') {
    return true;
  }
  if (depthFilter === 'unknown') {
    return !isFiniteNumber(depthKm);
  }
  if (!isFiniteNumber(depthKm)) {
    return false;
  }
  if (depthFilter === 'shallow') {
    return depthKm < 70;
  }
  if (depthFilter === 'intermediate') {
    return depthKm >= 70 && depthKm < 300;
  }
  return depthKm >= 300;
}

export function filterEarthquakes(
  earthquakes: EarthquakeItem[],
  minMagnitude: number,
  depthFilter: DepthFilter,
): EarthquakeItem[] {
  return earthquakes.filter((quake) => {
    const matchesMag = isFiniteNumber(quake.mag)
      ? quake.mag >= minMagnitude
      : minMagnitude <= DEFAULT_MIN_MAGNITUDE;
    if (!matchesMag) {
      return false;
    }
    return matchesDepthFilter(quake.depthKm, depthFilter);
  });
}

export function getMaxValidMagnitude(
  earthquakes: EarthquakeItem[],
): number | null {
  let maxMag: number | null = null;
  for (const quake of earthquakes) {
    if (!isFiniteNumber(quake.mag)) {
      continue;
    }
    if (maxMag === null || quake.mag > maxMag) {
      maxMag = quake.mag;
    }
  }
  return maxMag;
}

export function isValidUsgsHttpsUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (hostname !== 'earthquake.usgs.gov' && !hostname.endsWith('.usgs.gov')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const kstFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function formatKstDateTime(timestampMs: number | null): string {
  if (!isFiniteNumber(timestampMs)) {
    return '시각 정보 없음';
  }
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) {
    return '시각 정보 없음';
  }
  return `${kstFormatter.format(date)} (한국시간 KST)`;
}

export function formatMagnitudeValue(mag: number | null): string {
  if (!isFiniteNumber(mag)) {
    return '값 없음';
  }
  return mag.toFixed(1);
}

export function formatDepth(depthKm: number | null): string {
  if (!isFiniteNumber(depthKm)) {
    return '깊이 정보 없음';
  }
  return `${depthKm.toFixed(1)} km`;
}

export function parseUsgsGeoJson(raw: unknown): ParsedUsgsFeed {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('올바른 GeoJSON 응답 형식이 아닙니다.');
  }

  const record = raw as Record<string, unknown>;
  if (record.type !== 'FeatureCollection' || !Array.isArray(record.features)) {
    throw new Error('GeoJSON FeatureCollection 형식이 아닙니다.');
  }

  const metadata =
    typeof record.metadata === 'object' && record.metadata !== null
      ? (record.metadata as Record<string, unknown>)
      : null;

  const generatedAtMs =
    metadata && isFiniteNumber(metadata.generated) ? metadata.generated : null;

  const earthquakes: EarthquakeItem[] = [];
  let excludedInvalidCount = 0;
  let excludedNonEarthquakeCount = 0;

  record.features.forEach((featureRaw, index) => {
    if (typeof featureRaw !== 'object' || featureRaw === null) {
      excludedInvalidCount += 1;
      return;
    }

    const feature = featureRaw as Record<string, unknown>;
    const props =
      typeof feature.properties === 'object' && feature.properties !== null
        ? (feature.properties as Record<string, unknown>)
        : null;

    if (!props || props.type !== 'earthquake') {
      excludedNonEarthquakeCount += 1;
      return;
    }

    const geometry =
      typeof feature.geometry === 'object' && feature.geometry !== null
        ? (feature.geometry as Record<string, unknown>)
        : null;

    const coords =
      geometry && geometry.type === 'Point' && Array.isArray(geometry.coordinates)
        ? geometry.coordinates
        : null;

    if (!coords || coords.length < 2) {
      excludedInvalidCount += 1;
      return;
    }

    // Standard GeoJSON Point order: [longitude, latitude, depth]
    const lng = coords[0];
    const lat = coords[1];
    const rawDepth = coords.length >= 3 ? coords[2] : null;

    if (
      !isFiniteNumber(lng) ||
      !isFiniteNumber(lat) ||
      lng < -180 ||
      lng > 180 ||
      lat < -90 ||
      lat > 90
    ) {
      excludedInvalidCount += 1;
      return;
    }

    // Preserve raw depth value including negative values without clamping to 0
    const depthKm = isFiniteNumber(rawDepth) ? rawDepth : null;
    const mag = isFiniteNumber(props.mag) ? props.mag : null;
    const magType =
      typeof props.magType === 'string' && props.magType.trim().length > 0
        ? props.magType.trim()
        : null;
    const place =
      typeof props.place === 'string' && props.place.trim().length > 0
        ? props.place.trim()
        : null;
    const timeMs = isFiniteNumber(props.time) ? props.time : null;
    const usgsUrl = isValidUsgsHttpsUrl(props.url);

    const id =
      typeof feature.id === 'string' && feature.id.trim().length > 0
        ? feature.id.trim()
        : `eq-${index}`;

    earthquakes.push({
      id,
      lat,
      lng,
      depthKm,
      mag,
      magType,
      place,
      timeMs,
      usgsUrl,
    });
  });

  return {
    earthquakes,
    excludedInvalidCount,
    excludedNonEarthquakeCount,
    generatedAtMs,
  };
}
