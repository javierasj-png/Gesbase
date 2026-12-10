// Fecha de actualización de la app, fijada al compilar (vite.config.ts)
export const APP_BUILD_DATE: string = typeof __APP_BUILD_DATE__ !== 'undefined' ? __APP_BUILD_DATE__ : '';
export const APP_COMMIT: string = typeof __APP_COMMIT__ !== 'undefined' ? __APP_COMMIT__ : '';
export const APP_VERSION_LABEL = APP_BUILD_DATE
  ? `Versión ${APP_BUILD_DATE}${APP_COMMIT ? ` · ${APP_COMMIT}` : ''}`
  : 'Versión de desarrollo';
