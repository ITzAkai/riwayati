import React, { memo, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  type TextInputInstance,
} from 'react-native';

import IconButtonV2 from '../IconButtonV2/IconButtonV2';
import { ThemeColors } from '../../theme/types';
import Menu from '../Menu';
import { MaterialDesignIconName } from '@type/icon';
import { getString } from '@i18n/translations';
import { LiquidGlassBackground } from '../../../modules/native-glass';

export interface RightIcon {
  accessibilityLabel?: string;
  iconName: MaterialDesignIconName;
  color?: string;
  onPress: () => void;
}

interface MenuButton {
  title: string;
  onPress: () => void;
}

interface SearcbarProps {
  searchText: string;
  placeholder: string;
  onChangeText?: (text: string) => void;
  onSubmitEditing?: () => void;
  leftIcon: MaterialDesignIconName;
  rightIcons?: readonly RightIcon[];
  menuButtons?: MenuButton[];
  handleBackAction?: () => void;
  clearSearchbar: () => void;
  onLeftIconPress?: () => void;
  theme: ThemeColors;
}

const Searchbar: React.FC<SearcbarProps> = ({
  searchText,
  placeholder,
  onChangeText,
  onSubmitEditing,
  leftIcon,
  rightIcons,
  menuButtons,
  handleBackAction,
  clearSearchbar,
  onLeftIconPress,
  theme,
}) => {
  const searchbarRef = useRef<TextInputInstance>(null);
  const focusSearchbar = () => searchbarRef.current?.focus();
  const [extraMenu, showExtraMenu] = useState(false);

  const glassBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : 'rgba(0, 0, 0, 0.05)';
  const glassBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(0, 0, 0, 0.08)';
  const menuBg = theme.isDark ? '#1C1C20' : '#FFFFFF';

  return (
    <View
      style={[
        styles.searchbarContainer,
        {
          borderColor: glassBorder,
        },
      ]}
    >
      <LiquidGlassBackground
        cornerRadius={24}
        isDark={theme.isDark}
        interactive={true}
      />
      <IconButtonV2
        accessibilityLabel={
          handleBackAction
            ? getString('common.back')
            : getString('common.search')
        }
        name={handleBackAction ? 'arrow-left' : leftIcon}
        color={theme.onSurface}
        onPress={handleBackAction ?? onLeftIconPress ?? focusSearchbar}
        theme={theme}
      />

      <TextInput
        accessibilityLabel={placeholder}
        ref={searchbarRef}
        style={[styles.textInput, { color: theme.onSurface }]}
        placeholder={placeholder}
        placeholderTextColor={theme.onSurfaceVariant}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        value={searchText}
      />
      {searchText !== '' ? (
        <IconButtonV2
          accessibilityLabel={getString('common.clear')}
          name="close"
          color={theme.onSurface}
          onPress={clearSearchbar}
          theme={theme}
        />
      ) : null}
      {rightIcons?.map((icon, index) => (
        <IconButtonV2
          accessibilityLabel={icon.accessibilityLabel}
          key={index}
          name={icon.iconName}
          color={icon.color || theme.onSurface}
          onPress={icon.onPress}
          theme={theme}
        />
      ))}
      {menuButtons?.length ? (
        <Menu
          visible={extraMenu}
          onDismiss={() => showExtraMenu(false)}
          anchor={
            <IconButtonV2
              accessibilityLabel={getString('common.moreOptions')}
              name="dots-vertical"
              color={theme.onSurface}
              onPress={() => showExtraMenu(true)}
              theme={theme}
            />
          }
          contentStyle={[
            styles.menuContent,
            {
              backgroundColor: menuBg,
              borderColor: glassBorder,
            },
          ]}
        >
          {menuButtons?.map((button, index) => (
            <Menu.Item
              key={index}
              title={button.title}
              style={{ backgroundColor: menuBg }}
              titleStyle={{
                color: theme.onSurface,
              }}
              onPress={() => {
                showExtraMenu(false);
                setTimeout(() => {
                  button.onPress();
                }, 0);
              }}
            />
          ))}
        </Menu>
      ) : null}
    </View>
  );
};

export default memo(Searchbar);

const styles = StyleSheet.create({
  menuContent: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
  },
  searchbarContainer: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    marginBottom: 10,
    marginHorizontal: 16,
    marginTop: 8,
    minHeight: 48,
    overflow: 'hidden',
    paddingHorizontal: 6,
    zIndex: 1,
  },
  textInput: {
    alignSelf: 'stretch',
    flex: 1,
    fontSize: 16,
    paddingHorizontal: 8,
  },
});
