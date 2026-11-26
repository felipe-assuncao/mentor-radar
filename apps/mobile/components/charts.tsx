import { useState } from "react";
import { Text, useColorScheme, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";

/**
 * Gráficos leves desenhados com react-native-svg (sem dependências nativas pesadas).
 * Cores espelham a paleta do app web.
 */
function palette(dark: boolean) {
  return {
    primary: dark ? "#5cc4b8" : "#158078",
    text: dark ? "#a0aaba" : "#657084",
    grid: dark ? "#2e3643" : "#e2e7ec",
    empty: dark ? "#262d39" : "#f0f3f6",
  };
}

export function ScoreLineChart({
  points,
  target,
}: {
  points: { label: string; value: number }[];
  target: number | null;
}) {
  const dark = useColorScheme() === "dark";
  const colors = palette(dark);
  const [width, setWidth] = useState(0);
  const height = 180;
  const pad = { top: 16, right: 12, bottom: 24, left: 36 };

  if (points.length === 0) {
    return (
      <Text className="py-6 text-center text-sm text-muted-foreground">
        Registre um simulado para ver a evolução.
      </Text>
    );
  }

  const values = points.map((p) => p.value).concat(target ? [target] : []);
  const min = Math.floor((Math.min(...values) - 30) / 50) * 50;
  const max = Math.ceil((Math.max(...values) + 30) / 50) * 50;
  const x = (i: number) =>
    pad.left +
    (points.length === 1 ? 0 : (i / (points.length - 1)) * (width - pad.left - pad.right));
  const y = (v: number) =>
    pad.top + (1 - (v - min) / (max - min)) * (height - pad.top - pad.bottom);
  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(" ");
  const ticks = [min, (min + max) / 2, max];

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Evolução da média: de ${points[0]?.value} para ${points.at(-1)?.value}`}
    >
      {width > 0 ? (
        <Svg width={width} height={height}>
          {ticks.map((t) => (
            <Line
              key={t}
              x1={pad.left}
              x2={width - pad.right}
              y1={y(t)}
              y2={y(t)}
              stroke={colors.grid}
              strokeDasharray="3 3"
            />
          ))}
          {ticks.map((t) => (
            <SvgText key={`l-${t}`} x={4} y={y(t) + 4} fontSize={10} fill={colors.text}>
              {Math.round(t)}
            </SvgText>
          ))}
          {target ? (
            <>
              <Line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(target)}
                y2={y(target)}
                stroke={colors.primary}
                strokeDasharray="6 4"
              />
              <SvgText
                x={width - pad.right - 56}
                y={y(target) - 4}
                fontSize={10}
                fill={colors.primary}
              >
                {`Meta ${target}`}
              </SvgText>
            </>
          ) : null}
          <Path d={path} stroke={colors.primary} strokeWidth={3} fill="none" />
          {points.map((p, i) => (
            <Circle key={p.label + i} cx={x(i)} cy={y(p.value)} r={3.5} fill={colors.primary} />
          ))}
          <SvgText x={pad.left} y={height - 6} fontSize={10} fill={colors.text}>
            {points[0]?.label}
          </SvgText>
          <SvgText x={width - pad.right - 40} y={height - 6} fontSize={10} fill={colors.text}>
            {points.at(-1)?.label}
          </SvgText>
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
    </View>
  );
}

export function ConsistencyHeatmap({ data }: { data: { date: string; minutes: number }[] }) {
  const dark = useColorScheme() === "dark";
  const colors = palette(dark);
  const [width, setWidth] = useState(0);
  const recent = data.slice(-63); // 9 semanas
  const first = recent[0] ? new Date(`${recent[0].date}T12:00:00Z`).getUTCDay() : 1;
  const offset = (first + 6) % 7;
  const cells = [...Array<null>(offset).fill(null), ...recent];
  const weeks = Math.ceil(cells.length / 7);
  const gap = 4;
  const size = width > 0 ? Math.min(22, (width - gap * (weeks - 1)) / weeks) : 0;
  const opacity = (m: number) => (m <= 0 ? 0 : m < 90 ? 0.3 : m < 180 ? 0.5 : m < 300 ? 0.75 : 1);
  const active = recent.filter((d) => d.minutes > 0).length;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} className="gap-2">
      {size > 0 ? (
        <Svg
          width={weeks * (size + gap)}
          height={7 * (size + gap)}
          accessibilityLabel={`${active} dias com estudo nas últimas 9 semanas`}
        >
          {cells.map((cell, i) =>
            cell ? (
              <Rect
                key={cell.date}
                x={Math.floor(i / 7) * (size + gap)}
                y={(i % 7) * (size + gap)}
                width={size}
                height={size}
                rx={4}
                fill={cell.minutes > 0 ? colors.primary : colors.empty}
                fillOpacity={cell.minutes > 0 ? opacity(cell.minutes) : 1}
              />
            ) : null,
          )}
        </Svg>
      ) : null}
      <Text className="text-xs text-muted-foreground">
        {active} de {recent.length} dias com estudo
      </Text>
    </View>
  );
}
