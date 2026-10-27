import { ImageResponse } from "next/og";

export const alt = "ScriptMatrix: posts that trace back to the second you said them";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Mirrors the landing hero: the Source Strip with one cobalt playhead, then the promise.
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
          background: "#edefea",
          color: "#1a1c1b",
          padding: 72,
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>ScriptMatrix</div>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2, maxWidth: 1000 }}>
          Posts that trace back to the second you said them.
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 8,
            height: 110,
            background: "#0f1f26",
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
                background: i === 6 ? "#8ba2ff" : i < 6 ? "#8fa6ad" : "#3a5560",
              }}
            />
          ))}
        </div>
      </div>
    ),
    size
  );
}
