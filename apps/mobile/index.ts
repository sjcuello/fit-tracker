import { registerRootComponent } from 'expo';

import Root from './Root';
// Defines the periodic task before anything else: Android may load the bundle only to run it.
import './background';

// registerRootComponent calls AppRegistry.registerComponent('main', () => Root);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(Root);
