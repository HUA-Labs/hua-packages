import type { CSSProperties, ComponentProps, ReactNode } from "react";
import { Icon } from "../Icon";
import type { IconName } from "../../lib/icons";

type CardIconProps = {
  icon: ReactNode;
  frame: CSSProperties;
  glyph: Pick<
    ComponentProps<typeof Icon>,
    "dot" | "size" | "style" | "variant"
  >;
};

// Keep named icon resolution out of the raw-node StatsPanel entry.
export function CardIcon({ icon, frame, glyph }: CardIconProps) {
  return (
    icon && (
      <div style={frame}>
        {typeof icon === "string" ? (
          <Icon name={icon as IconName} {...glyph} />
        ) : (
          icon
        )}
      </div>
    )
  );
}

export function CardHeader({
  title,
  titleStyle,
  gap,
  icon,
  frame,
  glyph,
}: CardIconProps & {
  title: string;
  titleStyle: CSSProperties;
  gap?: CSSProperties["gap"];
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        marginBottom: "1rem",
        gap,
      }}
    >
      <CardIcon
        icon={icon}
        glyph={glyph}
        frame={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          ...frame,
        }}
      />
      {title && <span style={titleStyle}>{title}</span>}
    </div>
  );
}
