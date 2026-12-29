import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyView } from '@components';
import { getString } from '@i18n/translations';
import type { ThemeColors } from '@theme/types';

const ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

interface PdfTextPageProps {
  fontSize: number;
  /** Undefined while the page is being read. */
  paragraphs?: string[];
  theme: ThemeColors;
}

const PdfTextPage = ({ fontSize, paragraphs, theme }: PdfTextPageProps) => {
  const { bottom, top } = useSafeAreaInsets();
  const isArabic = paragraphs?.some(line => ARABIC_REGEX.test(line));

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: top + 74, paddingBottom: bottom + 140 },
      ]}
    >
      {!paragraphs ? (
        <ActivityIndicator size="large" color={theme.primary} />
      ) : paragraphs.length === 0 ? (
        <EmptyView
          theme={theme}
          description={getString('pdfScreen.imageOnlyPage')}
        />
      ) : (
        paragraphs.map((line, index) => (
          <Text
            key={index}
            style={[
              styles.paragraph,
              isArabic ? styles.rtl : styles.ltr,
              {
                color: theme.onBackground,
                fontSize,
                lineHeight: Math.round(fontSize * 1.65),
              },
            ]}
          >
            {line}
          </Text>
        ))
      )}
    </ScrollView>
  );
};

export default PdfTextPage;

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  paragraph: { marginBottom: 14 },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
