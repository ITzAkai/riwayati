import React from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  requireNativeModule,
  requireNativeViewManager,
} from 'expo-modules-core';

export interface PdfInfo {
  pageCount: number;
  title: string;
}

export interface PdfPageChangeEvent {
  nativeEvent: {
    page: number;
    totalPages: number;
  };
}

/** A line read from the picture of a page. Places go from 0 to 1, from the bottom left. */
export interface RecognizedLine {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface NativePdfViewProps {
  uri: string;
  initialPage?: number;
  targetPage?: number;
  darkMode?: boolean;
  onPageChange?: (event: PdfPageChangeEvent) => void;
  style?: StyleProp<ViewStyle>;
}

interface NativePdfModuleType {
  getInfo(uri: string): Promise<PdfInfo>;
  getPageText(uri: string, pageIndex: number): Promise<string>;
  recognizePageText(uri: string, pageIndex: number): Promise<RecognizedLine[]>;
}

let NativePdfModuleImpl: NativePdfModuleType | null = null;
let NativePdfViewImpl: React.ComponentType<NativePdfViewProps> | null = null;

if (Platform.OS === 'ios') {
  try {
    NativePdfModuleImpl = requireNativeModule(
      'NativePdfModule',
    ) as NativePdfModuleType;
  } catch {
    NativePdfModuleImpl = null;
  }
  try {
    NativePdfViewImpl = requireNativeViewManager(
      'NativePdfModule',
    ) as React.ComponentType<NativePdfViewProps>;
  } catch {
    NativePdfViewImpl = null;
  }
}

export const isNativePdfAvailable = Boolean(
  NativePdfModuleImpl && NativePdfViewImpl,
);

export async function getPdfInfo(uri: string): Promise<PdfInfo> {
  if (!NativePdfModuleImpl) {
    throw new Error('Native PDFKit is only available on iOS.');
  }
  return NativePdfModuleImpl.getInfo(uri);
}

export async function getPdfPageText(
  uri: string,
  pageIndex: number,
): Promise<string> {
  if (!NativePdfModuleImpl) {
    return '';
  }
  return NativePdfModuleImpl.getPageText(uri, pageIndex);
}

/** Reads the page from its picture, for pages without usable text. */
export async function recognizePdfPageText(
  uri: string,
  pageIndex: number,
): Promise<RecognizedLine[]> {
  if (!NativePdfModuleImpl) {
    return [];
  }
  return NativePdfModuleImpl.recognizePageText(uri, pageIndex);
}

export function NativePdfView(props: NativePdfViewProps) {
  if (!NativePdfViewImpl) {
    return (
      <View style={[styles.fallback, props.style]}>
        <Text style={styles.fallbackText}>
          PDF viewer is only available on iOS.
        </Text>
      </View>
    );
  }
  return <NativePdfViewImpl {...props} />;
}

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fallbackText: {
    color: '#999',
    fontSize: 15,
    textAlign: 'center',
  },
});
