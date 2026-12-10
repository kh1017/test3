export interface EarthquakeItem {
  id: string;
  lat: number;
  lng: number;
  depthKm: number | null;
  mag: number | null;
  magType: string | null;
  place: string | null;
  timeMs: number | null;
  usgsUrl: string | null;
}

export type FeedStatus = 'loading' | 'success' | 'empty' | 'error';

export type FeedPeriod = 'day' | 'week' | 'month';

export type DepthFilter =
  | 'all'
  | 'shallow'
  | 'intermediate'
  | 'deep'
  | 'unknown';

export interface ParsedUsgsFeed {
  earthquakes: EarthquakeItem[];
  excludedInvalidCount: number;
  excludedNonEarthquakeCount: number;
  generatedAtMs: number | null;
}

export type PlateBoundaryCategory =
  | 'convergent'
  | 'divergent'
  | 'transform'
  | 'other';

export type PlateBoundaryStatus = 'idle' | 'loading' | 'loaded' | 'error';

export type PlateBoundaryVisibility = Record<PlateBoundaryCategory, boolean>;

export interface PlateBoundaryProperties {
  id: string;
  name: string | null;
  rawLabel: string | null;
  category: PlateBoundaryCategory;
  translatedLabel: string;
}

export interface PlateBoundaryFeature {
  type: 'Feature';
  geometry: {
    type: 'LineString' | 'MultiLineString';
    coordinates: number[][] | number[][][];
  };
  properties: PlateBoundaryProperties;
}

export interface PlateBoundaryCollection {
  type: 'FeatureCollection';
  features: PlateBoundaryFeature[];
}
