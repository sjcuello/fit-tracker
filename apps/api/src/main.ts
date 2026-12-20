import { createApp } from './bootstrap.ts';
import { loadConfig } from './config.ts';

const config = loadConfig();
const app = await createApp(config);
await app.listen(config.PORT, config.HOST);
console.log(`API listening on ${await app.getUrl()} (docs at /docs)`);
