import React, { useMemo } from "react";
import { Text as RNText } from "react-native";
import { dotText } from "@hua-labs/dot/native";
import type {
  StyleProp,
  TextProps as RNTextProps,
  TextStyle,
} from "react-native";
import { mergeStyles } from "./useDotMap";

export interface TextProps extends Omit<RNTextProps, "style"> {
  dot?: string;
  style?: StyleProp<TextStyle>;
}

const Text = React.forwardRef<RNText, TextProps>(
  ({ dot: dotProp, style, numberOfLines, ellipsizeMode, ...props }, ref) => {
    const resolved = useMemo(() => dotText(dotProp ?? ""), [dotProp]);
    const computedStyle = useMemo(
      () =>
        mergeStyles<TextStyle>(resolved.style as unknown as TextStyle, style),
      [resolved, style],
    );

    return (
      <RNText
        ref={ref}
        style={computedStyle}
        numberOfLines={numberOfLines ?? resolved.numberOfLines}
        ellipsizeMode={ellipsizeMode ?? resolved.ellipsizeMode}
        {...props}
      />
    );
  },
);
Text.displayName = "Text";

export { Text };
