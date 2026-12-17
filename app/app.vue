<script setup lang="ts">
import {
  NConfigProvider,
  NDialogProvider,
  NMessageProvider,
  NNotificationProvider,
  dateZhCN,
  zhCN,
} from 'naive-ui'

const themeOverrides = {
  common: {
    primaryColor: '#d64b2a',
    primaryColorHover: '#bb4024',
    primaryColorPressed: '#9f361e',
    primaryColorSuppl: '#d64b2a',
    infoColor: '#6753a4',
    successColor: '#2d8a5d',
    warningColor: '#bd7a18',
    errorColor: '#c84036',
    textColorBase: '#171614',
    textColor1: '#171614',
    textColor2: '#45423c',
    textColor3: '#777269',
    borderColor: '#e4e0d7',
    dividerColor: '#e9e6de',
    bodyColor: '#f7f6f2',
    cardColor: '#ffffff',
    modalColor: '#ffffff',
    popoverColor: '#ffffff',
    tableColor: '#ffffff',
    inputColor: '#ffffff',
    borderRadius: '8px',
    borderRadiusSmall: '6px',
    fontFamily: "'Manrope Variable', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
    fontSize: '13px',
  },
  Button: {
    borderRadiusMedium: '8px',
    fontWeight: '650',
  },
  Input: {
    borderRadius: '8px',
  },
  Card: {
    borderRadius: '14px',
    borderColor: '#e4e0d7',
  },
  Modal: {
    borderRadius: '16px',
  },
  Drawer: {
    borderRadius: '0',
  },
  Tabs: {
    tabFontWeightActive: '700',
    barColor: '#d64b2a',
  },
}
</script>

<template>
  <n-config-provider :theme-overrides="themeOverrides" :locale="zhCN" :date-locale="dateZhCN">
    <n-message-provider placement="top">
      <n-dialog-provider>
        <n-notification-provider placement="bottom-right">
          <NuxtLayout>
            <NuxtPage />
          </NuxtLayout>
        </n-notification-provider>
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>
