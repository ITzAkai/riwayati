import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import {
  LegendList,
  type LegendListProps,
  type LegendListRenderItemProps,
} from '@legendapp/list/react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NovelItem } from '@plugins/types';
import { NovelInfo } from '../database/types';
import { DisplayModes } from '@screens/library/constants/constants';
import {
  NovelCoverLayoutProvider,
  useNovelCoverLayoutValue,
} from './NovelCoverLayoutContext';

export type NovelListRenderItem = (
  info: LegendListRenderItemProps<NovelInfo | NovelItem>,
) => React.ReactNode;

export type NovelListDataItem = (NovelInfo | NovelItem) & {
  completeRow?: number;
};

interface NovelListProps extends Omit<
  LegendListProps<NovelInfo | NovelItem>,
  'data'
> {
  inSource?: boolean;
  data: NovelListDataItem[];
}

export const novelListKeyExtractor = (item: NovelInfo | NovelItem) =>
  'pluginId' in item ? `${item.pluginId}:${item.path}` : item.path;

export const extendNovelList = (
  data: NovelListDataItem[],
  inSource: boolean | undefined,
  numColumns: number,
) => {
  if (!data.length || !inSource) {
    return data;
  }

  const remainder = numColumns - (data.length % numColumns);
  const extension: NovelListDataItem[] = [];

  if (remainder !== 0 && remainder !== numColumns) {
    for (let index = 0; index < remainder; index += 1) {
      extension.push({
        id: undefined,
        cover: '',
        name: '',
        path: `__loading-filler-${index}`,
        completeRow: 1,
      });
    }
  }

  return [...data, ...extension];
};

const NovelList: React.FC<NovelListProps> = props => {
  const layout = useNovelCoverLayoutValue();
  const { bottom } = useSafeAreaInsets();
  const { displayMode, numColumns } = layout;
  const isListView = displayMode === DisplayModes.List;
  const { data, inSource, recycleItems = false, ...listProps } = props;

  const extendedNovelList = useMemo(
    () => extendNovelList(data, inSource, numColumns),
    [data, inSource, numColumns],
  );

  return (
    <NovelCoverLayoutProvider value={layout}>
      <LegendList
        contentContainerStyle={[
          !isListView && styles.listView,
          styles.flatListCont,
          // The inset includes the tab bar on tab screens.
          { paddingBottom: Math.max(56, bottom + 16) },
        ]}
        numColumns={numColumns}
        key={numColumns}
        keyExtractor={novelListKeyExtractor}
        estimatedItemSize={layout.coverHeight}
        {...listProps}
        data={extendedNovelList}
        recycleItems={recycleItems}
      />
    </NovelCoverLayoutProvider>
  );
};

export default NovelList;

const styles = StyleSheet.create({
  flatListCont: {
    flexGrow: 1,
  },
  listView: {
    paddingHorizontal: 4,
  },
});
