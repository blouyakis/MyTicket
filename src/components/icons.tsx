import Svg, { Circle, G, Line, Path, Polygon } from 'react-native-svg';

type IconProps = { color: string; size?: number };

function make(paths: string[]) {
  return function Icon({ color, size = 22 }: IconProps) {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {paths.map((d, i) => (
          <Path key={i} d={d} />
        ))}
      </Svg>
    );
  };
}

export const TicketIcon = make(['M6 3h9l3 3v15H6z', 'M9 10h6', 'M9 14h6', 'M9 18h4']);
export const WheelIcon = make([
  'M12 5a7 7 0 1 0 0 14a7 7 0 1 0 0-14z',
  'M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  'M12 1.5v20.5',
  'M1.5 12h21',
  'M4.6 4.6l14.8 14.8',
  'M19.4 4.6L4.6 19.4',
]);
export const SummaryIcon = make([
  'M8 3h8v3H8z',
  'M6 4.5H5V21h14V4.5h-1',
  'M8 11h8',
  'M8 15h8',
  'M8 19h5',
]);
export const CameraIcon = make([
  'M4 8h3l2-3h6l2 3h3v11H4z',
  'M12 16.5a3.5 3.5 0 1 0 0-7a3.5 3.5 0 1 0 0 7z',
]);
export const PlusIcon = make(['M12 5v14', 'M5 12h14']);
export const CloseIcon = make(['M6 6l12 12', 'M18 6L6 18']);
export const CopyIcon = make(['M9 9h11v11H9z', 'M5 15H4V4h11v1']);
export const DownloadIcon = make(['M12 4v11', 'M7 10l5 5l5-5', 'M5 20h14']);
export const SparkleIcon = make([
  'M10 3.5l1.6 4.4L16 9.5l-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6z',
  'M18 14v6',
  'M15 17h6',
]);
export const ChevronIcon = make(['M6 9l6 6l6-6']);

/** The magenta compass rose printed on every nautical chart. */
export function CompassRose({
  color,
  fill,
  size = 64,
}: {
  color: string;
  fill: string;
  size?: number;
}) {
  const ticks = [];
  for (let i = 0; i < 72; i++) {
    const a = (i * 5 * Math.PI) / 180;
    const r1 = i % 18 === 0 ? 39 : i % 2 ? 44 : 42;
    ticks.push(
      <Line
        key={i}
        x1={50 + r1 * Math.sin(a)}
        y1={50 - r1 * Math.cos(a)}
        x2={50 + 47 * Math.sin(a)}
        y2={50 - 47 * Math.cos(a)}
        stroke={color}
        strokeWidth={i % 18 === 0 ? 1.2 : 0.6}
      />,
    );
  }
  const pt = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return (50 + r * Math.sin(a)).toFixed(2) + ',' + (50 - r * Math.cos(a)).toFixed(2);
  };
  const star: [number, number, number][] = [
    [45, 24, 4],
    [135, 24, 4],
    [225, 24, 4],
    [315, 24, 4],
    [0, 36, 6],
    [90, 36, 6],
    [180, 36, 6],
    [270, 36, 6],
  ];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={47} fill="none" stroke={color} strokeWidth={0.8} />
      <Circle cx={50} cy={50} r={39} fill="none" stroke={color} strokeWidth={0.5} />
      <G>{ticks}</G>
      {star.map(([deg, len, w], i) => (
        <G key={i}>
          <Polygon points={`50,50 ${pt(deg, len)} ${pt(deg - 45, w)}`} fill={color} />
          <Polygon
            points={`50,50 ${pt(deg, len)} ${pt(deg + 45, w)}`}
            fill={fill}
            stroke={color}
            strokeWidth={0.8}
          />
        </G>
      ))}
      <Circle cx={50} cy={50} r={1.6} fill={color} />
    </Svg>
  );
}
