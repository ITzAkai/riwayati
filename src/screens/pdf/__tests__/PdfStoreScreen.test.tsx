import '@components/__tests__/mocks';
import { fireEvent, render, screen, waitFor } from '@test-utils';
import { downloadPdfBook } from '@services/pdf/pdfFiles';

import PdfStoreScreen from '../PdfStoreScreen';

jest.mock('@plugins/pluginManager', () => ({}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@hooks', () => ({
  useSearch: () => ({ searchText: '', clearSearchbar: jest.fn() }),
}));
// The real list needs a native layout before it renders rows.
jest.mock('@components/NovelList', () => {
  const { FlatList } = require('react-native');
  return FlatList;
});
jest.mock('@components/NovelCover', () => {
  const { Text } = require('react-native');
  return ({
    item,
    onPress,
  }: {
    item: { name: string };
    onPress: () => void;
  }) => <Text onPress={onPress}>{item.name}</Text>;
});
jest.mock(
  '@screens/browse/loadingAnimation/SourceScreenSkeletonLoading',
  () => () => null,
);
jest.mock('@services/pdf/pdfFiles', () => ({
  deletePdfFile: jest.fn(),
  downloadPdfBook: jest.fn(),
}));

const book = { id: 'b1', title: 'First book', summary: 'About it' };

it('lists store books, downloads one and opens it in the reader', async () => {
  globalThis.fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, json: async () => [book, null, {}] });
  jest.mocked(downloadPdfBook).mockResolvedValue({
    id: '1_b1',
    catalogId: 'b1',
    title: 'First book',
    uri: 'file:///pdfs/b1.pdf',
    pageCount: 3,
    lastPage: 0,
    updatedAt: 1,
  });
  const navigate = jest.fn();
  render(
    <PdfStoreScreen
      navigation={{ navigate, goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );

  fireEvent.press(await screen.findByText('First book'));
  fireEvent.press(await screen.findByText('pdfScreen.download'));
  await waitFor(() => expect(downloadPdfBook).toHaveBeenCalledTimes(1));
  fireEvent.press(await screen.findByText('pdfScreen.read'));
  expect(navigate).toHaveBeenCalledWith('PdfReader', { bookId: '1_b1' });
});

it('filters the store by the chosen genre', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [
      { id: 'g1', title: 'A novel', genres: ['رواية'] },
      { id: 'g2', title: 'Some poems', genres: ['شعر'] },
    ],
  });
  render(
    <PdfStoreScreen
      navigation={{ navigate: jest.fn(), goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );

  fireEvent.press(await screen.findByText('شعر'));
  expect(screen.queryByText('A novel')).toBeNull();
  expect(screen.getByText('Some poems')).toBeTruthy();
  fireEvent.press(screen.getByText('شعر'));
  expect(screen.getByText('A novel')).toBeTruthy();
});
