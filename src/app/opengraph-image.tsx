import { ImageResponse } from "next/og";

export const alt = "VERO LAB — Nós testamos. Você decide.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#060D1B", color: "#F1F5FF", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, letterSpacing: 6, fontWeight: 600 }}>
          <div style={{ width: 54, height: 54, borderRadius: 12, border: "3px solid #2563EB", display: "flex", alignItems: "center", justifyContent: "center", color: "#F1F5FF", fontSize: 30 }}>V</div>
          VERO <span style={{ color: "#60A5FA" }}>LAB</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 88, fontWeight: 700, letterSpacing: -3, lineHeight: 1.05 }}>Nós testamos.</div>
          <div style={{ fontSize: 88, fontWeight: 700, letterSpacing: -3, lineHeight: 1.05, color: "#60A5FA" }}>Você decide.</div>
          <div style={{ marginTop: 28, fontSize: 30, color: "#94A9C9" }}>Experimentos reais com inteligência artificial.</div>
        </div>
      </div>
    ),
    size,
  );
}
