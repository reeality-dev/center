import { motion } from "framer-motion";
import {
  Component,
  useMemo,
  useState,
  type ComponentType,
  type CSSProperties,
  type ErrorInfo,
  type ReactNode,
} from "react";
import {
  WorkspaceEntityCardWidget,
  type WorkspaceEntityCardWidgetProps,
} from "./WorkspaceEntityCardWidget.js";
import { WorkspaceEntity } from "./WorkspaceEntity.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { isAppFeatureEnabled, isWidgetLibraryComponentName } from "../../appFeatures.js";
import { toWebAppPathname } from "../webAppBasePath.js";

type UserComponentProps = {
  name: string;
  className?: string;
  style?: CSSProperties;
  [key: string]: unknown;
};

type UserComponentImplementation = ComponentType<Record<string, unknown>>;

type WidgetRenderErrorBoundaryState = {
  errorMessage: string | null;
};

class WidgetRenderErrorBoundary extends Component<
  { name: string; className?: string; style?: CSSProperties; children: ReactNode },
  WidgetRenderErrorBoundaryState
> {
  state: WidgetRenderErrorBoundaryState = {
    errorMessage: null,
  };

  static getDerivedStateFromError(error: unknown): WidgetRenderErrorBoundaryState {
    return {
      errorMessage:
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Widget render failed.",
    };
  }

  componentDidCatch(error: unknown, errorInfo: ErrorInfo) {
    console.error("[CenterWidget] widget render failure", {
      name: this.props.name,
      error,
      componentStack: errorInfo.componentStack,
    });
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div
          className={this.props.className}
          data-user-component-name={this.props.name}
          data-center-widget-error="true"
          style={{
            border: "1px solid rgba(248,113,113,0.45)",
            borderRadius: "0.45rem",
            color: "#fecaca",
            background: "rgba(127,29,29,0.24)",
            fontSize: "0.68rem",
            padding: "0.4rem",
            ...this.props.style,
          }}
        >
          Widget failed: {this.state.errorMessage}
        </div>
      );
    }
    return this.props.children;
  }
}

export type BuiltinChartDatum = {
  label: string;
  value: number;
  date?: string;
  x?: number;
  y?: number;
  group?: string;
  category?: string;
  color?: string;
  note?: string;
  detail?: string;
  metadata?: Record<string, unknown>;
};

export type BuiltinChartSeries = {
  label: string;
  color?: string;
  data: BuiltinChartDatum[];
};

export type BuiltinChartProps = {
  title?: string;
  subtitle?: string;
  unit?: string;
  xLabel?: string;
  yLabel?: string;
  analysisSummary?: string;
  correlationLabel?: string;
  min?: number;
  max?: number;
  showValues?: boolean;
  emptyLabel?: string;
  items?: BuiltinChartDatum[];
  series?: BuiltinChartSeries[];
};

const chartPalette = ["#22d3ee", "#a78bfa", "#34d399", "#F5D061", "#fb7185", "#60a5fa"];
const chartViewBox = { width: 320, height: 190, left: 36, right: 14, top: 16, bottom: 44 };

function readString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function readNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readOptionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function readItems(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    : [];
}

function readChartDatum(value: unknown, index: number): BuiltinChartDatum | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const parsedValue = readNumber(item.value, Number.NaN);
  if (!Number.isFinite(parsedValue)) return null;
  return {
    label: readString(item.label, readString(item.date, `Item ${index + 1}`)),
    value: parsedValue,
    date: readString(item.date) || undefined,
    x: readOptionalNumber(item.x),
    y: readOptionalNumber(item.y),
    group: readString(item.group) || undefined,
    category: readString(item.category) || undefined,
    color: readString(item.color) || undefined,
    note: readString(item.note) || undefined,
    detail: readString(item.detail) || undefined,
    metadata:
      item.metadata && typeof item.metadata === "object" && !Array.isArray(item.metadata)
        ? (item.metadata as Record<string, unknown>)
        : undefined,
  };
}

function readChartProps(props: Record<string, unknown>): Required<Pick<BuiltinChartProps, "items">> &
  Omit<BuiltinChartProps, "items"> {
  const items = readItems(props.items).flatMap((item, index) => {
    const datum = readChartDatum(item, index);
    return datum ? [datum] : [];
  });
  const series = readItems(props.series).flatMap((entry, seriesIndex) => {
    const data = readItems(entry.data).flatMap((item, index) => {
      const datum = readChartDatum(item, index);
      return datum ? [datum] : [];
    });
    if (data.length === 0) return [];
    return [
      {
        label: readString(entry.label, `Series ${seriesIndex + 1}`),
        color: readString(entry.color, chartPalette[seriesIndex % chartPalette.length]),
        data,
      },
    ];
  });
  return {
    title: readString(props.title) || undefined,
    subtitle: readString(props.subtitle) || undefined,
    unit: readString(props.unit) || undefined,
    xLabel: readString(props.xLabel) || undefined,
    yLabel: readString(props.yLabel) || undefined,
    analysisSummary: readString(props.analysisSummary) || undefined,
    correlationLabel: readString(props.correlationLabel) || undefined,
    min: typeof props.min === "number" && Number.isFinite(props.min) ? props.min : undefined,
    max: typeof props.max === "number" && Number.isFinite(props.max) ? props.max : undefined,
    showValues: readBoolean(props.showValues, false),
    emptyLabel: readString(props.emptyLabel, "No data"),
    items,
    series,
  };
}

function chartValues(input: BuiltinChartProps): number[] {
  const seriesValues = input.series?.flatMap((series) => series.data.map((item) => item.value)) ?? [];
  return [...(input.items ?? []).map((item) => item.value), ...seriesValues].filter(Number.isFinite);
}

function chartDomain(input: BuiltinChartProps): { min: number; max: number } {
  const values = chartValues(input);
  const rawMin = input.min ?? Math.min(0, ...values);
  const rawMax = input.max ?? Math.max(1, ...values);
  if (rawMax === rawMin) return { min: Math.min(0, rawMin), max: rawMax + 1 };
  return { min: rawMin, max: rawMax };
}

function numericDomain(values: number[], fallback: { min: number; max: number } = { min: 0, max: 1 }) {
  const finiteValues = values.filter(Number.isFinite);
  if (finiteValues.length === 0) {
    return fallback;
  }
  const min = Math.min(...finiteValues);
  const max = Math.max(...finiteValues);
  if (min === max) {
    const padding = Math.max(1, Math.abs(min) * 0.08);
    return { min: min - padding, max: max + padding };
  }
  const padding = (max - min) * 0.08;
  return { min: min - padding, max: max + padding };
}

function pearsonCorrelation(points: Array<{ x: number; y: number }>): number | null {
  if (points.length < 2) {
    return null;
  }
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  let numerator = 0;
  let sumX = 0;
  let sumY = 0;
  for (const point of points) {
    const dx = point.x - meanX;
    const dy = point.y - meanY;
    numerator += dx * dy;
    sumX += dx * dx;
    sumY += dy * dy;
  }
  const denominator = Math.sqrt(sumX * sumY);
  return denominator === 0 ? null : numerator / denominator;
}

function plotArea() {
  const width = chartViewBox.width - chartViewBox.left - chartViewBox.right;
  const height = chartViewBox.height - chartViewBox.top - chartViewBox.bottom;
  return { ...chartViewBox, plotWidth: width, plotHeight: height };
}

function pointFor(index: number, count: number, value: number, domain: { min: number; max: number }) {
  const area = plotArea();
  const x = area.left + (count <= 1 ? area.plotWidth / 2 : (index / (count - 1)) * area.plotWidth);
  const pct = (value - domain.min) / (domain.max - domain.min);
  const y = area.top + area.plotHeight - pct * area.plotHeight;
  return { x, y };
}

function linePath(items: BuiltinChartDatum[], domain: { min: number; max: number }): string {
  return items
    .map((item, index) => {
      const { x, y } = pointFor(index, items.length, item.value, domain);
      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function areaPath(items: BuiltinChartDatum[], domain: { min: number; max: number }): string {
  if (items.length === 0) return "";
  const area = plotArea();
  const line = linePath(items, domain);
  const first = pointFor(0, items.length, items[0]?.value ?? 0, domain);
  const last = pointFor(items.length - 1, items.length, items[items.length - 1]?.value ?? 0, domain);
  return `${line} L ${last.x.toFixed(2)} ${area.top + area.plotHeight} L ${first.x.toFixed(2)} ${
    area.top + area.plotHeight
  } Z`;
}

function polarToCartesian(cx: number, cy: number, r: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(radians), y: cy + r * Math.sin(radians) };
}

function arcPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

function donutArcPath(cx: number, cy: number, outerR: number, innerR: number, startAngle: number, endAngle: number): string {
  const outerStart = polarToCartesian(cx, cy, outerR, endAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, startAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 0 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerStart.x} ${innerStart.y}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 1 ${innerEnd.x} ${innerEnd.y}`,
    "Z",
  ].join(" ");
}

function ChartFrame({
  props,
  compact = false,
  children,
}: {
  props: BuiltinChartProps;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`grid min-h-0 min-w-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-2 rounded-[0.65rem] border border-[rgba(34,211,238,0.2)] bg-[rgba(15,23,42,0.58)] text-[var(--workspace-text)] ${
        compact ? "p-2" : "p-3"
      }`}
    >
      {props.title || props.subtitle ? (
        <div className="grid min-w-0 gap-0.5">
          {props.title ? (
            <strong className="truncate text-[0.78rem] leading-tight text-[var(--workspace-text)]">{props.title}</strong>
          ) : null}
          {props.subtitle ? (
            <span className="truncate text-[0.64rem] leading-tight text-[var(--workspace-text-muted)]">
              {props.subtitle}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="min-h-0 overflow-x-hidden overflow-y-auto">{children}</div>
    </div>
  );
}

function InteractiveChartDetails({
  item,
  unit,
  xLabel,
  yLabel,
}: {
  item: BuiltinChartDatum | null;
  unit?: string;
  xLabel?: string;
  yLabel?: string;
}) {
  if (!item) {
    return (
      <div className="rounded-[0.45rem] border border-[rgba(148,163,184,0.22)] px-2 py-1.5 text-[0.66rem] text-[var(--workspace-text-muted)]">
        Select a point.
      </div>
    );
  }
  const metadataEntries = Object.entries(item.metadata ?? {}).slice(0, 4);
  return (
    <div className="grid gap-1 rounded-[0.45rem] border border-[rgba(148,163,184,0.22)] bg-[rgba(15,23,42,0.45)] px-2 py-1.5 text-[0.66rem]">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <strong className="truncate text-[var(--workspace-text)]">{item.label}</strong>
        <span className="shrink-0 text-[var(--workspace-text-soft)]">
          {item.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          {unit}
        </span>
      </div>
      {typeof item.x === "number" || typeof item.y === "number" ? (
        <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-[var(--workspace-text-muted)]">
          {typeof item.x === "number" ? (
            <span>
              {xLabel ?? "X"} {item.x.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          ) : null}
          {typeof item.y === "number" ? (
            <span>
              {yLabel ?? "Y"} {item.y.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          ) : null}
        </div>
      ) : null}
      {item.note || item.detail ? (
        <p className="m-0 text-[var(--workspace-text-muted)]">{item.detail ?? item.note}</p>
      ) : null}
      {metadataEntries.length ? (
        <div className="grid gap-0.5 text-[var(--workspace-text-subtle)]">
          {metadataEntries.map(([key, value]) => (
            <span key={key} className="truncate">
              {key}: {String(value)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function FilterButton({
  active,
  children,
  color,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  color?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-w-0 rounded-[0.4rem] border px-2 py-1 text-[0.64rem] font-bold"
      style={{
        borderColor: active ? (color ?? "#22d3ee") : "rgba(148, 163, 184, 0.24)",
        background: active ? "rgba(34, 211, 238, 0.13)" : "rgba(15, 23, 42, 0.35)",
        color: active ? "var(--workspace-text)" : "var(--workspace-text-muted)",
      }}
    >
      {children}
    </button>
  );
}

function EmptyChart({ props }: { props: BuiltinChartProps }) {
  return (
    <ChartFrame props={props}>
      <div className="rounded-[0.5rem] border border-dashed border-[rgba(148,163,184,0.28)] px-3 py-4 text-center text-[0.72rem] text-[var(--workspace-text-muted)]">
        {props.emptyLabel || "No data"}
      </div>
    </ChartFrame>
  );
}

function ChartAxes({ items, domain, unit }: { items: BuiltinChartDatum[]; domain: { min: number; max: number }; unit?: string }) {
  const area = plotArea();
  const first = items[0]?.label ?? "";
  const last = items[items.length - 1]?.label ?? "";
  return (
    <>
      <line x1={area.left} y1={area.top} x2={area.left} y2={area.top + area.plotHeight} stroke="rgba(148,163,184,0.28)" />
      <line
        x1={area.left}
        y1={area.top + area.plotHeight}
        x2={area.left + area.plotWidth}
        y2={area.top + area.plotHeight}
        stroke="rgba(148,163,184,0.28)"
      />
      <text x={area.left - 7} y={area.top + 5} textAnchor="end" fill="#94a3b8" fontSize="10">
        {domain.max.toLocaleString(undefined, { maximumFractionDigits: 1 })}
        {unit}
      </text>
      <text x={area.left - 7} y={area.top + area.plotHeight} textAnchor="end" fill="#64748b" fontSize="10">
        {domain.min.toLocaleString(undefined, { maximumFractionDigits: 1 })}
        {unit}
      </text>
      <text x={area.left} y={area.height - 13} textAnchor="start" fill="#64748b" fontSize="10">
        {first}
      </text>
      <text x={area.left + area.plotWidth} y={area.height - 13} textAnchor="end" fill="#64748b" fontSize="10">
        {last}
      </text>
    </>
  );
}

function BarChartWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const items = props.items.slice(0, 18);
  if (items.length === 0) return <EmptyChart props={props} />;
  const area = plotArea();
  const domain = chartDomain(props);
  const barGap = 5;
  const barWidth = Math.max(6, (area.plotWidth - barGap * Math.max(0, items.length - 1)) / items.length);
  return (
    <ChartFrame props={props}>
      <svg viewBox={`0 0 ${area.width} ${area.height}`} className="h-full w-full overflow-visible" role="img">
        <ChartAxes items={items} domain={domain} unit={props.unit} />
        {items.map((item, index) => {
          const pct = (item.value - domain.min) / (domain.max - domain.min);
          const height = Math.max(2, pct * area.plotHeight);
          const x = area.left + index * (barWidth + barGap);
          const y = area.top + area.plotHeight - height;
          return (
            <g key={`${item.label}:${index}`}>
              <motion.rect
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx={4}
                fill={item.color ?? chartPalette[index % chartPalette.length]}
                initial={{ scaleY: 0, originY: 1 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.38, delay: index * 0.025 }}
              />
              {props.showValues ? (
                <text x={x + barWidth / 2} y={Math.max(10, y - 4)} textAnchor="middle" fill="#cbd5e1" fontSize="10">
                  {item.value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                  {props.unit}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

function HorizontalBarChartWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const items = props.items.slice(0, 8);
  if (items.length === 0) return <EmptyChart props={props} />;
  const max = props.max ?? Math.max(1, ...items.map((item) => item.value));
  return (
    <ChartFrame props={props}>
      <div className="grid gap-1.5">
        {items.map((item, index) => {
          const pct = Math.max(0, Math.min(100, (item.value / max) * 100));
          return (
            <div key={`${item.label}:${index}`} className="grid gap-1">
              <div className="flex min-w-0 items-center justify-between gap-2 text-[0.66rem]">
                <span className="truncate text-[var(--workspace-text-muted)]">{item.label}</span>
                <span className="shrink-0 font-bold text-[var(--workspace-text)]">
                  {item.value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                  {props.unit}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[rgba(51,65,85,0.8)]">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: item.color ?? chartPalette[index % chartPalette.length] }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.34, delay: index * 0.03 }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ChartFrame>
  );
}

function LineChartWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const items = props.items.slice(0, 24);
  if (items.length === 0) return <EmptyChart props={props} />;
  const area = plotArea();
  const domain = chartDomain(props);
  return (
    <ChartFrame props={props}>
      <svg viewBox={`0 0 ${area.width} ${area.height}`} className="h-full w-full overflow-visible" role="img">
        <ChartAxes items={items} domain={domain} unit={props.unit} />
        <motion.path
          d={linePath(items, domain)}
          fill="none"
          stroke="#22d3ee"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.55 }}
        />
        {items.map((item, index) => {
          const point = pointFor(index, items.length, item.value, domain);
          return (
            <motion.circle
              key={`${item.label}:${index}`}
              cx={point.x}
              cy={point.y}
              r={3.5}
              fill={item.color ?? "#67e8f9"}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1 + index * 0.02 }}
            />
          );
        })}
      </svg>
    </ChartFrame>
  );
}

function AreaChartWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const items = props.items.slice(0, 24);
  if (items.length === 0) return <EmptyChart props={props} />;
  const area = plotArea();
  const domain = chartDomain(props);
  return (
    <ChartFrame props={props}>
      <svg viewBox={`0 0 ${area.width} ${area.height}`} className="h-full w-full overflow-visible" role="img">
        <ChartAxes items={items} domain={domain} unit={props.unit} />
        <motion.path
          d={areaPath(items, domain)}
          fill="rgba(34, 211, 238, 0.22)"
          stroke="none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
        />
        <motion.path
          d={linePath(items, domain)}
          fill="none"
          stroke="#22d3ee"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.55 }}
        />
      </svg>
    </ChartFrame>
  );
}

function ScatterChartWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const items = props.items.slice(0, 40);
  if (items.length === 0) return <EmptyChart props={props} />;
  const area = plotArea();
  const domain = chartDomain(props);
  return (
    <ChartFrame props={props}>
      <svg viewBox={`0 0 ${area.width} ${area.height}`} className="h-full w-full overflow-visible" role="img">
        <ChartAxes items={items} domain={domain} unit={props.unit} />
        {items.map((item, index) => {
          const point = pointFor(index, items.length, item.value, domain);
          return (
            <motion.circle
              key={`${item.label}:${index}`}
              cx={point.x}
              cy={point.y}
              r={5}
              fill={item.color ?? chartPalette[index % chartPalette.length]}
              fillOpacity={0.82}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.24, delay: index * 0.015 }}
            />
          );
        })}
      </svg>
    </ChartFrame>
  );
}

function PieChartWidget(rawProps: Record<string, unknown> & { donut?: boolean }) {
  const props = readChartProps(rawProps);
  const items = props.items.filter((item) => item.value > 0).slice(0, 8);
  if (items.length === 0) return <EmptyChart props={props} />;
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let cursor = 0;
  const donut = rawProps.donut === true;
  return (
    <ChartFrame props={props}>
      <div className="grid h-full min-h-0 items-center gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <svg viewBox="0 0 120 120" className="mx-auto h-32 w-32 max-h-full shrink-0" role="img">
          {items.map((item, index) => {
            const start = cursor;
            const end = cursor + (item.value / total) * 360;
            cursor = end;
            return (
              <motion.path
                key={`${item.label}:${index}`}
                d={donut ? donutArcPath(60, 60, 52, 30, start, end) : arcPath(60, 60, 52, start, end)}
                fill={item.color ?? chartPalette[index % chartPalette.length]}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.28, delay: index * 0.035 }}
              />
            );
          })}
        </svg>
        <div className="grid min-w-0 gap-1">
          {items.map((item, index) => (
            <div key={`${item.label}:legend:${index}`} className="flex min-w-0 items-center justify-between gap-2 text-[0.66rem]">
              <span className="flex min-w-0 items-center gap-1.5 text-[var(--workspace-text-muted)]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: item.color ?? chartPalette[index % chartPalette.length] }}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="shrink-0 font-bold text-[var(--workspace-text)]">
                {item.value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                {props.unit}
              </span>
            </div>
          ))}
        </div>
      </div>
    </ChartFrame>
  );
}

function DonutChartWidget(props: Record<string, unknown>) {
  return <PieChartWidget {...props} donut />;
}

function SparklineWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const items = props.items.slice(0, 32);
  if (items.length === 0) return <EmptyChart props={props} />;
  const domain = chartDomain(props);
  return (
    <ChartFrame props={props} compact>
      <svg viewBox="0 0 160 46" className="h-auto w-full" role="img">
        <motion.path
          d={items
            .map((item, index) => {
              const x = items.length <= 1 ? 80 : (index / (items.length - 1)) * 160;
              const y = 40 - ((item.value - domain.min) / (domain.max - domain.min)) * 34;
              return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
            })
            .join(" ")}
          fill="none"
          stroke="#22d3ee"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45 }}
        />
      </svg>
    </ChartFrame>
  );
}

function ComparisonChartWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const fallbackSeries =
    props.series && props.series.length > 0
      ? props.series
      : props.items.length > 0
        ? [{ label: props.title ?? "Series", color: "#22d3ee", data: props.items }]
        : [];
  const series = fallbackSeries.slice(0, 5).map((entry, index) => ({
    ...entry,
    widgetSeriesKey: `${entry.label}:${index}`,
  }));
  const [activeSeries, setActiveSeries] = useState<string>("all");
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const visibleSeries = activeSeries === "all" ? series : series.filter((entry) => entry.widgetSeriesKey === activeSeries);
  const activeValues = visibleSeries.flatMap((entry) => entry.data.map((item) => item.value));
  const domain = numericDomain(activeValues, chartDomain(props));
  const area = plotArea();
  const labels = useMemo(() => {
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const entry of series) {
      for (const item of entry.data) {
        const key = item.date ?? item.label;
        if (!seen.has(key)) {
          seen.add(key);
          ordered.push(key);
        }
      }
    }
    return ordered.slice(0, 36);
  }, [series]);
  const selectedRows = selectedLabel
    ? series.flatMap((entry) => {
        const datum = entry.data.find((item) => (item.date ?? item.label) === selectedLabel);
        return datum ? [{ ...datum, group: entry.label, color: entry.color ?? datum.color }] : [];
      })
    : [];

  if (series.length === 0 || labels.length === 0) return <EmptyChart props={props} />;

  function pointForLabel(label: string, value: number) {
    const index = Math.max(0, labels.indexOf(label));
    const x = area.left + (labels.length <= 1 ? area.plotWidth / 2 : (index / (labels.length - 1)) * area.plotWidth);
    const pct = (value - domain.min) / (domain.max - domain.min);
    const y = area.top + area.plotHeight - pct * area.plotHeight;
    return { x, y };
  }

  function pathForSeries(data: BuiltinChartDatum[]) {
    return data
      .filter((item) => labels.includes(item.date ?? item.label))
      .map((item, index) => {
        const point = pointForLabel(item.date ?? item.label, item.value);
        return `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
      })
      .join(" ");
  }

  return (
    <ChartFrame props={props}>
      <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-2">
        <div className="flex min-w-0 flex-wrap gap-1">
          <FilterButton active={activeSeries === "all"} onClick={() => setActiveSeries("all")}>
            All
          </FilterButton>
          {series.map((entry, index) => (
            <FilterButton
              key={entry.widgetSeriesKey}
              active={activeSeries === entry.widgetSeriesKey}
              color={entry.color ?? chartPalette[index % chartPalette.length]}
              onClick={() => setActiveSeries(entry.widgetSeriesKey)}
            >
              {entry.label}
            </FilterButton>
          ))}
        </div>
        <svg viewBox={`0 0 ${area.width} ${area.height}`} className="h-full w-full overflow-visible" role="img">
          <line x1={area.left} y1={area.top} x2={area.left} y2={area.top + area.plotHeight} stroke="rgba(148,163,184,0.28)" />
          <line
            x1={area.left}
            y1={area.top + area.plotHeight}
            x2={area.left + area.plotWidth}
            y2={area.top + area.plotHeight}
            stroke="rgba(148,163,184,0.28)"
          />
          <text x={area.left - 7} y={area.top + 5} textAnchor="end" fill="#94a3b8" fontSize="10">
            {domain.max.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            {props.unit}
          </text>
          <text x={area.left - 7} y={area.top + area.plotHeight} textAnchor="end" fill="#64748b" fontSize="10">
            {domain.min.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            {props.unit}
          </text>
          {visibleSeries.map((entry, seriesIndex) => {
            const color = entry.color ?? chartPalette[seriesIndex % chartPalette.length];
            return (
              <g key={entry.widgetSeriesKey}>
                <motion.path
                  d={pathForSeries(entry.data)}
                  fill="none"
                  stroke={color}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.48 }}
                />
                {entry.data
                  .filter((item) => labels.includes(item.date ?? item.label))
                  .map((item, index) => {
                    const label = item.date ?? item.label;
                    const point = pointForLabel(label, item.value);
                    const selected = selectedLabel === label;
                    return (
                      <motion.circle
                        key={`${entry.widgetSeriesKey}:${label}:${index}`}
                        cx={point.x}
                        cy={point.y}
                        r={selected ? 6 : 4}
                        fill={item.color ?? color}
                        stroke={selected ? "#f8fafc" : "transparent"}
                        strokeWidth="1.5"
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedLabel(label)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedLabel(label);
                          }
                        }}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: index * 0.015 }}
                      />
                    );
                  })}
              </g>
            );
          })}
          <text x={area.left} y={area.height - 13} textAnchor="start" fill="#64748b" fontSize="10">
            {labels[0]}
          </text>
          <text x={area.left + area.plotWidth} y={area.height - 13} textAnchor="end" fill="#64748b" fontSize="10">
            {labels[labels.length - 1]}
          </text>
        </svg>
        <div className="grid gap-1">
          {props.analysisSummary ? (
            <p className="m-0 text-[0.66rem] text-[var(--workspace-text-muted)]">{props.analysisSummary}</p>
          ) : null}
          {selectedRows.length ? (
            <div className="grid gap-1 rounded-[0.45rem] border border-[rgba(148,163,184,0.22)] bg-[rgba(15,23,42,0.45)] px-2 py-1.5 text-[0.66rem]">
              <strong className="text-[var(--workspace-text)]">{selectedLabel}</strong>
              {selectedRows.map((row, index) => (
                <div key={`${row.group}:${index}`} className="flex min-w-0 justify-between gap-2">
                  <span className="truncate text-[var(--workspace-text-muted)]">{row.group}</span>
                  <span className="shrink-0 text-[var(--workspace-text-soft)]">
                    {row.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    {props.unit}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <span className="text-[0.66rem] text-[var(--workspace-text-muted)]">Select a point to compare values.</span>
          )}
        </div>
      </div>
    </ChartFrame>
  );
}

function CorrelationChartWidget(rawProps: Record<string, unknown>) {
  const props = readChartProps(rawProps);
  const items = props.items
    .map((item, index) => ({
      ...item,
      x: typeof item.x === "number" ? item.x : index,
      y: typeof item.y === "number" ? item.y : item.value,
    }))
    .slice(0, 80);
  const groups = useMemo(() => {
    const names = Array.from(new Set(items.map((item) => item.group ?? item.category ?? "All data")));
    return names.slice(0, 8);
  }, [items]);
  const [activeGroup, setActiveGroup] = useState<string>("all");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const visibleItems =
    activeGroup === "all"
      ? items
      : items.filter((item) => (item.group ?? item.category ?? "All data") === activeGroup);
  const xDomain = numericDomain(visibleItems.map((item) => item.x ?? 0));
  const yDomain = numericDomain(visibleItems.map((item) => item.y ?? item.value), chartDomain(props));
  const area = plotArea();
  const points = visibleItems.map((item) => ({ x: item.x ?? 0, y: item.y ?? item.value }));
  const correlation = pearsonCorrelation(points);
  const selectedItem =
    selectedIndex == null
      ? null
      : visibleItems[selectedIndex] ?? items.find((item, index) => index === selectedIndex) ?? null;

  if (items.length === 0) return <EmptyChart props={props} />;

  const scaleX = (value: number) => area.left + ((value - xDomain.min) / (xDomain.max - xDomain.min)) * area.plotWidth;
  const scaleY = (value: number) => area.top + area.plotHeight - ((value - yDomain.min) / (yDomain.max - yDomain.min)) * area.plotHeight;

  return (
    <ChartFrame props={props}>
      <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-2">
        <div className="flex min-w-0 flex-wrap gap-1">
          <FilterButton active={activeGroup === "all"} onClick={() => setActiveGroup("all")}>
            All
          </FilterButton>
          {groups.map((group, index) => (
            <FilterButton
              key={group}
              active={activeGroup === group}
              color={chartPalette[index % chartPalette.length]}
              onClick={() => {
                setActiveGroup(group);
                setSelectedIndex(null);
              }}
            >
              {group}
            </FilterButton>
          ))}
        </div>
        <svg viewBox={`0 0 ${area.width} ${area.height}`} className="h-full w-full overflow-visible" role="img">
          <line x1={area.left} y1={area.top} x2={area.left} y2={area.top + area.plotHeight} stroke="rgba(148,163,184,0.28)" />
          <line
            x1={area.left}
            y1={area.top + area.plotHeight}
            x2={area.left + area.plotWidth}
            y2={area.top + area.plotHeight}
            stroke="rgba(148,163,184,0.28)"
          />
          <text x={area.left} y={area.height - 13} textAnchor="start" fill="#64748b" fontSize="10">
            {props.xLabel ?? "X"}
          </text>
          <text x={area.left - 7} y={area.top + 5} textAnchor="end" fill="#94a3b8" fontSize="10">
            {props.yLabel ?? "Y"}
          </text>
          {visibleItems.map((item, index) => {
            const group = item.group ?? item.category ?? "All data";
            const groupIndex = Math.max(0, groups.indexOf(group));
            const selected = selectedIndex === index;
            return (
              <motion.circle
                key={`${item.label}:${index}`}
                cx={scaleX(item.x ?? 0)}
                cy={scaleY(item.y ?? item.value)}
                r={selected ? 7 : 5}
                fill={item.color ?? chartPalette[groupIndex % chartPalette.length]}
                fillOpacity={selected ? 1 : 0.76}
                stroke={selected ? "#f8fafc" : "transparent"}
                strokeWidth="1.5"
                role="button"
                tabIndex={0}
                onClick={() => setSelectedIndex(index)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedIndex(index);
                  }
                }}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.22, delay: index * 0.01 }}
              />
            );
          })}
        </svg>
        <div className="grid gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-[0.66rem] text-[var(--workspace-text-muted)]">
            <span>
              {props.correlationLabel ?? "Correlation"}{" "}
              <strong className="text-[var(--workspace-text)]">
                {correlation == null ? "n/a" : correlation.toFixed(2)}
              </strong>
            </span>
            {props.analysisSummary ? <span className="min-w-0">{props.analysisSummary}</span> : null}
          </div>
          <InteractiveChartDetails item={selectedItem} unit={props.unit} xLabel={props.xLabel} yLabel={props.yLabel} />
        </div>
      </div>
    </ChartFrame>
  );
}

function MetricBarWidget(props: Record<string, unknown>) {
  const label = readString(props.label, "Metric");
  const value = readNumber(props.value, 0);
  const max = Math.max(1, readNumber(props.max, 10));
  const unit = readString(props.unit);
  const note = readString(props.note);
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div
      style={{
        display: "grid",
        gap: "0.22rem",
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        alignContent: "center",
        padding: "0.35rem",
        border: "1px solid rgba(34, 211, 238, 0.24)",
        borderRadius: "0.4rem",
        background: "rgba(34, 211, 238, 0.07)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: "0.4rem", minWidth: 0 }}>
        <span style={{ color: "#cbd5e1", fontSize: "0.68rem", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {label}
        </span>
        <span style={{ color: "#67e8f9", fontSize: "0.68rem", fontWeight: 800 }}>
          {value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
          {unit}
        </span>
      </div>
      <div style={{ height: "0.32rem", borderRadius: "999px", background: "rgba(15, 23, 42, 0.8)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", borderRadius: "999px", background: "#22d3ee" }} />
      </div>
      {note ? <div style={{ color: "#94a3b8", fontSize: "0.62rem", lineHeight: 1.25 }}>{note}</div> : null}
    </div>
  );
}

function MetricCardWidget(props: Record<string, unknown>) {
  const label = readString(props.label, "Metric");
  const value = readString(props.value, String(readNumber(props.value, 0)));
  const note = readString(props.note);
  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        flexDirection: "column",
        justifyContent: "center",
        gap: "0.1rem",
        padding: "0.4rem",
        borderRadius: "0.45rem",
        border: "1px solid rgba(148, 163, 184, 0.25)",
        background: "rgba(30, 41, 59, 0.58)",
      }}
    >
      <span style={{ color: "#94a3b8", fontSize: "0.62rem", fontWeight: 700, textTransform: "none" }}>
        {label}
      </span>
      <strong style={{ color: "#f8fafc", fontSize: "0.96rem", lineHeight: 1.1 }}>{value}</strong>
      {note ? <span style={{ color: "#94a3b8", fontSize: "0.64rem", lineHeight: 1.25 }}>{note}</span> : null}
    </div>
  );
}

function MiniBarsWidget(props: Record<string, unknown>) {
  const title = readString(props.title);
  const items = readItems(props.items);
  return (
    <div
      style={{
        display: "grid",
        gap: "0.25rem",
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        alignContent: "start",
        padding: "0.35rem",
        borderRadius: "0.45rem",
        background: "rgba(15, 23, 42, 0.45)",
        overflow: "auto",
      }}
    >
      {title ? <strong style={{ color: "#cbd5e1", fontSize: "0.66rem" }}>{title}</strong> : null}
      {items.length === 0 ? (
        <span style={{ color: "#64748b", fontSize: "0.62rem" }}>No data</span>
      ) : (
        items.slice(0, 4).map((item, index) => {
          const label = readString(item.label, `Item ${index + 1}`);
          const value = readNumber(item.value, 0);
          const max = Math.max(1, readNumber(item.max, 10));
          const unit = readString(item.unit);
          const pct = Math.max(0, Math.min(100, (value / max) * 100));
          return (
            <div key={`${label}:${index}`} style={{ display: "grid", gap: "0.1rem", minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.35rem" }}>
                <span style={{ color: "#94a3b8", fontSize: "0.6rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {label}
                </span>
                <span style={{ color: "#cbd5e1", fontSize: "0.6rem" }}>
                  {value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                  {unit}
                </span>
              </div>
              <div style={{ height: "0.24rem", background: "rgba(51, 65, 85, 0.8)", borderRadius: "999px", overflow: "hidden" }}>
                <div style={{ width: `${pct}%`, height: "100%", background: "#a78bfa", borderRadius: "999px" }} />
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

function BadgeListWidget(props: Record<string, unknown>) {
  const items = readItems(props.items);
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignContent: "center",
        alignItems: "center",
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        gap: "0.18rem",
        overflow: "auto",
      }}
    >
      {items.slice(0, 5).map((item, index) => (
        <span
          key={`${readString(item.label, "Badge")}:${index}`}
          style={{
            border: "1px solid rgba(148, 163, 184, 0.28)",
            borderRadius: "999px",
            color: "#cbd5e1",
            background: "rgba(51, 65, 85, 0.62)",
            fontSize: "0.58rem",
            padding: "0.1rem 0.32rem",
          }}
        >
          {readString(item.label, "Badge")}
        </span>
      ))}
    </div>
  );
}

function entityCardWidget(rendererId: string): UserComponentImplementation {
  if (rendererId === "builtin-entity-card-file") {
    function BuiltinFileEntityCardWidget(props: Record<string, unknown>) {
      const session = useCenterSession();
      const data =
        props.data && typeof props.data === "object" && !Array.isArray(props.data)
          ? (props.data as Record<string, unknown>)
          : {};
      const fileName =
        typeof data.fileName === "string"
          ? data.fileName
          : typeof props.title === "string"
            ? props.title
            : "";
      const contentType = typeof data.contentType === "string" ? data.contentType : "";
      const size = typeof data.size === "number" && Number.isFinite(data.size) ? data.size : 0;
      const entityId = typeof props.entityId === "string" ? props.entityId : "";

      if (entityId.trim() !== "" && fileName.trim() !== "") {
        return (
          <WorkspaceEntity
            kind="file"
            fileId={entityId}
            fileName={fileName}
            contentType={contentType}
            size={size}
            isAuthReady={session.isAuthReady}
            isAuthenticated={session.isAuthenticated}
            iconScale={0.92}
            labelSize="0.78rem"
            metaSize="0.68rem"
            chipMaxWidth="100%"
            onOpen={() => {
              const path = typeof props.path === "string" ? props.path : "";
              if (!path || typeof window === "undefined") {
                return;
              }
              window.history.pushState({}, "", toWebAppPathname(path));
              window.dispatchEvent(new PopStateEvent("popstate"));
            }}
          />
        );
      }

      return (
        <WorkspaceEntityCardWidget
          {...(props as WorkspaceEntityCardWidgetProps)}
          rendererId={rendererId}
        />
      );
    }
    return BuiltinFileEntityCardWidget;
  }

  function BuiltinEntityCardWidget(props: Record<string, unknown>) {
    return (
      <WorkspaceEntityCardWidget
        {...(props as WorkspaceEntityCardWidgetProps)}
        rendererId={rendererId}
      />
    );
  }
  return BuiltinEntityCardWidget;
}

const BUILTIN_USER_COMPONENT_REGISTRY: Record<string, UserComponentImplementation> = {
  "chart-area": AreaChartWidget,
  "chart-bar": BarChartWidget,
  "chart-comparison": ComparisonChartWidget,
  "chart-correlation": CorrelationChartWidget,
  "chart-donut": DonutChartWidget,
  "chart-horizontal-bar": HorizontalBarChartWidget,
  "chart-line": LineChartWidget,
  "chart-pie": PieChartWidget,
  "chart-scatter": ScatterChartWidget,
  "chart-sparkline": SparklineWidget,
  "sleep-bar": MetricBarWidget,
  "metric-bar": MetricBarWidget,
  "metric-card": MetricCardWidget,
  "mini-bars": MiniBarsWidget,
  "badge-list": BadgeListWidget,
  "builtin-entity-card-agent": entityCardWidget("builtin-entity-card-agent"),
  "builtin-entity-card-chat": entityCardWidget("builtin-entity-card-chat"),
  "builtin-entity-card-document": entityCardWidget("builtin-entity-card-document"),
  "builtin-entity-card-file": entityCardWidget("builtin-entity-card-file"),
  "builtin-entity-card-asset": entityCardWidget("builtin-entity-card-asset"),
  "builtin-entity-card-query": entityCardWidget("builtin-entity-card-query"),
  "builtin-entity-card-request": entityCardWidget("builtin-entity-card-request"),
  "builtin-entity-card-widget": entityCardWidget("builtin-entity-card-widget"),
  "entity-card": entityCardWidget("builtin-entity-card"),
};

const USER_COMPONENT_REGISTRY: Record<string, UserComponentImplementation> = BUILTIN_USER_COMPONENT_REGISTRY;

export function getRegisteredUserComponentNames(): string[] {
  return Object.keys(USER_COMPONENT_REGISTRY).sort();
}

export function CenterWidget({ name, className, style, ...props }: UserComponentProps) {
  if (!isAppFeatureEnabled("widgets") && isWidgetLibraryComponentName(name)) {
    return null;
  }
  const ComponentImpl = USER_COMPONENT_REGISTRY[name];
  if (!ComponentImpl) {
    return (
      <div
        className={className}
        data-user-component-name={name}
        style={{
          border: "1px dashed rgba(148, 163, 184, 0.35)",
          borderRadius: "0.45rem",
          color: "#94a3b8",
          fontSize: "0.68rem",
          padding: "0.4rem",
          ...style,
        }}
      >
        Unknown component: {name}
      </div>
    );
  }
  const Impl = ComponentImpl;
  return (
    <WidgetRenderErrorBoundary name={name} className={className} style={style}>
      <div className={className} data-user-component-name={name} data-center-widget-name={name} style={style}>
        <Impl {...props} />
      </div>
    </WidgetRenderErrorBoundary>
  );
}

export const UserComponent = CenterWidget;
