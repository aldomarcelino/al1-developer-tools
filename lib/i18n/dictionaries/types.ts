export interface Dictionary {
  common: {
    back: string;
    cancel: string;
    closeDialog: string;
    on: string;
    off: string;
    clear: string;
    confirm: string;
  };
  settings: {
    title: string;
    subtitle: string;
    languageLabel: string;
    languageDescription: string;
    languageAutoNote: string;
    themeLabel: string;
    themeDescription: string;
    themeLight: string;
    themeDark: string;
    themeSystem: string;
    recentFilesLabel: string;
    recentFilesDescription: string;
    keepCopiesLabel: string;
    keepCopiesDescription: string;
    recentToolsLabel: string;
    recentToolsDescription: string;
    clearToolHistory: string;
    localDataLabel: string;
    localDataDescriptionPrefix: string;
    localDataPrivacyLink: string;
    eraseAllData: string;
    supportLabel: string;
    supportDescription: string;
    buyCoffee: string;
    notices: {
      recentFilesCleared: string;
      toolHistoryCleared: string;
      allDataErased: string;
      languageUpdated: string;
    };
    confirmDialogs: {
      clearToolsEyebrow: string;
      clearToolsTitle: string;
      clearToolsBody: string;
      clearToolsConfirm: string;
      eraseAllEyebrow: string;
      eraseAllTitle: string;
      eraseAllBody: string;
      eraseAllConfirm: string;
    };
  };
}
