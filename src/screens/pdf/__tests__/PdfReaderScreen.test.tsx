import '@components/__tests__/mocks';
import { fireEvent, render, screen, waitFor } from '@test-utils';
import { useTtsSession } from '@screens/reader/hooks/useTtsSession';
import { loadPdfParagraphs } from '@services/pdf/pdfText';

import PdfReaderScreen from '../PdfReaderScreen';

jest.mock('@plugins/pluginManager', () => ({}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@hooks/persisted/usePdfBooks', () => {
  const books = [
    { id: 'b1', title: 'Book', uri: 'b1.pdf', pageCount: 4, lastPage: 0 },
  ];
  const updateProgress = jest.fn();
  return { usePdfBooks: () => ({ books, updateProgress }) };
});
jest.mock('@services/pdf/pdfFiles', () => ({
  pdfFileExists: () => true,
  resolvePdfUri: (uri: string) => uri,
}));
jest.mock('@services/pdf/pdfText', () => ({ loadPdfParagraphs: jest.fn() }));
jest.mock('@screens/reader/hooks/useTtsSession', () => ({
  useTtsSession: jest.fn(),
}));
jest.mock('../../../../modules/native-pdf', () => ({
  NativePdfView: () => null,
}));

it('listens to a page and goes on to the next page that has text', async () => {
  const pages = [['one'], [], ['three'], ['four']];
  jest
    .mocked(loadPdfParagraphs)
    .mockImplementation(async (_, page) => pages[page]);
  const session = { command: jest.fn(), error: null, loadAndPlay: jest.fn() };
  const setState = (state: string) =>
    jest.mocked(useTtsSession).mockReturnValue({ ...session, state } as never);
  const element = (
    <PdfReaderScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{ params: { bookId: 'b1' } } as never}
    />
  );

  setState('idle');
  const { rerender } = render(element);
  fireEvent.press(screen.getByText('pdfScreen.textMode'));
  await screen.findByText('one');
  fireEvent.press(screen.getByLabelText('pdfScreen.listen'));
  await waitFor(() => expect(session.loadAndPlay).toHaveBeenCalledTimes(1));
  expect(session.loadAndPlay.mock.calls[0][0]).toEqual(['one']);

  setState('loading');
  rerender(
    <PdfReaderScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{ params: { bookId: 'b1' } } as never}
    />,
  );
  await waitFor(() => expect(session.loadAndPlay).toHaveBeenCalledTimes(2));
  expect(session.loadAndPlay.mock.calls[1][0]).toEqual(['three']);
  expect(session.loadAndPlay.mock.calls[1][4]).toBe(true);
  await screen.findByText('three');
  // Each page is read once, also when it was read ahead.
  expect(loadPdfParagraphs).toHaveBeenCalledTimes(4);
});
