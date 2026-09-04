// Minimal setup for jest.config.min.js — avoids loading the heavy
// jest.setup.js (which mocks dozens of Expo/RN modules and is OOM-prone).
// Here we only define the global __DEV__ used by lib/logger.
global.__DEV__ = true;
