import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Theme } from '../theme';
import { ApiClient } from '../api/ApiClient';

interface Props {
  username: string;
  compact?: boolean;
}

export const DevStreakHeatmap: React.FC<Props> = ({ username, compact = false }) => {
  const [data, setData] = useState<{
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
    totalContributions: number;
    days: Array<{ date: string; count: number }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    ApiClient.getUserStreak(username)
      .then((res) => {
        if (alive && res) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [username]);

  const getCellColor = (count: number) => {
    if (count <= 0) return Theme.isDark ? '#18202C' : '#E2E8F0';
    if (count === 1) return '#0E7490';
    if (count === 2) return '#06B6D4';
    return '#22C55E';
  };

  if (loading) {
    return (
      <View style={{ padding: 12, alignItems: 'center' }}>
        <ActivityIndicator size="small" color="#00E5FF" />
      </View>
    );
  }

  if (!data) return null;

  // Group 84 days into 12 week columns x 7 day rows
  const weeks: Array<Array<{ date: string; count: number }>> = [];
  for (let i = 0; i < data.days.length; i += 7) {
    weeks.push(data.days.slice(i, i + 7));
  }

  return (
    <View
      style={{
        backgroundColor: Theme.isDark ? '#0D131F' : '#F8FAFC',
        borderWidth: 1,
        borderColor: Theme.colors.border,
        borderRadius: 10,
        padding: compact ? 10 : 14,
        marginBottom: compact ? 12 : 16,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <Text style={{ fontSize: compact ? 12 : 13.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
          🟩 DEV_STREAK // 실시간 개발 잔디 (12주)
        </Text>
        <View
          style={{
            backgroundColor: data.currentStreak > 0 ? 'rgba(249, 115, 22, 0.18)' : Theme.colors.pillBg,
            borderWidth: 1,
            borderColor: data.currentStreak > 0 ? '#F97316' : Theme.colors.border,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 6,
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '900', color: data.currentStreak > 0 ? '#FB923C' : Theme.colors.textLight, fontFamily: 'monospace' }}>
            {data.currentStreak > 0 ? `🔥 ${data.currentStreak}일 연속 개발 중` : '💤 오늘 첫 기록 남기기'}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: compact ? 4 : 6, justifyContent: 'space-between' }}>
        {weeks.map((week, wIdx) => (
          <View key={wIdx} style={{ flex: 1, gap: compact ? 3 : 4 }}>
            {week.map((day) => (
              <View
                key={day.date}
                style={{
                  aspectRatio: 1,
                  width: '100%',
                  maxWidth: compact ? 16 : 22,
                  borderRadius: 3,
                  backgroundColor: getCellColor(day.count),
                }}
              />
            ))}
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Text style={{ fontSize: 11, color: Theme.colors.textLight, fontFamily: 'monospace' }}>
          활동일 {data.totalActiveDays}일 • 누적 기여 {data.totalContributions}건 • 최장 {data.longestStreak}일
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ fontSize: 10, color: Theme.colors.textLight }}>적음</Text>
          {[0, 1, 2, 3].map((lvl) => (
            <View
              key={lvl}
              style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: getCellColor(lvl) }}
            />
          ))}
          <Text style={{ fontSize: 10, color: Theme.colors.textLight }}>많음</Text>
        </View>
      </View>
    </View>
  );
};
