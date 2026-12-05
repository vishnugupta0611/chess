import {useId} from "react";
const bodies: Record<string, string> = {
  p: "M18 35c5-4 7-10 7-16a7 7 0 1 1 14 0c0 6 2 12 7 16l-3 4H21z",
  r: "M17 10h7v6h5v-6h6v6h5v-6h7v16l-5 4 2 12H20l2-12-5-4z",
  n: "M17 41c2-6 6-10 13-15l-7 2-6-3 4-9 8-5 1-6 6 6 4-3c9 9 10 21 7 33z",
  b: "M18 40c6-4 8-7 9-10-8-4-7-10-2-16l7-9 5 6-7 10 3 2 7-9c6 7 6 13-3 17 1 4 4 6 9 9z",
  q: "M17 40l-6-22 12 9 1-17 8 15 8-15 1 17 12-9-6 22z",
  k: "M18 40c1-5 5-9 6-12-9-7-8-13-2-15 4-2 7 1 10 5 3-4 6-7 10-5 6 2 7 8-2 15 1 3 5 7 6 12z",
};
export function Piece({ kind, side }: { kind: string; side: string }) {
  const gradientId = useId().replace(/:/g, "");
  const light = side === "w",
    fill = light ? "#fff6d9" : "#252a26",
    stroke = light ? "#343a32" : "#151a17",
    detail = light ? "#807c62" : "#b2ba9c";
  return (
    <svg
      viewBox="0 0 64 60"
      className={`piece-art piece-${side}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0.9" y2="1">
        <stop offset="0" stopColor={light ? "#ffffff" : "#626a60"} />
        <stop offset=".48" stopColor={fill} />
        <stop offset="1" stopColor={light ? "#b9af92" : "#111612"} />
      </linearGradient></defs>
      <ellipse cx="32" cy="55" rx="20" ry="3" fill="#10150e" opacity=".28" />
      <g fill={`url(#${gradientId})`} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round">
        <path d={bodies[kind]} />
        {kind === "q" &&
          [12, 24, 40, 52].map((x, i) => (
            <circle key={x} cx={x} cy={i === 0 || i === 3 ? 16 : 9} r="2.6" />
          ))}
        {kind === "k" && <path d="M30 2h4v5h5v4h-5v6h-4v-6h-5V7h5z" />}
        <path d="M20 38h24l2 5-1 3 5 4v4H14v-4l5-4-1-3z" />
      </g>
      <path
        d="M21 43h22m-25 7h28"
        stroke={detail}
        strokeWidth="1.5"
        fill="none"
      />
      {kind === "n" && (
        <>
          <circle cx="29" cy="17" r="1.8" fill={detail} />
          <path d="M36 14q7 10 3 20" stroke={detail} fill="none" />
        </>
      )}
    </svg>
  );
}
