'use client';

import { formatDateOnly } from '@/lib/business-date';

/** Native chart with HTML axis labels that stay readable at every viewport size. */
export function RevenueChart({ data }: { data: Array<{ date: string; revenue: number }> }) {
  const maximum = Math.max(
    100,
    Math.ceil(Math.max(...data.map((day) => Number(day.revenue) || 0)) / 100) * 100,
  );
  const points = data.map((day, index) => ({
    ...day,
    x: data.length === 1 ? 300 : 8 + (index * 584) / (data.length - 1),
    y: 200 - (Math.max(0, Number(day.revenue) || 0) / maximum) * 200,
  }));
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  return (
    <figure
      role="img"
      aria-label="Ingresos de los últimos siete días en soles. Consulta las cifras por día debajo del gráfico."
    >
      <div className="flex gap-2 text-muted" aria-hidden="true">
        <div className="flex h-48 w-14 shrink-0 flex-col justify-between text-right text-xs sm:h-56">
          {[4, 3, 2, 1, 0].map((tick) => (
            <span key={tick}>S/ {Math.round((maximum * tick) / 4)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <svg
            viewBox="0 -8 600 216"
            preserveAspectRatio="none"
            className="block h-48 w-full sm:h-56"
            focusable="false"
          >
            {[0, 1, 2, 3, 4].map((tick) => (
              <line
                key={tick}
                x1={0}
                x2={600}
                y1={tick * 50}
                y2={tick * 50}
                stroke="var(--workspace-border)"
                strokeDasharray="3 5"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <polygon
              points={`${points[0]?.x ?? 8},200 ${line} ${points.at(-1)?.x ?? 592},200`}
              fill="#e11d48"
              opacity={0.06}
            />
            <polyline
              points={line}
              fill="none"
              stroke="#e11d48"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {points.map((point) => (
              <circle key={point.date} cx={point.x} cy={point.y} r={3} fill="#e11d48">
                <title>
                  {`${formatDateOnly(point.date)}: S/ ${Number(point.revenue || 0).toFixed(2)}`}
                </title>
              </circle>
            ))}
          </svg>
          <div className="mt-2 flex justify-between gap-1 text-xs">
            {points.map((point, index) => (
              <span
                key={point.date}
                className={
                  index === 0 ||
                  index === Math.floor(points.length / 2) ||
                  index === points.length - 1
                    ? ''
                    : 'hidden sm:inline'
                }
              >
                {formatDateOnly(point.date).slice(0, 5)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
