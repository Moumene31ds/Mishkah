import React from 'react';
import { NativeTabs } from 'expo-router/native-tabs';

/**
 * Official Expo SDK 58 `NativeTabs` — renders Apple's native `UITabBarController`
 * with authentic iOS 26+ Liquid Glass blur, dynamic scroll-edge translucency,
 * SF Symbols, and native tap-to-scroll-to-top.
 */
export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor="#fde68a"
      iconColor={{
        default: 'rgba(226, 232, 240, 0.65)',
        selected: '#fde68a',
      }}
      minimizeBehavior="onScrollDown"
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>الرئيسية</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="quran">
        <NativeTabs.Trigger.Label>المصحف</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.closed.fill" md="menu_book" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="qibla">
        <NativeTabs.Trigger.Label>القبلة</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="safari.fill" md="explore" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="athkar">
        <NativeTabs.Trigger.Label>الأذكار</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="tools">
        <NativeTabs.Trigger.Label>الأدوات</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="slider.horizontal.3" md="tune" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
