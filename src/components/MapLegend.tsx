import { PLATE_BOUNDARY_STYLE_LIST } from '../utils/plateBoundaries';
import { DEPTH_STYLE_LEGEND, getMagnitudeRadius } from '../utils/usgsFeed';

const MAGNITUDE_SAMPLES = [2.5, 4.5, 6.5, 8.5];

interface MapLegendProps {
  hasNegativeDepth: boolean;
}

export default function MapLegend({ hasNegativeDepth }: MapLegendProps) {
  return (
    <aside
      aria-label="지도 범례"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5"
    >
      <section aria-label="지진 깊이별 원 색 범례" className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-900">
            지진 깊이별 원 색 범례
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            원의 색은 진원의 깊이 구간을 구분하며, 위험 등급을 뜻하지 않습니다.
          </p>
        </div>

        <ul className="space-y-2.5">
          {DEPTH_STYLE_LEGEND.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-3 text-xs sm:text-sm"
            >
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full shrink-0 border"
                  style={{
                    backgroundColor: item.fillColor,
                    borderColor: item.strokeColor,
                  }}
                />
                <span className="text-slate-800 font-medium">{item.label}</span>
              </div>
              <span className="text-xs text-slate-500 shrink-0">
                {item.colorName}
              </span>
            </li>
          ))}
        </ul>

        <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          {hasNegativeDepth
            ? '현재 자료에는 음수 깊이 항목이 포함되어 있습니다. 음수 깊이는 0으로 바꾸지 않고 원자료 값을 유지하며, 기준면(해수면) 또는 깊이 추정값과 관련될 수 있습니다.'
            : '원자료에 음수 깊이가 있는 경우 0으로 바꾸지 않고 그대로 표시하며, 이는 기준면(해수면) 또는 깊이 추정값과 관련될 수 있습니다.'}
        </p>
      </section>

      <div className="border-t border-slate-200" />

      <section aria-label="지진 규모별 원 크기 범례" className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-900">
            지진 규모별 원 크기 범례
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            원의 화면상 반지름으로 지진 규모를 비교합니다. 규모 값이 없으면 최소 크기(반지름 4px)로 표시합니다.
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2 py-2 border border-slate-200 rounded-lg bg-slate-50/70 px-2">
          {MAGNITUDE_SAMPLES.map((mag) => {
            const radius = getMagnitudeRadius(mag);
            const diameter = radius * 2;
            return (
              <div
                key={mag}
                className="flex flex-col items-center justify-end gap-1.5 min-h-[66px]"
              >
                <div className="flex items-center justify-center h-[46px]">
                  <span
                    aria-hidden="true"
                    className="inline-block rounded-full border border-slate-700 bg-slate-400/45"
                    style={{
                      width: `${diameter}px`,
                      height: `${diameter}px`,
                    }}
                  />
                </div>
                <span className="font-mono tabular-nums text-xs text-slate-800 font-medium">
                  {mag.toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          이 반지름 식은 화면에서의 시각적 비교를 위한 것이며, 실제 지진 에너지 비율이나 피해 반경을 뜻하지 않습니다.
        </p>

        <div className="bg-sky-50/70 border border-sky-200 rounded-lg px-3 py-2.5">
          <p className="text-xs text-slate-800 leading-relaxed font-medium">
            규모는 지진의 크기를 나타내는 값이고, 진도는 장소에 따라 달라지는 흔들림의 정도입니다.
          </p>
        </div>
      </section>

      <div className="border-t border-slate-200" />

      <section aria-label="판 경계 선 범례" className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-900">
            판 경계 선 범례
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            판 경계 표시를 켜면 색과 선 모양으로 경계 종류를 구분합니다.
          </p>
        </div>

        <ul className="space-y-2.5">
          {PLATE_BOUNDARY_STYLE_LIST.map((item) => (
            <li
              key={item.category}
              className="flex items-center justify-between gap-3 text-xs sm:text-sm"
            >
              <div className="flex items-center gap-2.5">
                <svg
                  width="36"
                  height="10"
                  viewBox="0 0 36 10"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <line
                    x1="1"
                    y1="5"
                    x2="35"
                    y2="5"
                    stroke={item.color}
                    strokeWidth={2.5}
                    strokeDasharray={item.dashArray}
                  />
                </svg>
                <span className="text-slate-800 font-medium">{item.label}</span>
              </div>
              <span className="text-xs text-slate-500 shrink-0">
                {item.lineDescription}
              </span>
            </li>
          ))}
        </ul>

        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
          <p className="text-xs text-slate-700 leading-relaxed">
            판 경계는 참고 모델입니다. 지진은 판 내부에서도 발생할 수 있으며, 이 지도는 미래 지진을 예측하지 않습니다.
          </p>
        </div>
      </section>
    </aside>
  );
}
