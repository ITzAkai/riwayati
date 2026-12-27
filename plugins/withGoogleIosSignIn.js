const { IOSConfig, withInfoPlist } = require('@expo/config-plugins');

// Google returns to the app through the client ID written backwards
const withGoogleIosSignIn = config => {
  const clientId = process.env.GOOGLE_IOS_CLIENT_ID;
  if (!clientId) {
    return config;
  }
  const scheme = clientId.split('.').reverse().join('.');
  return withInfoPlist(config, config => {
    config.modResults = IOSConfig.Scheme.appendScheme(
      scheme,
      config.modResults,
    );
    return config;
  });
};

module.exports = withGoogleIosSignIn;
