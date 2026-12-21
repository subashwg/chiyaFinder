import { TeaGlassSvg } from "./AdminIcons";

export function AdminIcon() {
  return (
    <span className="cf-header-icon">
      <TeaGlassSvg width={16} height={16} />
    </span>
  );
}

export function AdminLogo() {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 44,
          height: 44,
          borderRadius: 4,
          background: "#f4a300",
          color: "#14304f",
          border: "2px solid #14304f",
          flexShrink: 0,
        }}
      >
        <TeaGlassSvg width={26} height={26} />
      </span>
      <span style={{ textAlign: "left" }}>
        <span
          style={{
            display: "block",
            fontFamily: "var(--cf-font-display)",
            fontSize: 26,
            lineHeight: 1.05,
            color: "var(--cf-ink)",
          }}
        >
          ChiyaFinder
        </span>
        <span style={{ display: "block", fontSize: 13, color: "var(--cf-ink-soft)", fontWeight: 600 }}>
          Admin
        </span>
      </span>
    </div>
  );
}
