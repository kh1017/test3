import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FeedStatusPanel, {
  type SelectedMapFeature,
} from './components/FeedStatusPanel';
import FilterBar from './components/FilterBar';
import MapLegend from './components/MapLegend';
import WorldMap from './components/WorldMap';
import type {
  DepthFilter,
  EarthquakeItem,
  FeedPeriod,
  FeedStatus,
  ParsedUsgsFeed,
  PlateBoundaryCategory,
  PlateBoundaryCollection,
  PlateBoundaryProperties,
  PlateBoundaryStatus,
  PlateBoundaryVisibility,
} from './types/earthquake';
import {
  DEFAULT_BOUNDARY_VISIBILITY,
  fetchAllPlateBoundaries,
  USGS_PLATE_BOUNDARIES_SERVICE_URL,
} from './utils/plateBoundaries';
import {
  DEFAULT_DEPTH_FILTER,
  DEFAULT_MIN_MAGNITUDE,
  DEFAULT_PERIOD,
  filterEarthquakes,
  getPeriodOption,
  isFiniteNumber,
  parseUsgsGeoJson,
} from './utils/usgsFeed';

const CACHE_TTL_MS = 5 * 60 * 1000;

interface CachedPeriodData {
  parsed: ParsedUsgsFeed;
  fetchedAtMs: number;
}

export default function App() {
  const [period, setPeriod] = useState<FeedPeriod>(DEFAULT_PERIOD);
  const [minMagnitude, setMinMagnitude] = useState<number>(
    DEFAULT_MIN_MAGNITUDE,
  );
  const [depthFilter, setDepthFilter] =
    useState<DepthFilter>(DEFAULT_DEPTH_FILTER);

  const [rawEarthquakes, setRawEarthquakes] = useState<EarthquakeItem[]>([]);
  const [status, setStatus] = useState<FeedStatus>('loading');
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [excludedInvalidCount, setExcludedInvalidCount] = useState<number>(0);
  const [excludedNonEarthquakeCount, setExcludedNonEarthquakeCount] =
    useState<number>(0);
  const [generatedAtMs, setGeneratedAtMs] = useState<number | null>(null);
  const [lastFetchedAtMs, setLastFetchedAtMs] = useState<number | null>(null);

  const [selectedFeature, setSelectedFeature] =
    useState<SelectedMapFeature>(null);

  const [showPlateBoundaries, setShowPlateBoundaries] =
    useState<boolean>(false);
  const [visibleBoundaryTypes, setVisibleBoundaryTypes] =
    useState<PlateBoundaryVisibility>(DEFAULT_BOUNDARY_VISIBILITY);
  const [plateBoundaryData, setPlateBoundaryData] =
    useState<PlateBoundaryCollection | null>(null);
  const [plateBoundaryStatus, setPlateBoundaryStatus] =
    useState<PlateBoundaryStatus>('idle');
  const [plateBoundaryError, setPlateBoundaryError] = useState<string | null>(
    null,
  );

  const cacheRef = useRef<Partial<Record<FeedPeriod, CachedPeriodData>>>({});
  const activePeriodRef = useRef<FeedPeriod>(DEFAULT_PERIOD);
  const fetchingPeriodRef = useRef<FeedPeriod | null>(null);
  const requestIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const isFetchingPlateRef = useRef<boolean>(false);
  const plateAbortRef = useRef<AbortController | null>(null);

  const loadPeriodFeed = useCallback(
    async (
      targetPeriod: FeedPeriod,
      options?: { forceRefresh?: boolean },
    ) => {
      const forceRefresh = options?.forceRefresh ?? false;
      activePeriodRef.current = targetPeriod;

      if (fetchingPeriodRef.current === targetPeriod) {
        return;
      }

      if (!forceRefresh) {
        const cached = cacheRef.current[targetPeriod];
        if (cached && Date.now() - cached.fetchedAtMs < CACHE_TTL_MS) {
          abortControllerRef.current?.abort();
          abortControllerRef.current = null;
          requestIdRef.current += 1;
          fetchingPeriodRef.current = null;

          setIsFetching(false);
          setErrorMessage(null);
          setRawEarthquakes(cached.parsed.earthquakes);
          setExcludedInvalidCount(cached.parsed.excludedInvalidCount);
          setExcludedNonEarthquakeCount(
            cached.parsed.excludedNonEarthquakeCount,
          );
          setGeneratedAtMs(cached.parsed.generatedAtMs);
          setLastFetchedAtMs(cached.fetchedAtMs);
          setStatus(cached.parsed.earthquakes.length > 0 ? 'success' : 'empty');
          return;
        }
      }

      abortControllerRef.current?.abort();
      const requestId = ++requestIdRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;
      fetchingPeriodRef.current = targetPeriod;

      setIsFetching(true);
      setStatus('loading');
      setErrorMessage(null);

      try {
        const periodOption = getPeriodOption(targetPeriod);
        const response = await fetch(periodOption.url, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            Accept: 'application/geo+json, application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`USGS 서버 응답 오류 (HTTP ${response.status})`);
        }

        const rawJson: unknown = await response.json();
        const parsed = parseUsgsGeoJson(rawJson);
        const fetchedAt = Date.now();

        if (
          requestId !== requestIdRef.current ||
          activePeriodRef.current !== targetPeriod
        ) {
          return;
        }

        cacheRef.current[targetPeriod] = {
          parsed,
          fetchedAtMs: fetchedAt,
        };

        setRawEarthquakes(parsed.earthquakes);
        setExcludedInvalidCount(parsed.excludedInvalidCount);
        setExcludedNonEarthquakeCount(parsed.excludedNonEarthquakeCount);
        setGeneratedAtMs(parsed.generatedAtMs);
        setLastFetchedAtMs(fetchedAt);
        setStatus(parsed.earthquakes.length > 0 ? 'success' : 'empty');
      } catch (error) {
        if (
          controller.signal.aborted ||
          requestId !== requestIdRef.current ||
          activePeriodRef.current !== targetPeriod
        ) {
          return;
        }

        delete cacheRef.current[targetPeriod];

        const message =
          error instanceof Error && error.message
            ? `USGS 지진 데이터를 불러오지 못했습니다. (${error.message})`
            : '네트워크 오류로 USGS 지진 데이터를 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.';

        setRawEarthquakes([]);
        setSelectedFeature((prev) =>
          prev?.kind === 'earthquake' ? null : prev,
        );
        setExcludedInvalidCount(0);
        setExcludedNonEarthquakeCount(0);
        setGeneratedAtMs(null);
        setLastFetchedAtMs(null);
        setStatus('error');
        setErrorMessage(message);
      } finally {
        if (requestId === requestIdRef.current) {
          fetchingPeriodRef.current = null;
          setIsFetching(false);
          abortControllerRef.current = null;
        }
      }
    },
    [],
  );

  const loadPlateBoundaries = useCallback(async () => {
    if (isFetchingPlateRef.current) {
      return;
    }

    isFetchingPlateRef.current = true;
    const controller = new AbortController();
    plateAbortRef.current = controller;

    setPlateBoundaryStatus('loading');
    setPlateBoundaryError(null);

    try {
      const collection = await fetchAllPlateBoundaries(controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      setPlateBoundaryData(collection);
      setPlateBoundaryStatus('loaded');
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      const message =
        error instanceof Error && error.message
          ? error.message
          : '네트워크 오류로 판 경계 자료를 가져오지 못했습니다.';
      setPlateBoundaryData(null);
      setPlateBoundaryStatus('error');
      setPlateBoundaryError(message);
    } finally {
      isFetchingPlateRef.current = false;
      plateAbortRef.current = null;
    }
  }, []);

  useEffect(() => {
    void loadPeriodFeed(DEFAULT_PERIOD);

    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      fetchingPeriodRef.current = null;

      plateAbortRef.current?.abort();
      plateAbortRef.current = null;
      isFetchingPlateRef.current = false;
    };
  }, [loadPeriodFeed]);

  const handleChangePeriod = useCallback(
    (nextPeriod: FeedPeriod) => {
      setPeriod(nextPeriod);
      void loadPeriodFeed(nextPeriod);
    },
    [loadPeriodFeed],
  );

  const handleRefresh = useCallback(() => {
    void loadPeriodFeed(activePeriodRef.current, { forceRefresh: true });
  }, [loadPeriodFeed]);

  const handleResetFilters = useCallback(() => {
    setMinMagnitude(DEFAULT_MIN_MAGNITUDE);
    setDepthFilter(DEFAULT_DEPTH_FILTER);
    if (activePeriodRef.current !== DEFAULT_PERIOD) {
      setPeriod(DEFAULT_PERIOD);
      void loadPeriodFeed(DEFAULT_PERIOD);
    }
  }, [loadPeriodFeed]);

  const handleTogglePlateBoundaries = useCallback(() => {
    setShowPlateBoundaries((prev) => {
      const next = !prev;
      if (
        next &&
        plateBoundaryData === null &&
        plateBoundaryStatus !== 'loading'
      ) {
        void loadPlateBoundaries();
      }
      return next;
    });
  }, [plateBoundaryData, plateBoundaryStatus, loadPlateBoundaries]);

  const handleToggleBoundaryType = useCallback(
    (category: PlateBoundaryCategory) => {
      setVisibleBoundaryTypes((prev) => ({
        ...prev,
        [category]: !prev[category],
      }));
    },
    [],
  );

  const handleSelectEarthquake = useCallback((quake: EarthquakeItem) => {
    setSelectedFeature({ kind: 'earthquake', data: quake });
  }, []);

  const handleSelectBoundary = useCallback(
    (boundary: PlateBoundaryProperties) => {
      setSelectedFeature({ kind: 'boundary', data: boundary });
    },
    [],
  );

  const filteredEarthquakes = useMemo(() => {
    if (status === 'error') {
      return [];
    }
    return filterEarthquakes(rawEarthquakes, minMagnitude, depthFilter);
  }, [rawEarthquakes, minMagnitude, depthFilter, status]);

  const visibleSelectedFeature = useMemo<SelectedMapFeature>(() => {
    if (!selectedFeature) return null;
    if (selectedFeature.kind === 'earthquake') {
      const match = filteredEarthquakes.find(
        (q) => q.id === selectedFeature.data.id,
      );
      return match ? { kind: 'earthquake', data: match } : null;
    }
    if (!showPlateBoundaries) {
      return null;
    }
    if (!visibleBoundaryTypes[selectedFeature.data.category]) {
      return null;
    }
    return selectedFeature;
  }, [
    selectedFeature,
    filteredEarthquakes,
    showPlateBoundaries,
    visibleBoundaryTypes,
  ]);

  const hasNegativeDepth = useMemo(
    () =>
      filteredEarthquakes.some(
        (q) => isFiniteNumber(q.depthKm) && q.depthKm < 0,
      ),
    [filteredEarthquakes],
  );

  const periodLabel = getPeriodOption(period).label;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600 mb-2">
            <span>중학교 과학</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-semibold text-sky-800">
              USGS {periodLabel} · 규모 2.5 이상 자료
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            지구는 지금 어디서 흔들릴까?
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
            기간, 최소 규모, 깊이 조건을 바꾸어 지진 분포를 살펴보고, 판 경계 레이어를 켜서 지진 발생 위치와 판의 경계를 함께 비교해 보세요.
          </p>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        <FilterBar
          period={period}
          minMagnitude={minMagnitude}
          depthFilter={depthFilter}
          status={status}
          filteredCount={filteredEarthquakes.length}
          showPlateBoundaries={showPlateBoundaries}
          plateBoundaryStatus={plateBoundaryStatus}
          plateBoundaryError={plateBoundaryError}
          plateBoundaryFeatureCount={plateBoundaryData?.features.length ?? 0}
          visibleBoundaryTypes={visibleBoundaryTypes}
          onChangePeriod={handleChangePeriod}
          onChangeMinMagnitude={setMinMagnitude}
          onChangeDepthFilter={setDepthFilter}
          onResetFilters={handleResetFilters}
          onTogglePlateBoundaries={handleTogglePlateBoundaries}
          onToggleBoundaryType={handleToggleBoundaryType}
          onRetryPlateBoundaries={loadPlateBoundaries}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <WorldMap
              earthquakes={filteredEarthquakes}
              plateBoundaries={plateBoundaryData}
              showPlateBoundaries={showPlateBoundaries}
              visibleBoundaryTypes={visibleBoundaryTypes}
              onSelectEarthquake={handleSelectEarthquake}
              onSelectBoundary={handleSelectBoundary}
            />
          </div>

          <div className="lg:col-span-4">
            <MapLegend hasNegativeDepth={hasNegativeDepth} />
          </div>
        </div>

        <FeedStatusPanel
          status={status}
          isFetching={isFetching}
          errorMessage={errorMessage}
          period={period}
          minMagnitude={minMagnitude}
          depthFilter={depthFilter}
          totalPeriodEarthquakesCount={rawEarthquakes.length}
          filteredEarthquakes={filteredEarthquakes}
          excludedInvalidCount={excludedInvalidCount}
          excludedNonEarthquakeCount={excludedNonEarthquakeCount}
          generatedAtMs={generatedAtMs}
          lastFetchedAtMs={lastFetchedAtMs}
          selectedFeature={visibleSelectedFeature}
          onRefresh={handleRefresh}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              지진 자료:{' '}
              <a
                href="https://earthquake.usgs.gov/earthquakes/feed/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-700 underline hover:text-sky-900"
              >
                USGS Earthquake Hazards Program
              </a>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              판 경계 자료:{' '}
              <a
                href={USGS_PLATE_BOUNDARIES_SERVICE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-700 underline hover:text-sky-900"
              >
                USGS Tectonic Plate Boundaries
              </a>{' '}
              (원자료: Peter Bird, 2003)
            </span>
          </div>
          <span>
            지도 배경:{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-700 underline hover:text-sky-900"
            >
              © OpenStreetMap contributors
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
