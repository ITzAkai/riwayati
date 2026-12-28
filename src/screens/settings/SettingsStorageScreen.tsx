import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Appbar, List, SafeAreaView } from '@components';
import { useTheme } from '@hooks/persisted';
import { showToast } from '@utils/showToast';
import { StorageSettingsScreenProps } from '@navigators/types';
import * as FileSystem from 'expo-file-system';
import NativeFile from '@modules/native-file';

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0.00 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const getDirSize = async (dirPath?: string | null): Promise<number> => {
  if (!dirPath) return 0;
  const uri = dirPath.startsWith('file://') ? dirPath : `file://${dirPath}`;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return 0;
    if (!info.isDirectory) return info.size ?? 0;
    const entries = await FileSystem.readDirectoryAsync(uri);
    let total = 0;
    for (const entry of entries) {
      total += await getDirSize(`${uri.replace(/\/$/, '')}/${entry}`);
    }
    return total;
  } catch {
    return 0;
  }
};

const SettingsStorageScreen = ({ navigation }: StorageSettingsScreenProps) => {
  const theme = useTheme();
  const [cacheBytes, setCacheBytes] = useState(0);
  const [downloadsBytes, setDownloadsBytes] = useState(0);
  const [backupsBytes, setBackupsBytes] = useState(0);
  const [freeBytes, setFreeBytes] = useState(0);
  const [totalDiskBytes, setTotalDiskBytes] = useState(0);
  const [clearing, setClearing] = useState(false);

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.isDark ? '#141416' : theme.surface,
      borderColor: theme.isDark
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(0, 0, 0, 0.06)',
    },
  ];

  const loadSizes = useCallback(async () => {
    try {
      const free = await FileSystem.getFreeDiskStorageAsync();
      const total = await FileSystem.getTotalDiskCapacityAsync();
      setFreeBytes(free);
      setTotalDiskBytes(total);
    } catch {
      // ignore
    }

    const docRoot =
      NativeFile?.DocumentDirectoryPath ||
      NativeFile?.ExternalDirectoryPath ||
      FileSystem.documentDirectory;
    const cacheDir = FileSystem.cacheDirectory;

    const [cache, downloads, backups] = await Promise.all([
      getDirSize(cacheDir),
      getDirSize(docRoot ? `${docRoot}/Novels` : null),
      getDirSize(docRoot ? `${docRoot}/Backups` : null),
    ]);
    setCacheBytes(cache);
    setDownloadsBytes(downloads);
    setBackupsBytes(backups);
  }, []);

  useEffect(() => {
    loadSizes();
  }, [loadSizes]);

  const handleClearCache = async () => {
    setClearing(true);
    try {
      await Image.clearDiskCache();
      await Image.clearMemoryCache();
      showToast('Cache cleared');
      await loadSizes();
    } catch {
      showToast('Failed to clear cache');
    } finally {
      setClearing(false);
    }
  };

  const appTotal = cacheBytes + downloadsBytes + backupsBytes;
  const usedOther = Math.max(0, totalDiskBytes - freeBytes - appTotal);
  const barTotal = Math.max(1, totalDiskBytes || appTotal + 1);
  const appFlex = Math.max(0.015, appTotal / barTotal);
  const otherFlex = Math.max(0, usedOther / barTotal);
  const freeFlex = Math.max(0, freeBytes / barTotal);

  return (
    <SafeAreaView excludeTop>
      <Appbar
        mode="small"
        title="Storage"
        handleGoBack={navigation.goBack}
        theme={theme}
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.summary}>
          <View style={styles.bar}>
            <View
              style={[
                styles.barSeg,
                { flex: appFlex, backgroundColor: '#34C759' },
              ]}
            />
            <View
              style={[
                styles.barSeg,
                { flex: otherFlex, backgroundColor: '#FFBE0B' },
              ]}
            />
            <View
              style={[
                styles.barSeg,
                { flex: freeFlex, backgroundColor: 'rgba(255,255,255,0.85)' },
              ]}
            />
          </View>
          <View style={styles.legendRow}>
            <Text style={[styles.legendText, { color: theme.onSurfaceVariant }]}>
              ● Riwayati Data
            </Text>
            <Text style={[styles.legendText, { color: theme.onSurfaceVariant }]}>
              ● Other Apps
            </Text>
            <Text style={[styles.legendText, { color: theme.onSurfaceVariant }]}>
              ● Free ({formatBytes(freeBytes)})
            </Text>
          </View>
          <Text style={[styles.totalLabel, { color: theme.onSurfaceVariant }]}>
            Riwayati Data
          </Text>
          <Text style={[styles.totalValue, { color: theme.onSurface }]}>
            {formatBytes(appTotal)}
          </Text>
        </View>

        <View style={cardStyle}>
          <View style={styles.rowHeader}>
            <View>
              <Text style={[styles.cardTitle, { color: theme.onSurface }]}>
                Cache
              </Text>
              <Text style={[styles.cardSize, { color: theme.onSurface }]}>
                {formatBytes(cacheBytes)}
              </Text>
            </View>
            <Pressable
              disabled={clearing}
              onPress={handleClearCache}
              style={[
                styles.primaryPill,
                {
                  backgroundColor: theme.primary,
                  opacity: clearing ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.primaryPillText, { color: theme.onPrimary }]}>
                {clearing ? 'Clearing...' : 'Clear Cache'}
              </Text>
            </Pressable>
          </View>
          <Text style={[styles.cardDesc, { color: theme.onSurfaceVariant }]}>
            Temporary cover and image data. Clearing this will not affect your
            library or downloads.
          </Text>
        </View>

        <View style={cardStyle}>
          <View style={styles.rowHeader}>
            <View>
              <Text style={[styles.cardTitle, { color: theme.onSurface }]}>
                Downloads
              </Text>
              <Text style={[styles.cardSize, { color: theme.onSurface }]}>
                {formatBytes(downloadsBytes)}
              </Text>
            </View>
            <Pressable
              onPress={() => navigation.navigate('Downloads')}
              style={[
                styles.outlinePill,
                { borderColor: theme.outline },
              ]}
            >
              <Text style={[styles.outlinePillText, { color: theme.primary }]}>
                Manage
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={cardStyle}>
          <View style={styles.rowHeader}>
            <View>
              <Text style={[styles.cardTitle, { color: theme.onSurface }]}>
                Backups
              </Text>
              <Text style={[styles.cardSize, { color: theme.onSurface }]}>
                {formatBytes(backupsBytes)}
              </Text>
            </View>
            <Pressable
              onPress={() => navigation.navigate('BackupSettings')}
              style={[
                styles.outlinePill,
                { borderColor: theme.outline },
              ]}
            >
              <Text style={[styles.outlinePillText, { color: theme.primary }]}>
                Manage
              </Text>
            </Pressable>
          </View>
        </View>

        <List.InfoItem
          title="Essential databases, preferences, and installed plugins are kept safe and are never deleted by Clear Cache."
          theme={theme}
          style={styles.infoPad}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

export default SettingsStorageScreen;

const styles = StyleSheet.create({
  bar: {
    borderRadius: 6,
    flexDirection: 'row',
    height: 12,
    overflow: 'hidden',
    width: '100%',
  },
  barSeg: {
    height: '100%',
  },
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginBottom: 14,
    marginHorizontal: 16,
    padding: 16,
  },
  cardDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 10,
  },
  cardSize: {
    fontSize: 22,
    fontWeight: '600',
    marginTop: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  infoPad: {
    marginHorizontal: 16,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  legendText: {
    fontSize: 12,
  },
  outlinePill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  outlinePillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  primaryPill: {
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  primaryPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  summary: {
    marginBottom: 20,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 18,
  },
  totalValue: {
    fontSize: 34,
    fontWeight: '700',
    marginTop: 2,
  },
});
