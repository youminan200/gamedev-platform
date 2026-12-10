import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, Platform } from 'react-native';
import { Theme } from '../theme';

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
}

export const NeumorphView: React.FC<Props> = ({ children, style, radius = 12 }) => {
  const flatStyle = (StyleSheet.flatten(style) || {}) as any;
  const {
    padding,
    paddingHorizontal,
    paddingVertical,
    paddingTop,
    paddingBottom,
    paddingLeft,
    paddingRight,
    alignItems,
    justifyContent,
    flexDirection,
    gap,
    backgroundColor,
    ...outerStyle
  } = flatStyle;

  const surfaceColor = backgroundColor || Theme.colors.surface;
  const boxRadius = Math.min(radius, 14);

  const innerContentStyle: ViewStyle = {
    borderRadius: Math.max(0, boxRadius - 2),
    backgroundColor: surfaceColor,
    ...(padding !== undefined ? { padding } : {}),
    ...(paddingHorizontal !== undefined ? { paddingHorizontal } : {}),
    ...(paddingVertical !== undefined ? { paddingVertical } : {}),
    ...(paddingTop !== undefined ? { paddingTop } : {}),
    ...(paddingBottom !== undefined ? { paddingBottom } : {}),
    ...(paddingLeft !== undefined ? { paddingLeft } : {}),
    ...(paddingRight !== undefined ? { paddingRight } : {}),
    ...(alignItems !== undefined ? { alignItems } : {}),
    ...(justifyContent !== undefined ? { justifyContent } : {}),
    ...(flexDirection !== undefined ? { flexDirection } : {}),
    ...(gap !== undefined ? { gap } : {}),
  };

  const webBevelStyle = Platform.OS === 'web'
    ? ({
        boxShadow: Theme.isDark
          ? '-4px -4px 12px rgba(255, 255, 255, 0.03), 8px 8px 20px rgba(0, 0, 0, 0.58)'
          : '0 4px 16px rgba(15, 23, 42, 0.08)',
      } as any)
    : {};

  return (
    <View
      style={[
        styles.forgeCard,
        {
          borderRadius: boxRadius,
          borderColor: Theme.colors.border,
          shadowColor: Theme.colors.shadowDark,
          shadowOpacity: Theme.isDark ? 0.45 : 0.12,
          backgroundColor: surfaceColor,
        },
        webBevelStyle,
        outerStyle,
      ]}
    >
      <View style={[styles.content, innerContentStyle]}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  forgeCard: {
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
  },
  content: {
    overflow: 'hidden',
  },
});
