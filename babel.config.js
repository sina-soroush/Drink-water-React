module.exports = function (api) {
  api.cache(true);
  // babel-preset-expo (SDK 54) adds the react-native-worklets plugin automatically.
  return { presets: ['babel-preset-expo'] };
};
