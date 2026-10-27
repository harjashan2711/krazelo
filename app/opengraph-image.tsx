import { ImageResponse } from "next/og";

export const alt = "ScriptMatrix: one video, a week of posts";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Mirrors the landing hero: a glowing Source Strip with one bright playhead, then the promise.
const BARS = [22, 38, 64, 30, 78, 44, 92, 58, 36, 70, 48, 84, 40, 62, 28, 74, 52, 34, 66, 46, 80, 32, 56, 42];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "radial-gradient(60% 80% at 25% 20%, #2a3170 0%, #07080b 62%)",
          color: "#f3f4f7",
          padding: 72,
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>ScriptMatrix</div>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2, maxWidth: 1000 }}>
          One video. A week of posts.
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 8,
            height: 110,
            background: "#0b0d12",
            border: "1px solid #2a2f4d",
            borderRadius: 18,
            padding: "18px 24px",
          }}
        >
          {BARS.map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: 3,
                background: i === 6 ? "#f3f4f7" : i < 6 ? "#8795f5" : "#353b66",
              }}
            />
          ))}
        </div>
      </div>
    ),
    size
  );
}
