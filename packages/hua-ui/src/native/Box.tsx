import React, { useMemo } from "react";
import { View } from "react-native";
import type { StyleProp, ViewProps, ViewStyle } from "react-native";
import { resolveDot, mergeStyles } from "./useDotMap";

export interface BoxProps extends Omit<ViewProps, "style"> {
  dot?: string;
  style?: StyleProp<ViewStyle>;
}

const Box = React.forwardRef<View, BoxProps>(
  ({ dot: dotProp, style, ...props }, ref) => {
    const computedStyle = useMemo(
      () =>
        mergeStyles<ViewStyle>(
          resolveDot(dotProp) as unknown as ViewStyle,
          style,
        ),
      [dotProp, style],
    );

    return <View ref={ref} style={computedStyle} {...props} />;
  },
);
Box.displayName = "Box";

export { Box };
