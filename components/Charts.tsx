type Point = { label: string; value: number };

export function VolumeBars({ data, height = 132 }: { data: Point[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = 100 / Math.max(data.length, 1);
  return (
    <svg
      className="chart"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ height }}
      role="img"
      aria-label="Weekly training volume"
    >
      {data.map((d, i) => {
        const h = (d.value / max) * 84;
        return (
          <rect
            key={d.label}
            className="bar"
            data-live={i === data.length - 1}
            x={i * slot + slot * 0.22}
            y={92 - h}
            width={slot * 0.56}
            height={Math.max(h, 0.8)}
            rx={0.6}
          />
        );
      })}
      <line className="axis" x1="0" y1="92" x2="100" y2="92" />
    </svg>
  );
}

export function Sparkline({ data, height = 54 }: { data: Point[]; height?: number }) {
  if (data.length < 2) return null;
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 100;
    const y = height - 6 - ((d.value - min) / span) * (height - 12);
    return `${x},${y}`;
  });
  return (
    <svg className="chart" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ height }} role="img" aria-label="Body weight trend">
      <polyline className="line" points={pts.join(" ")} vectorEffect="non-scaling-stroke" />
      <circle className="dot" cx={pts[pts.length - 1].split(",")[0]} cy={pts[pts.length - 1].split(",")[1]} r="1.6" />
    </svg>
  );
}

export function MuscleBars({ data }: { data: { name: string; sets: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.sets));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      {data.map((d) => (
        <div key={d.name} style={{ display: "grid", gridTemplateColumns: "84px 1fr 34px", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 11.5, color: "var(--ink-2)" }}>{d.name}</span>
          <span style={{ height: 4, background: "var(--bg-3)", borderRadius: 2, overflow: "hidden" }}>
            <span style={{ display: "block", height: "100%", width: `${(d.sets / max) * 100}%`, background: d.sets === 0 ? "transparent" : "var(--ember)" }} />
          </span>
          <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-3)", textAlign: "right" }}>{d.sets}</span>
        </div>
      ))}
    </div>
  );
}
