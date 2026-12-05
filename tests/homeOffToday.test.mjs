import assert from 'node:assert/strict';
import fs from 'node:fs';
const s = fs.readFileSync('src/pages/Home/HomePage.jsx', 'utf8');
// Ikkala qator (chegirma + tavsiya) birlashgan pool dan o'tadi — dam olish kuni taomlari u yerda filtrlanadi
assert.match(s, /\.filter\(\(d\) => !isDishOffToday\(d\)\)/);
// "Tavsiya qilamiz" davomi (stream) ham shu qoidani qabul qiladi
assert.match(s, /accept: \(d\) => [^\n]*!isDishOffToday\(d\)/);
assert.match(s, /import \{[^}]*isDishOffToday[^}]*\} from '@\/hooks\/useOpenStatus'/);
console.log("homeOffToday: HAMMASI O'TDI");
