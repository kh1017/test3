import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type {
  DepthFilter,
  EarthquakeItem,
  FeedPeriod,
  FeedStatus,
  PlateBoundaryProperties,
} from '../types/earthquake';
import { PLATE_BOUNDARY_STYLES } from '../utils/plateBoundaries';
import {
  formatDepth,
  formatKstDateTime,
  formatMagnitudeValue,
  getDepthFilterLabel,
  getDepthStyle,
  getMaxValidMagnitude,
  getPeriodOption,
  isFiniteNumber,
} from '../utils/usgsFeed';

export type SelectedMapFeature =
  | { kind: 'earthquake'; data: EarthquakeItem }
  | { kind: 'boundary'; data: PlateBoundaryProperties }
  | null;

interface FeedStatusPanelProps {
  status: FeedStatus;
  isFetching: boolean;
  errorMessage: string | null;
  period: FeedPeriod;
  minMagnitude: number;
  depthFilter: DepthFilter;
  totalPeriodEarthquakesCount: number;
  filteredEarthquakes: EarthquakeItem[];
  excludedInvalidCount: number;
  excludedNonEarthquakeCount: number;
  generatedAtMs: number | null;
  lastFetchedAtMs: number | null;
  selectedFeature: SelectedMapFeature;
  onRefresh: () => void;
}

export default function FeedStatusPanel({
  status,
  isFetching,
  errorMessage,
  period,
  minMagnitude,
  depthFilter,
  totalPeriodEarthquakesCount,
  filteredEarthquakes,
  excludedInvalidCount,
  excludedNonEarthquakeCount,
  generatedAtMs,
  lastFetchedAtMs,
  selectedFeature,
  onRefresh,
}: FeedStatusPanelProps) {
  const filteredCount = filteredEarthquakes.length;
  const isEffectiveEmpty =
    (status === 'success' || status === 'empty') && filteredCount === 0;
  const maxMagnitude = getMaxValidMagnitude(filteredEarthquakes);
  const missingMagnitudeCount = filteredEarthquakes.filter(
    (q) => !isFiniteNumber(q.mag),
  ).length;

  const periodLabel = getPeriodOption(period).label;
  const depthLabel = getDepthFilterLabel(depthFilter);

  const selectedQuake =
    selectedFeature?.kind === 'earthquake' ? selectedFeature.data : null;
  const selectedBoundary =
    selectedFeature?.kind === 'boundary' ? selectedFeature.data : null;

  const selectedDepthStyle = selectedQuake
    ? getDepthStyle(selectedQuake.depthKm)
    : null;
  const selectedBoundaryStyle = selectedBoundary
    ? PLATE_BOUNDARY_STYLES[selectedBoundary.category]
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <section
        aria-label="지진 데이터 수신 상태"
        className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {status === 'loading' && (
              <Loader2
                className="w-5 h-5 text-sky-700 animate-spin shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            {status === 'success' && !isEffectiveEmpty && (
              <CheckCircle2
                className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            {isEffectiveEmpty && (
              <Info
                className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            {status === 'error' && (
              <AlertTriangle
                className="w-5 h-5 text-red-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}

            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900">
                {status === 'loading' && `${periodLabel} 지진 데이터 불러오는 중`}
                {status === 'success' &&
                  !isEffectiveEmpty &&
                  '지진 데이터 연결됨'}
                {isEffectiveEmpty && '조건에 맞는 지진 0건'}
                {status === 'error' && '지진 데이터 불러오기 실패'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {status === 'loading' &&
                  `USGS ${periodLabel} · 규모 2.5 이상 지진 자료를 가져오고 있습니다.`}
                {status === 'success' &&
                  !isEffectiveEmpty &&
                  `선택한 조건(${periodLabel} · 규모 ${minMagnitude.toFixed(1)} 이상 · 깊이 ${depthLabel}) 전체에서 지진 ${filteredCount}건이 지도에 표시되었습니다.`}
                {isEffectiveEmpty &&
                  '현재 조건에 맞는 지진이 없습니다. 기간을 늘리거나 최소 규모를 낮춰 보세요.'}
                {status === 'error' &&
                  (errorMessage ??
                    '네트워크 오류로 USGS 지진 데이터를 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-center px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 shrink-0 ${isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isFetching ? '불러오는 중...' : '데이터 새로고침'}</span>
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-3 border-t border-slate-200 text-xs sm:text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-slate-500 shrink-0">조건 일치 지진 수 (전체)</dt>
            <dd className="font-mono tabular-nums font-medium text-slate-900">
              {status === 'loading'
                ? '불러오는 중'
                : status === 'error'
                  ? '불러오기 실패'
                  : `${filteredCount}건`}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-slate-500 shrink-0">기간 피드 전체 지진 수</dt>
            <dd className="font-mono tabular-nums font-medium text-slate-900">
              {status === 'loading'
                ? '불러오는 중'
                : status === 'error'
                  ? '불러오기 실패'
                  : `${totalPeriodEarthquakesCount}건`}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-slate-500 shrink-0">좌표 오류 제외 건수</dt>
            <dd className="font-mono tabular-nums font-medium text-slate-900">
              {status === 'loading'
                ? '확인 중'
                : status === 'error'
                  ? '불러오기 실패'
                  : `${excludedInvalidCount}건`}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-slate-500 shrink-0">유효 규모 최댓값</dt>
            <dd className="font-mono tabular-nums font-medium text-slate-900 text-right">
              {status === 'loading'
                ? '확인 중'
                : status === 'error'
                  ? '불러오기 실패'
                  : maxMagnitude !== null
                    ? missingMagnitudeCount > 0
                      ? `${maxMagnitude.toFixed(1)} (값 없음 ${missingMagnitudeCount}건 제외)`
                      : maxMagnitude.toFixed(1)
                    : '값 없음'}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-2 sm:col-span-2">
            <dt className="text-slate-500 shrink-0">USGS 데이터 생성 시각</dt>
            <dd className="font-mono tabular-nums text-slate-800 text-right">
              {status === 'error'
                ? '수신 실패'
                : generatedAtMs !== null
                  ? formatKstDateTime(generatedAtMs)
                  : '수신된 정보 없음'}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-2 sm:col-span-2">
            <dt className="text-slate-500 shrink-0">앱에서 마지막으로 받은 시각</dt>
            <dd className="font-mono tabular-nums text-slate-800 text-right">
              {status === 'error'
                ? '수신 실패'
                : lastFetchedAtMs !== null
                  ? formatKstDateTime(lastFetchedAtMs)
                  : '아직 수신 전'}
            </dd>
          </div>

          {status !== 'error' && excludedNonEarthquakeCount > 0 && (
            <div className="flex items-baseline justify-between gap-2 sm:col-span-2">
              <dt className="text-slate-500 shrink-0">
                earthquake 외 유형 제외
              </dt>
              <dd className="font-mono tabular-nums text-slate-700">
                {excludedNonEarthquakeCount}건
              </dd>
            </div>
          )}
        </dl>
      </section>

      <section
        aria-label="선택한 지진 또는 판 경계 상세 정보"
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
      >
        <h2 className="text-sm font-semibold text-slate-900">
          {selectedBoundary
            ? '선택한 판 경계 정보'
            : '선택한 지진 상세 정보'}
        </h2>

        {selectedQuake && selectedDepthStyle ? (
          <div className="space-y-3">
            <p className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
              {selectedQuake.place ?? '위치 설명 정보 없음'}
            </p>

            <dl className="space-y-2 pt-2 border-t border-slate-200 text-xs sm:text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-500 shrink-0">규모</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatMagnitudeValue(selectedQuake.mag)}
                </dd>
              </div>

              {selectedQuake.magType && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">규모 종류</dt>
                  <dd className="font-mono text-slate-800">
                    {selectedQuake.magType}
                  </dd>
                </div>
              )}

              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-500 shrink-0">깊이</dt>
                <dd className="flex items-center justify-end gap-1.5 font-mono tabular-nums text-slate-900 text-right">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full shrink-0 border"
                    style={{
                      backgroundColor: selectedDepthStyle.fillColor,
                      borderColor: selectedDepthStyle.strokeColor,
                    }}
                  />
                  <span>
                    {isFiniteNumber(selectedQuake.depthKm)
                      ? `${formatDepth(selectedQuake.depthKm)} · ${selectedDepthStyle.label} (${selectedDepthStyle.colorName})`
                      : `${selectedDepthStyle.label} (${selectedDepthStyle.colorName})`}
                  </span>
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-500 shrink-0">발생 시각</dt>
                <dd className="font-mono tabular-nums text-slate-900 text-right">
                  {formatKstDateTime(selectedQuake.timeMs)}
                </dd>
              </div>
            </dl>

            {isFiniteNumber(selectedQuake.depthKm) &&
              selectedQuake.depthKm < 0 && (
                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  음수 깊이는 원자료 값을 유지한 것으로, 기준면(해수면) 또는 깊이 추정값과 관련될 수 있습니다.
                </p>
              )}

            <div className="pt-2 border-t border-slate-200">
              {selectedQuake.usgsUrl ? (
                <a
                  href={selectedQuake.usgsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-sky-700 underline hover:text-sky-900"
                >
                  <span>USGS 상세 페이지 열기</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              ) : (
                <p className="text-xs sm:text-sm text-slate-500">
                  유효한 USGS 상세 링크가 없습니다.
                </p>
              )}
            </div>
          </div>
        ) : selectedBoundary && selectedBoundaryStyle ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <svg
                width="32"
                height="10"
                viewBox="0 0 32 10"
                aria-hidden="true"
                className="shrink-0"
              >
                <line
                  x1="1"
                  y1="5"
                  x2="31"
                  y2="5"
                  stroke={selectedBoundaryStyle.color}
                  strokeWidth={2.5}
                  strokeDasharray={selectedBoundaryStyle.dashArray}
                />
              </svg>
              <p className="text-sm sm:text-base font-semibold text-slate-900">
                {selectedBoundary.translatedLabel}
              </p>
            </div>

            <dl className="space-y-2 pt-2 border-t border-slate-200 text-xs sm:text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-500 shrink-0">경계 종류</dt>
                <dd className="font-medium text-slate-900">
                  {selectedBoundary.translatedLabel}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-500 shrink-0">원문 이름(NAME)</dt>
                <dd className="font-mono text-slate-900 text-right">
                  {selectedBoundary.name ?? '기록 없음'}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="text-sm text-slate-500 leading-relaxed">
            지도 위의 지진 원이나 판 경계선을 누르면 상세 정보를 확인할 수 있습니다.
          </p>
        )}
      </section>
    </div>
  );
}
