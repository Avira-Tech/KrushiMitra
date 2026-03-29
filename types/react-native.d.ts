/// <reference types="react-native" />

import { ViewStyle, TextStyle } from 'react-native';

declare module 'react-native' {
  interface ViewStyle {
    shadowColor?: string;
    shadowOffset?: {
      width: number;
      height: number;
    };
    shadowOpacity?: number;
    shadowRadius?: number;
    shadowShouldRasterizeIOS?: boolean;
  }

  interface TextStyle {
    shadowColor?: string;
    shadowOffset?: {
      width: number;
      height: number;
    };
    shadowOpacity?: number;
    shadowRadius?: number;
  }
}
