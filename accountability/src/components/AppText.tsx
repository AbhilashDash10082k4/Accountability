import {
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from "react-native";

const DEFAULT_FONT = "Lato";

/** App-wide default Text — renders Lato. Override per-element via className/style. */
export function AppText({ style, ...props }: TextProps) {
  return <RNText {...props} style={[{ fontFamily: DEFAULT_FONT }, style]} />;
}

/** App-wide default TextInput — renders Lato. Override per-element via className/style. */
export function AppTextInput({ style, ...props }: TextInputProps) {
  return (
    <RNTextInput {...props} style={[{ fontFamily: DEFAULT_FONT }, style]} />
  );
}
