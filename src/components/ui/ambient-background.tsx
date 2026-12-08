import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AmbientCanvasTokens } from '@/constants/design-tokens';
import { usePlanner } from '@/store/planner-context';

export function AmbientBackground() {
  const { colorScheme } = usePlanner();
  const tokens = AmbientCanvasTokens[colorScheme];

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: tokens.base }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 840">
        <Defs>
          <RadialGradient id="orbA" cx="18%" cy="12%" r="55%">
            <Stop offset="0%" stopColor={tokens.orbA} stopOpacity={tokens.orbAOpacity} />
            <Stop offset="100%" stopColor={tokens.orbA} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="orbB" cx="88%" cy="32%" r="52%">
            <Stop offset="0%" stopColor={tokens.orbB} stopOpacity={tokens.orbBOpacity} />
            <Stop offset="100%" stopColor={tokens.orbB} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="orbC" cx="28%" cy="84%" r="56%">
            <Stop offset="0%" stopColor={tokens.orbC} stopOpacity={tokens.orbCOpacity} />
            <Stop offset="100%" stopColor={tokens.orbC} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width="400" height="840" fill="url(#orbA)" />
        <Rect x="0" y="0" width="400" height="840" fill="url(#orbB)" />
        <Rect x="0" y="0" width="400" height="840" fill="url(#orbC)" />
      </Svg>
    </View>
  );
}
