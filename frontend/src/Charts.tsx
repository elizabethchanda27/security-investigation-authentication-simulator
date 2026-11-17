interface BarRow {
  label: string;
  value: number;
  color: string;
  display: string;
}

export function BarChart({
  rows,
  unit,
}: {
  rows: BarRow[];
  unit: string;
}) {
  const max = Math.max(...rows.map((row) => row.value), 0.0001);
  return (
    <div className="chart" role="img" aria-label={`Bar chart, ${unit}`}>
      <ul className="bars">
        {rows.map((row) => (
          <li key={row.label}>
            <span className="bar-label">{row.label}</span>
            <span className="bar-track">
              <span
                className="bar-fill"
                style={{
                  width: `${Math.max(2, (row.value / max) * 100)}%`,
                  background: row.color,
                }}
              />
            </span>
            <span className="bar-value">{row.display}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface LineSeries {
  name: string;
  color: string;
  points: { x: number; y: number }[];
}

export function LineChart({
  series,
  xLabel,
  yLabel,
}: {
  series: LineSeries[];
  xLabel: string;
  yLabel: string;
}) {
  const width = 640;
  const height = 280;
  const pad = { top: 16, right: 16, bottom: 36, left: 52 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const points = series.flatMap((item) => item.points);
  const maxX = Math.max(1, ...points.map((point) => point.x));
  const maxY = niceMax(Math.max(1, ...points.map((point) => point.y)));
  const ticks = 4;

  const xOf = (x: number) => pad.left + (x / maxX) * innerW;
  const yOf = (y: number) => pad.top + innerH - (y / maxY) * innerH;

  return (
    <div className="chart line-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${yLabel} by ${xLabel}`}>
        {Array.from({ length: ticks + 1 }, (_, index) => {
          const value = (maxY / ticks) * index;
          const y = yOf(value);
          return (
            <g key={value}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                className="grid-line"
              />
              <text x={pad.left - 8} y={y + 4} className="tick" textAnchor="end">
                {formatTick(value)}
              </text>
            </g>
          );
        })}
        <text x={pad.left} y={height - 8} className="axis-label">
          {xLabel}
        </text>
        <text
          x={14}
          y={pad.top + innerH / 2}
          className="axis-label"
          transform={`rotate(-90 14 ${pad.top + innerH / 2})`}
        >
          {yLabel}
        </text>
        {series.map((item) => (
          <polyline
            key={item.name}
            fill="none"
            stroke={item.color}
            strokeWidth="2.4"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={item.points
              .map((point) => `${xOf(point.x)},${yOf(point.y)}`)
              .join(" ")}
          />
        ))}
      </svg>
      <ul className="legend">
        {series.map((item) => (
          <li key={item.name}>
            <i style={{ background: item.color }} />
            {item.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export const DEFENSE_COLOR = {
  none: "#13294B",
  lockout: "#4B9CD3",
  backoff: "#7BAFD4",
} as const;

function niceMax(value: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const fraction = value / pow;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * pow;
}

function formatTick(value: number): string {
  if (value >= 100) return Math.round(value).toString();
  if (value >= 10) return value.toFixed(0);
  if (Number.isInteger(value)) return value.toString();
  return value.toFixed(1);
}
