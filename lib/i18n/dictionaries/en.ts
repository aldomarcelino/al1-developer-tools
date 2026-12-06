import type { Dictionary } from "./types";

export const en: Dictionary = {
  common: {
    back: "Back",
    cancel: "Cancel",
    closeDialog: "Close dialog",
    on: "On",
    off: "Off",
    clear: "Clear",
    confirm: "Confirm",
  },
  settings: {
    title: "Settings",
    subtitle:
      "Everything here is stored in this browser only. Nothing is synced or sent anywhere.",
    languageLabel: "Language",
    languageDescription:
      "Choose your interface language. Defaults to your detected location on first visit, with Indonesian as fallback.",
    languageAutoNote: "Auto-detected from your location/browser.",
    themeLabel: "Theme",
    themeDescription:
      "Light is the default. Dark keeps the same bold borders and colors. System follows your device.",
    themeLight: "Light",
    themeDark: "Dark",
    themeSystem: "System",
    recentFilesLabel: "Recent Files",
    recentFilesDescription:
      "Remember the names, sizes and small thumbnails of files you open so they appear on the dashboard and in Recent.",
    keepCopiesLabel: "Keep Copies of Recent Files",
    keepCopiesDescription:
      "Store a copy of each recent file (up to 25 MB) so it reopens in one click. Off by default.",
    recentToolsLabel: "Recently Used Tools",
    recentToolsDescription:
      "The list of tools you opened, used to order search results and the dashboard.",
    clearToolHistory: "Clear tool history",
    localDataLabel: "Local Data",
    localDataDescriptionPrefix:
      "stored by this app in this browser. Includes saved notes, calculator history, and preferences.",
    localDataPrivacyLink: "How your data is handled →",
    eraseAllData: "Erase all local data",
    supportLabel: "Support",
    supportDescription:
      "is free, with no accounts. If it saves you time, you can buy me a coffee.",
    buyCoffee: "Buy me a coffee",
    notices: {
      recentFilesCleared: "Recent files cleared.",
      toolHistoryCleared: "Tool history cleared.",
      allDataErased: "All local browser data erased.",
      languageUpdated: "Language updated to English.",
    },
    confirmDialogs: {
      clearToolsEyebrow: "Tool history",
      clearToolsTitle: "Clear tool history?",
      clearToolsBody:
        "This will clear your recently used tools list used to order search results and the dashboard. Your saved files and preferences will not be affected.",
      clearToolsConfirm: "Clear tool history",
      eraseAllEyebrow: "Local data",
      eraseAllTitle: "Erase all local data?",
      eraseAllBody:
        "This will permanently remove your saved notes, calculator history, recently used tools, and preferences from this browser. This action cannot be undone.",
      eraseAllConfirm: "Erase all data",
    },
  },
};
