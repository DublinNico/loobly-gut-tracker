/* global jest */
// Jest setup: the phone's safe area (status bar, gesture line) is 0 in tests.
// In the app, Expo Router wraps everything in the provider that measures it.
// The library ships this stand-in itself.
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
