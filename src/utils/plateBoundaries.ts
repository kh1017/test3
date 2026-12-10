import type {
  PlateBoundaryCategory,
  PlateBoundaryCollection,
  PlateBoundaryFeature,
  PlateBoundaryVisibility,
} from '../types/earthquake';
import { isFiniteNumber } from './usgsFeed';

export const USGS_PLATE_BOUNDARIES_QUERY_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer/1/query?where=1%3D1&outFields=NAME%2CLABEL&outSR=4326&f=geojson';

export const USGS_PLATE_BOUNDARIES_SERVICE_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer';

export const DEFAULT_BOUNDARY_VISIBILITY: PlateBoundaryVisibility = {
  convergent: true,
  divergent: true,
  transform: true,
  other: true,
};

export interface PlateBoundaryStyleConfig {
  category: PlateBoundaryCategory;
  label: string;
  lineDescription: string;
  color: string;
  weight: number;
  opacity: number;
  dashArray?: string;
}

export const PLATE_BOUNDARY_STYLES: Record<
  PlateBoundaryCategory,
  PlateBoundaryStyleConfig
> = {
  convergent: {
    category: 'convergent',
    label: '수렴 경계',
    lineDescription: '짙은 붉은 실선',
    color: '#991b1b',
    weight: 2.2,
    opacity: 0.9,
  },
  divergent: {
    category: 'divergent',
    label: '발산 경계',
    lineDescription: '짙은 청록색 긴 점선',
    color: '#0f766e',
    weight: 2.2,
    opacity: 0.9,
    dashArray: '10 6',
  },
  transform: {
    category: 'transform',
    label: '보존 경계',
    lineDescription: '짙은 회색 짧은 점선',
    color: '#334155',
    weight: 2.0,
    opacity: 0.9,
    dashArray: '3 5',
  },
  other: {
    category: 'other',
    label: '기타·미분류 경계',
    lineDescription: '옅은 회색 점선',
    color: '#94a3b8',
    weight: 1.8,
    opacity: 0.85,
    dashArray: '4 4',
  },
};

export const PLATE_BOUNDARY_STYLE_LIST: PlateBoundaryStyleConfig[] = [
  PLATE_BOUNDARY_STYLES.convergent,
  PLATE_BOUNDARY_STYLES.divergent,
  PLATE_BOUNDARY_STYLES.transform,
  PLATE_BOUNDARY_STYLES.other,
];

export function translateBoundaryLabel(rawLabel: unknown): {
  category: PlateBoundaryCategory;
  translatedLabel: string;
  rawLabel: string | null;
} {
  const cleaned =
    typeof rawLabel === 'string' && rawLabel.trim().length > 0
      ? rawLabel.trim()
      : null;

  switch (cleaned) {
    case 'Convergent Boundary':
      return {
        category: 'convergent',
        translatedLabel: '수렴 경계',
        rawLabel: cleaned,
      };
    case 'Divergent Boundary':
      return {
        category: 'divergent',
        translatedLabel: '발산 경계',
        rawLabel: cleaned,
      };
    case 'Transform Boundary':
      return {
        category: 'transform',
        translatedLabel: '보존 경계',
        rawLabel: cleaned,
      };
    default:
      return {
        category: 'other',
        translatedLabel: '기타·미분류 경계',
        rawLabel: cleaned,
      };
  }
}

function validateWgs84Crs(raw: Record<string, unknown>): void {
  if (!('crs' in raw) || raw.crs == null) {
    return;
  }
  if (typeof raw.crs !== 'object') {
    throw new Error('판 경계 좌표계(CRS) 형식이 올바르지 않습니다.');
  }
  const crsObj = raw.crs as Record<string, unknown>;
  const props =
    typeof crsObj.properties === 'object' && crsObj.properties !== null
      ? (crsObj.properties as Record<string, unknown>)
      : null;
  const crsName =
    props && typeof props.name === 'string' ? props.name.toUpperCase() : '';

  const isWgs84 =
    crsName.includes('CRS84') ||
    crsName.includes('4326') ||
    crsName === 'WGS84';

  if (!isWgs84) {
    throw new Error(
      `지원하지 않는 좌표계(${crsName || '알 수 없음'})가 반환되었습니다.`,
    );
  }
}

function isValidCoordPair(coord: unknown): coord is [number, number] {
  if (!Array.isArray(coord) || coord.length < 2) {
    return false;
  }
  const lng = coord[0];
  const lat = coord[1];
  return (
    isFiniteNumber(lng) &&
    isFiniteNumber(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

/**
 * Splits a single polyline wherever consecutive points jump across the antimeridian (|Δlng| > 180°)
 * so Leaflet never draws an artificial horizontal line across the world map.
 */
function splitLineAtAntimeridian(rawCoords: unknown[]): number[][][] {
  const validPoints: [number, number][] = [];
  for (const pt of rawCoords) {
    if (isValidCoordPair(pt)) {
      validPoints.push([pt[0], pt[1]]);
    }
  }
  if (validPoints.length < 2) {
    return [];
  }

  const segments: number[][][] = [];
  let currentSegment: number[][] = [[validPoints[0][0], validPoints[0][1]]];

  for (let i = 1; i < validPoints.length; i += 1) {
    const [lng1, lat1] = validPoints[i - 1];
    const [lng2, lat2] = validPoints[i];
    const diff = lng2 - lng1;

    if (Math.abs(diff) > 180) {
      // Interpolate latitude at the ±180° meridian crossing
      const wrappedLng2 = diff > 0 ? lng2 - 360 : lng2 + 360;
      const boundaryLng = diff > 0 ? -180 : 180;
      const denom = wrappedLng2 - lng1;
      const t = denom !== 0 ? (boundaryLng - lng1) / denom : 0.5;
      const clampedT = Math.max(0, Math.min(1, t));
      const crossLat = lat1 + clampedT * (lat2 - lat1);

      currentSegment.push([boundaryLng, crossLat]);
      if (currentSegment.length >= 2) {
        segments.push(currentSegment);
      }

      const oppositeBoundaryLng = -boundaryLng;
      currentSegment = [
        [oppositeBoundaryLng, crossLat],
        [lng2, lat2],
      ];
    } else {
      currentSegment.push([lng2, lat2]);
    }
  }

  if (currentSegment.length >= 2) {
    segments.push(currentSegment);
  }

  return segments;
}

function parseBoundaryGeometry(
  rawGeometry: unknown,
): PlateBoundaryFeature['geometry'] | null {
  if (typeof rawGeometry !== 'object' || rawGeometry === null) {
    return null;
  }
  const geom = rawGeometry as Record<string, unknown>;
  if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
    const segments = splitLineAtAntimeridian(geom.coordinates);
    if (segments.length === 0) return null;
    if (segments.length === 1) {
      return { type: 'LineString', coordinates: segments[0] };
    }
    return { type: 'MultiLineString', coordinates: segments };
  }

  if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
    const allSegments: number[][][] = [];
    for (const line of geom.coordinates) {
      if (Array.isArray(line)) {
        const split = splitLineAtAntimeridian(line);
        allSegments.push(...split);
      }
    }
    if (allSegments.length === 0) return null;
    if (allSegments.length === 1) {
      return { type: 'LineString', coordinates: allSegments[0] };
    }
    return { type: 'MultiLineString', coordinates: allSegments };
  }

  return null;
}

interface ParsedPageResult {
  features: PlateBoundaryFeature[];
  rawFeatureCount: number;
  exceededTransferLimit: boolean;
}

function parseArcGisGeoJsonPage(
  raw: unknown,
  pageOffset: number,
): ParsedPageResult {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('올바른 판 경계 GeoJSON 응답이 아닙니다.');
  }

  const record = raw as Record<string, unknown>;

  if ('error' in record && record.error != null) {
    const errObj =
      typeof record.error === 'object'
        ? (record.error as Record<string, unknown>)
        : null;
    const msg =
      errObj && typeof errObj.message === 'string'
        ? errObj.message
        : 'ArcGIS 서버 오류 응답이 반환되었습니다.';
    throw new Error(msg);
  }

  if (record.type !== 'FeatureCollection' || !Array.isArray(record.features)) {
    throw new Error('판 경계 응답이 GeoJSON FeatureCollection 형식이 아닙니다.');
  }

  validateWgs84Crs(record);

  const propsMeta =
    typeof record.properties === 'object' && record.properties !== null
      ? (record.properties as Record<string, unknown>)
      : null;

  const exceededTransferLimit =
    record.exceededTransferLimit === true ||
    propsMeta?.exceededTransferLimit === true;

  const features: PlateBoundaryFeature[] = [];

  record.features.forEach((rawFeature, idx) => {
    if (typeof rawFeature !== 'object' || rawFeature === null) {
      return;
    }
    const f = rawFeature as Record<string, unknown>;
    const geometry = parseBoundaryGeometry(f.geometry);
    if (!geometry) {
      return;
    }

    const props =
      typeof f.properties === 'object' && f.properties !== null
        ? (f.properties as Record<string, unknown>)
        : {};

    const name =
      typeof props.NAME === 'string' && props.NAME.trim().length > 0
        ? props.NAME.trim()
        : null;

    const { category, translatedLabel, rawLabel } = translateBoundaryLabel(
      props.LABEL,
    );

    const id =
      typeof f.id === 'string' || typeof f.id === 'number'
        ? `pb-${String(f.id)}`
        : `pb-${pageOffset + idx}`;

    features.push({
      type: 'Feature',
      geometry,
      properties: {
        id,
        name,
        rawLabel,
        category,
        translatedLabel,
      },
    });
  });

  return {
    features,
    rawFeatureCount: record.features.length,
    exceededTransferLimit,
  };
}

export async function fetchAllPlateBoundaries(
  signal?: AbortSignal,
): Promise<PlateBoundaryCollection> {
  const allFeatures: PlateBoundaryFeature[] = [];
  let offset = 0;
  let pageSize = 1000;
  const maxPages = 30;

  for (let page = 0; page < maxPages; page += 1) {
    const url =
      page === 0
        ? USGS_PLATE_BOUNDARIES_QUERY_URL
        : `${USGS_PLATE_BOUNDARIES_QUERY_URL}&resultOffset=${offset}&resultRecordCount=${pageSize}`;

    const response = await fetch(url, {
      method: 'GET',
      signal,
      headers: {
        Accept: 'application/geo+json, application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`판 경계 서버 응답 오류 (HTTP ${response.status})`);
    }

    const rawJson: unknown = await response.json();
    const parsedPage = parseArcGisGeoJsonPage(rawJson, offset);
    allFeatures.push(...parsedPage.features);

    if (!parsedPage.exceededTransferLimit || parsedPage.rawFeatureCount === 0) {
      break;
    }

    if (page === 0) {
      pageSize = parsedPage.rawFeatureCount;
    }
    offset += parsedPage.rawFeatureCount;
  }

  return {
    type: 'FeatureCollection',
    features: allFeatures,
  };
}
