// Web uses localStorage in ApiClient. Metro resolves preferences.native.ts on device.
export const readPreference = (_key: string): string | null => null;
export const writePreference = (_key: string, _value: string | null): void => {};
