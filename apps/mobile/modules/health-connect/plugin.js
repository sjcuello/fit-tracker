// Health Connect needs the app's own activity to answer two intents (change health-connect-workouts): the privacy
// policy (ACTION_SHOW_PERMISSIONS_RATIONALE) and, on Android 14+, the permission usage alias. Pattern from
// react-native-health-connect's Expo plugin (MIT, docs/third-party.md).
const { withAndroidManifest } = require('expo/config-plugins');

const RATIONALE = 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';
const ALIAS = 'ViewPermissionUsageActivity';

module.exports = function withHealthConnect(config) {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application[0];
    const main = application.activity.find((a) => a.$['android:name'] === '.MainActivity');
    main['intent-filter'] = main['intent-filter'] ?? [];
    if (!main['intent-filter'].some((f) => f.action?.some((a) => a.$['android:name'] === RATIONALE)))
      main['intent-filter'].push({ action: [{ $: { 'android:name': RATIONALE } }] });
    application['activity-alias'] = (application['activity-alias'] ?? []).filter((a) => a.$['android:name'] !== ALIAS);
    application['activity-alias'].push({
      $: {
        'android:name': ALIAS,
        'android:exported': 'true',
        'android:targetActivity': '.MainActivity',
        'android:permission': 'android.permission.START_VIEW_PERMISSION_USAGE',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.intent.action.VIEW_PERMISSION_USAGE' } }],
          category: [{ $: { 'android:name': 'android.intent.category.HEALTH_PERMISSIONS' } }],
        },
      ],
    });
    return mod;
  });
};
