import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const www = path.join(root, 'www');
const entries = ['index.html', 'css', 'js'];
const required = [
  'index.html',
  'css/style.css',
  'css/history.css',
  'css/math-input.css',
  'css/scratchpad.css',
  'js/app.js',
  'js/ai-content.js',
  'js/a11y.js',
  'js/privacy-content.js',
  'js/storage-layer.js',
  'js/score-model.js',
  'js/question-model.js',
  'js/answer-normalize.js',
  'js/math-input.js',
  'js/math-render.js',
  'js/native-files.js',
  'js/reminders.js',
  'js/native-lifecycle.js',
  'js/scratchpad-native.js',
  'js/scratchpad.js',
  'js/history.js',
  'js/data-questions.js',
  'js/data-knowledge.js',
  'js/bank-migrate.js',
  'js/data-backup.js',
  'js/exam-draft.js',
  'js/exam-export.js'
];
const forbidden = ['tests', '.screenshots', 'node_modules', '.git', 'android', 'package.json', 'package-lock.json', 'capacitor.config.json'];

for (const entry of entries) {
  const src = path.join(root, entry);
  if (!fs.existsSync(src)) throw new Error('缺少网页源文件或目录：' + entry);
}

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
for (const entry of entries) {
  fs.cpSync(path.join(root, entry), path.join(www, entry), { recursive: true });
}

for (const rel of required) {
  if (!fs.existsSync(path.join(www, rel))) throw new Error('www 缺少必要资源：' + rel);
}
for (const rel of forbidden) {
  if (fs.existsSync(path.join(www, rel))) throw new Error('www 不应包含：' + rel);
}
// 页面只能引用本地相对资源，不能依赖 CDN 或远程脚本
const indexHtml = fs.readFileSync(path.join(www, 'index.html'), 'utf8');
for (const m of indexHtml.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const ref = m[1];
  if (/^(https?:)?\/\//i.test(ref)) throw new Error('index.html 不应引用远程资源：' + ref);
  if (/^(#|data:|javascript:)/i.test(ref)) continue;
  const clean = ref.split('?')[0].split('#')[0];
  if (!fs.existsSync(path.join(www, clean))) throw new Error('index.html 引用的本地资源不存在：' + ref);
}

const files = [];
function walk(dir, prefix = '') {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + ent.name : ent.name;
    if (ent.isDirectory()) walk(path.join(dir, ent.name), rel);
    else files.push(rel);
  }
}
walk(www);
console.log(`[build:web] 已生成 www：${files.length} 个文件（仅 index.html / css / js）`);
