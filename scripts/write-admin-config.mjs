// Writes the admin app's Capacitor settings from the customer app's, changing only
// the name and the start page (/admin). Run after "npx cap sync android".
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const source = "android/app/src/main/assets/capacitor.config.json";
const target = "android/app/src/admin/assets/capacitor.config.json";

const config = JSON.parse(readFileSync(source, "utf8"));
config.appId = "com.amman.gifts.admin";
config.appName = "Amman Admin";
config.server = { ...config.server, url: `${config.server.url.replace(/\/+$/, "")}/admin` };

mkdirSync("android/app/src/admin/assets", { recursive: true });
writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`);
console.log(`Admin app config written: ${config.server.url}`);
