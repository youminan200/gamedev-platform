import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, Platform } from 'react-native';
import { Theme } from '../theme';

interface Props {
  beforeUrl: string;
  afterUrl: string;
  height?: number;
}

export const BeforeAfterSlider: React.FC<Props> = ({ beforeUrl, afterUrl, height = 270 }) => {
  const [ratio, setRatio] = useState<number>(50);
  const [boxWidth, setBoxWidth] = useState<number>(640);
  const [dragging, setDragging] = useState<boolean>(false);

  const updateRatioFromEvent = (e: any) => {
    if (boxWidth <= 0) return;
    const rect = e?.currentTarget?.getBoundingClientRect?.();
    const clientX = e?.clientX ?? e?.nativeEvent?.pageX;
    if (rect && typeof clientX === 'number') {
      const pct = Math.max(2, Math.min(98, Math.round(((clientX - rect.left) / rect.width) * 100)));
      setRatio(pct);
    } else if (typeof e?.nativeEvent?.locationX === 'number') {
      const pct = Math.max(2, Math.min(98, Math.round((e.nativeEvent.locationX / boxWidth) * 100)));
      setRatio(pct);
    }
  };

  const webPointerHandlers: any =
    Platform.OS === 'web'
      ? {
          onMouseDown: (e: any) => {
            setDragging(true);
            updateRatioFromEvent(e);
          },
          onMouseMove: (e: any) => {
            if (dragging) updateRatioFromEvent(e);
          },
          onMouseUp: () => setDragging(false),
          onMouseLeave: () => setDragging(false),
          onClick: updateRatioFromEvent,
        }
      : {};

  return (
    <View
      style={{
        marginBottom: 16,
        backgroundColor: Theme.isDark ? '#0B0F16' : '#0F172A',
        borderWidth: 1.5,
        borderColor: '#00E5FF',
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 12,
          paddingVertical: 7,
          backgroundColor: '#0B0F16',
          borderBottomWidth: 1,
          borderBottomColor: '#273244',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#00E5FF', fontFamily: 'monospace' }}>
          🪞 BEFORE / AFTER 비교 슬라이더 ({ratio}%)
        </Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {[0, 25, 50, 75, 100].map((preset) => (
            <TouchableOpacity
              key={preset}
              onPress={() => setRatio(preset)}
              style={{
                paddingHorizontal: 7,
                paddingVertical: 2.5,
                borderRadius: 4,
                borderWidth: 1,
                borderColor: ratio === preset ? '#00E5FF' : '#334155',
                backgroundColor: ratio === preset ? 'rgba(0, 229, 255, 0.2)' : '#161C26',
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: '800', color: ratio === preset ? '#00E5FF' : '#CBD5E1', fontFamily: 'monospace' }}>
                {preset === 0 ? 'AFTER' : preset === 100 ? 'BEFORE' : `${preset}%`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View
        onLayout={(ev) => {
          const w = ev.nativeEvent.layout.width;
          if (w > 0) setBoxWidth(w);
        }}
        {...webPointerHandlers}
        style={{
          width: '100%',
          height,
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: '#070A0F',
          ...(Platform.OS === 'web' ? ({ cursor: 'ew-resize', userSelect: 'none' } as any) : {}),
        }}
      >
        {/* Base Layer: AFTER (최신 빌드) */}
        <Image source={{ uri: afterUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />

        {/* Clipped Layer: BEFORE (초기 프로토타입) */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            bottom: 0,
            width: `${ratio}%` as any,
            overflow: 'hidden',
          }}
        >
          <Image
            source={{ uri: beforeUrl }}
            style={{ width: boxWidth, height: '100%' }}
            resizeMode="cover"
          />
        </View>

        {/* Vertical Neon Divider + Handle */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${ratio}%` as any,
            width: 2,
            marginLeft: -1,
            backgroundColor: '#00E5FF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: '#0B0F16',
              borderWidth: 2,
              borderColor: '#00E5FF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#00E5FF' }}>◀▶</Text>
          </View>
        </View>

        {/* Labels */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            backgroundColor: 'rgba(11, 15, 22, 0.85)',
            borderWidth: 1,
            borderColor: '#F59E0B',
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 5,
          }}
        >
          <Text style={{ fontSize: 10, fontWeight: '900', color: '#FBBF24', fontFamily: 'monospace' }}>BEFORE</Text>
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            backgroundColor: 'rgba(11, 15, 22, 0.85)',
            borderWidth: 1,
            borderColor: '#22C55E',
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 5,
          }}
        >
          <Text style={{ fontSize: 10, fontWeight: '900', color: '#4ADE80', fontFamily: 'monospace' }}>AFTER (최신)</Text>
        </View>
      </View>
    </View>
  );
};
