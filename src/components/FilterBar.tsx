import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import type {
  DepthFilter,
  FeedPeriod,
  FeedStatus,
  PlateBoundaryCategory,
  PlateBoundaryStatus,
  PlateBoundaryVisibility,
} from '../types/earthquake';
import { PLATE_BOUNDARY_STYLE_LIST } from '../utils/plateBoundaries';
import {
  DEPTH_FILTER_OPTIONS,
  getDepthFilterLabel,
  getPeriodOption,
  MIN_MAGNITUDE_OPTIONS,
  PERIOD_OPTIONS,
} from '../utils/usgsFeed';

interface FilterBarProps {
  period: FeedPeriod;
  minMagnitude: number;
  depthFilter: DepthFilter;
  status: FeedStatus;
  filteredCount: number;
  showPlateBoundaries: boolean;
  plateBoundaryStatus: PlateBoundaryStatus;
  plateBoundaryError: string | null;
  plateBoundaryFeatureCount: number;
  visibleBoundaryTypes: PlateBoundaryVisibility;
  onChangePeriod: (period: FeedPeriod) => void;
  onChangeMinMagnitude: (minMag: number) => void;
  onChangeDepthFilter: (depthFilter: DepthFilter) => void;
  onResetFilters: () => void;
  onTogglePlateBoundaries: () => void;
  onToggleBoundaryType: (category: PlateBoundaryCategory) => void;
  onRetryPlateBoundaries: () => void;
}

export default function FilterBar({
  period,
  minMagnitude,
  depthFilter,
  status,
  filteredCount,
  showPlateBoundaries,
  plateBoundaryStatus,
  plateBoundaryError,
  plateBoundaryFeatureCount,
  visibleBoundaryTypes,
  onChangePeriod,
  onChangeMinMagnitude,
  onChangeDepthFilter,
  onResetFilters,
  onTogglePlateBoundaries,
  onToggleBoundaryType,
  onRetryPlateBoundaries,
}: FilterBarProps) {
  const currentPeriodLabel = getPeriodOption(period).label;
  const currentDepthLabel = getDepthFilterLabel(depthFilter);

  return (
    <section
      aria-label="지진 검색 조건 및 판 경계 표시 설정"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-end gap-4 flex-1">
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <span className="block text-xs font-semibold text-slate-700">
              기간
            </span>
            <div
              role="group"
              aria-label="조회 기간 선택"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
            >
              {PERIOD_OPTIONS.map((option) => {
                const isActive = period === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onChangePeriod(option.value)}
                    className={`px-3 py-2 min-h-[36px] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
                      isActive
                        ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="min-magnitude-select"
              className="block text-xs font-semibold text-slate-700"
            >
              최소 규모
            </label>
            <select
              id="min-magnitude-select"
              value={minMagnitude.toFixed(1)}
              onChange={(e) => onChangeMinMagnitude(Number(e.target.value))}
              className="w-full sm:w-40 min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 cursor-pointer tabular-nums"
            >
              {MIN_MAGNITUDE_OPTIONS.map((mag) => (
                <option key={mag} value={mag.toFixed(1)}>
                  규모 {mag.toFixed(1)} 이상
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="depth-filter-select"
              className="block text-xs font-semibold text-slate-700"
            >
              깊이
            </label>
            <select
              id="depth-filter-select"
              value={depthFilter}
              onChange={(e) =>
                onChangeDepthFilter(e.target.value as DepthFilter)
              }
              className="w-full sm:w-44 min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 cursor-pointer"
            >
              {DEPTH_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex items-center justify-center gap-1.5 self-start lg:self-end px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>조건 초기화</span>
        </button>
      </div>

      <div className="pt-3 border-t border-slate-200 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={showPlateBoundaries}
              onClick={onTogglePlateBoundaries}
              className={`inline-flex items-center gap-2.5 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
                showPlateBoundaries
                  ? 'bg-sky-700 text-white border-sky-700 hover:bg-sky-800'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span>판 경계 표시: {showPlateBoundaries ? '켜짐' : '꺼짐'}</span>
            </button>

            <div
              role="group"
              aria-label="판 경계 종류별 표시 선택"
              className="flex flex-wrap items-center gap-2"
            >
              {PLATE_BOUNDARY_STYLE_LIST.map((item) => {
                const isChecked = visibleBoundaryTypes[item.category];
                return (
                  <label
                    key={item.category}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      !showPlateBoundaries
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : isChecked
                          ? 'bg-white text-slate-900 border-slate-300 cursor-pointer hover:bg-slate-50'
                          : 'bg-slate-50 text-slate-500 border-slate-200 cursor-pointer hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={!showPlateBoundaries}
                      onChange={() => onToggleBoundaryType(item.category)}
                      className="w-3.5 h-3.5 accent-sky-700 disabled:cursor-not-allowed"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {plateBoundaryStatus === 'idle' && (
              <span className="text-slate-500">
                판 경계 레이어 꺼짐 (켜면 USGS 판 경계 자료를 불러옵니다)
              </span>
            )}
            {plateBoundaryStatus === 'loading' && (
              <span className="inline-flex items-center gap-1.5 text-sky-800 font-medium">
                <Loader2
                  className="w-3.5 h-3.5 animate-spin shrink-0"
                  aria-hidden="true"
                />
                <span>판 경계 자료를 불러오는 중입니다...</span>
              </span>
            )}
            {plateBoundaryStatus === 'loaded' && (
              <span className="text-slate-600 tabular-nums">
                판 경계 자료 준비됨 ({plateBoundaryFeatureCount}개 선분)
              </span>
            )}
            {plateBoundaryStatus === 'error' && (
              <div className="flex flex-wrap items-center gap-2 text-red-700">
                <span className="inline-flex items-center gap-1 font-medium">
                  <AlertTriangle
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    판 경계 불러오기 실패
                    {plateBoundaryError ? `: ${plateBoundaryError}` : ''}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onRetryPlateBoundaries}
                  className="px-2.5 py-1 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded hover:bg-red-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  판 경계 다시 시도
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t border-slate-200 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700">
          <span className="font-semibold text-slate-900">현재 조건</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>{currentPeriodLabel}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="tabular-nums">
            규모 {minMagnitude.toFixed(1)} 이상
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>깊이 {currentDepthLabel}</span>
        </div>

        <div className="text-slate-700">
          <span className="font-semibold text-slate-900">
            조건에 맞는 지진 수:{' '}
          </span>
          {status === 'loading' && (
            <span className="text-sky-800 font-medium">불러오는 중...</span>
          )}
          {status === 'error' && (
            <span className="text-red-700 font-medium">
              데이터 불러오기 실패 (수집되지 않음)
            </span>
          )}
          {(status === 'success' || status === 'empty') && (
            <span className="font-mono tabular-nums font-semibold text-sky-800">
              {filteredCount}건
            </span>
          )}
          <span className="block sm:inline sm:ml-2 text-xs text-slate-500">
            (현재 지도 화면 안쪽만 센 값이 아니라 선택한 조건 전체의 지진 수)
          </span>
        </div>
      </div>
    </section>
  );
}
