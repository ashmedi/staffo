// Extends app.json. google-services.json is not in the repository: EAS builds get it from the
// GOOGLE_SERVICES_JSON file variable (its value is the path of the file), local builds use the
// copy in the project root.
export default ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
