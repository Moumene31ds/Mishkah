import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import {
  GlassContainer,
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from 'expo-glass-effect';

export function checkOfficialLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  intensity?: number;
  borderColor?: string;
  tintColor?: string;
  glassStyle?: 'regular' | 'clear';
  interactive?: boolean;
  borderRadius?: number;
}

/**
 * Official Apple iOS 26+ Liquid Glass surface powered by `expo-glass-effect` (`GlassView`).
 * Falls back gracefully to `expo-blur` (`BlurView`) on iOS < 26, Android, and Web.
 * Note: Never apply `opacity: 0` on a `GlassView` or its parents per Expo docs.
 */
export function GlassCard({
  children,
  style,
  contentStyle,
  intensity = 38,
  borderColor = 'rgba(255, 255, 255, 0.22)',
  tintColor = 'rgba(10, 16, 32, 0.32)',
  glassStyle = 'regular',
  interactive = false,
  borderRadius = 24,
}: GlassCardProps) {
  const useNativeGlass = checkOfficialLiquidGlass();

  if (useNativeGlass) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        isInteractive={interactive}
        tintColor={tintColor}
        style={[
          styles.outer,
          styles.nativeRim,
          { borderRadius, borderColor },
          style,
        ]}
      >
        <View style={[styles.overlay, contentStyle]}>{children}</View>
      </GlassView>
    );
  }

  return (
    <View style={[styles.outer, { borderRadius, borderColor }, style]}>
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[styles.overlay, { backgroundColor: tintColor }, contentStyle]}>
        {children}
      </View>
    </View>
  );
}

interface GlassPillContainerProps {
  children: React.ReactNode;
  spacing?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Official `GlassContainer` wrapper that lets adjacent/overlapping `GlassCard` / `GlassView`
 * elements dynamically merge and morph with authentic iOS Liquid Glass physics.
 */
export function GlassPillContainer({
  children,
  spacing = 10,
  style,
}: GlassPillContainerProps) {
  if (checkOfficialLiquidGlass()) {
    return (
      <GlassContainer spacing={spacing} style={style}>
        {children}
      </GlassContainer>
    );
  }
  return <View style={style}>{children}</View>;
}

const styles = StyleSheet.create({
  outer: {
    borderWidth: 0.75,
    overflow: 'hidden',
  },
  nativeRim: {
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  overlay: {
    padding: 16,
  },
});
