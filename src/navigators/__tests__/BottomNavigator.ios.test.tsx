import { NavigationContainer } from '@react-navigation/native';
import { render } from '@test-utils';

import BottomNavigator from '../BottomNavigator.ios';

const mockTabs = jest.fn();
const mockSettings = jest.fn(() => ({}));

jest.mock('@react-navigation/native', () =>
  jest.requireActual('@react-navigation/native'),
);
jest.mock('@screens/novel/NovelContext', () => ({}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-screens', () => ({
  ...jest.requireActual('react-native-screens'),
  Tabs: {
    Host: ({ children }: { children: React.ReactNode }) => children,
    Screen: (props: { children: React.ReactNode }) => {
      mockTabs(props);
      return props.children;
    },
  },
}));
jest.mock('@hooks/persisted', () => ({
  useAppSettings: () => mockSettings(),
  useFilteredInstalledPlugins: () => [{ hasUpdate: true }],
  useTheme: () => ({ primary: '#112233', error: '#ff0000', onError: '#fff' }),
}));
jest.mock('../../screens/library/LibraryScreen', () => () => null);
jest.mock('../../screens/updates/UpdatesScreen', () => () => null);
jest.mock('../../screens/history/HistoryScreen', () => () => null);
jest.mock('../../screens/browse/BrowseScreen', () => () => null);
jest.mock('../../screens/more/MoreScreen', () => () => null);

const getNativeTabs = () => {
  mockTabs.mockClear();
  render(
    <NavigationContainer>
      <BottomNavigator />
    </NavigationContainer>,
  );
  return new Map(
    mockTabs.mock.calls.map(([props]) => [
      props.screenKey.split('-')[0],
      {
        badge: props.badgeValue,
        icon: props.ios.icon?.name,
        selectedIcon: props.ios.selectedIcon?.name,
      },
    ]),
  );
};

it('gives Apple the five tabs with their symbols and the update badge', () => {
  const tabs = getNativeTabs();
  expect([...tabs.keys()]).toEqual([
    'Library',
    'Updates',
    'History',
    'Browse',
    'More',
  ]);
  expect(tabs.get('Browse')).toEqual({
    badge: '1',
    icon: 'safari',
    selectedIcon: 'safari.fill',
  });
});

it('leaves out the tabs hidden in settings', () => {
  mockSettings.mockReturnValue({
    showHistoryTab: false,
    showUpdatesTab: false,
  });
  expect([...getNativeTabs().keys()]).toEqual(['Library', 'Browse', 'More']);
});
