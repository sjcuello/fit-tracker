import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

const HEIGHT = 240;
const LEFT = 48;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 28;

export interface Scale {
  x: (at: number) => number;
  y: (value: number) => number;
  base: number;
}

/**
 * Axes, missing-data bands and the reading cursor, shared by both charts. The cursor moves with the
 * pointer or the arrow keys between `stops`, and announces `read(i)` like a slider.
 */
export function Chart(props: {
  label: string;
  from: number;
  to: number;
  yTicks: number[];
  xTicks: { at: number; label: string }[];
  missing: { from: number; to: number }[];
  /** Instants where the cursor can stop. */
  stops: number[];
  read: (index: number) => { value: string; detail: string };
  children: (scale: Scale, active: number | undefined) => ReactNode;
}) {
  const { from, to, yTicks, xTicks, stops } = props;
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [cursor, setCursor] = useState<number>();
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(280, entry!.contentRect.width)),
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const low = yTicks[0]!;
  const high = yTicks.at(-1)!;
  const base = HEIGHT - BOTTOM;
  const plot = width - LEFT - RIGHT;
  const scale: Scale = {
    x: at => LEFT + ((at - from) / (to - from)) * plot,
    y: value => base - ((value - low) / (high - low)) * (base - TOP),
    base,
  };
  // The day can change under the cursor.
  const active =
    cursor !== undefined && cursor < stops.length ? cursor : undefined;
  const reading = active === undefined ? undefined : props.read(active);

  const move = (clientX: number) => {
    const { left } = frame.current!.getBoundingClientRect();
    const at = from + ((clientX - left - LEFT) / plot) * (to - from);
    let nearest = 0;
    for (const [i, stop] of stops.entries())
      if (Math.abs(stop - at) < Math.abs(stops[nearest]! - at)) nearest = i;
    if (stops.length > 0) setCursor(nearest);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const last = stops.length - 1;
    const step = { ArrowLeft: -1, ArrowRight: 1, PageDown: -60, PageUp: 60 }[
      event.key
    ];
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : step && Math.min(last, Math.max(0, (active ?? 0) + step));
    if (next === undefined || last < 0) return;
    event.preventDefault();
    setCursor(next);
  };
  const tooltipX = active === undefined ? 0 : scale.x(stops[active]!);

  return (
    <div className="chart" ref={frame}>
      <svg
        width={width}
        height={HEIGHT}
        role="slider"
        tabIndex={0}
        aria-label={props.label}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, stops.length - 1)}
        aria-valuenow={active ?? 0}
        aria-valuetext={
          reading ? `${reading.detail}: ${reading.value}` : 'Sin seleccionar'
        }
        onPointerMove={e => move(e.clientX)}
        onPointerDown={e => move(e.clientX)}
        onPointerLeave={() => setCursor(undefined)}
        onBlur={() => setCursor(undefined)}
        onFocus={() => setCursor(c => c ?? (stops.length ? 0 : undefined))}
        onKeyDown={onKeyDown}>
        {props.missing.map(gap => (
          <rect
            key={gap.from}
            className="missing"
            x={scale.x(gap.from)}
            width={scale.x(gap.to) - scale.x(gap.from)}
            y={TOP}
            height={base - TOP}
          />
        ))}
        {yTicks.map(tick => (
          <g key={tick}>
            <line
              className={tick === low ? 'axis' : 'grid'}
              x1={LEFT}
              x2={width - RIGHT}
              y1={scale.y(tick)}
              y2={scale.y(tick)}
            />
            <text x={LEFT - 8} y={scale.y(tick) + 4} textAnchor="end">
              {tick.toLocaleString('es-AR')}
            </text>
          </g>
        ))}
        {xTicks
          .filter((_, i) => i % (width < 520 ? 6 : 3) === 0)
          .map(tick => (
            <text
              key={tick.at}
              x={scale.x(tick.at)}
              y={HEIGHT - 8}
              textAnchor="middle">
              {tick.label}
            </text>
          ))}
        {props.children(scale, active)}
      </svg>
      {reading && (
        <div
          className="tooltip"
          aria-hidden="true"
          style={
            tooltipX > width / 2
              ? { right: width - tooltipX + 12 }
              : { left: tooltipX + 12 }
          }>
          <strong>{reading.value}</strong>
          <span>{reading.detail}</span>
        </div>
      )}
    </div>
  );
}
