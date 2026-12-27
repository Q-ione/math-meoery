# 高数刷题宝

浙江专升本高等数学刷题应用。网页端为零依赖静态站点，Android 端通过 Capacitor 将同一套本地网页资源装入应用。

## 网页开发与测试

- 网页唯一源文件位于仓库根目录：`index.html`、`css/`、`js/`。
- 运行全部测试：

```bash
node --test tests/*.test.js
# 或
npm test
```

## Android Capacitor 底座

- Capacitor 版本：`@capacitor/core`、`@capacitor/cli`、`@capacitor/android` 均为 `9.2.1`。
- 应用信息：应用名 `高数刷题宝`，appId / applicationId `com.qione.mathquiz`，versionName `1.0.0`，versionCode `1`。
- 环境要求：Node.js 20+（本项目使用 Node 24 验证）、JDK 21、Android SDK Platform 37 / Build Tools 36。构建前设置 `JAVA_HOME`、`ANDROID_HOME`（或 `ANDROID_SDK_ROOT`）。
- 网页资源拷贝：`scripts/build-web.mjs` 只把 `index.html`、`css/`、`js/` 复制到生成目录 `www/`，并检查必要脚本、禁止目录和远程资源引用。`www/` 是生成产物，已加入 `.gitignore`，不要直接编辑 `www/`。

常用命令：

```bash
npm install
npm run build:web       # 重新生成 www
npm run cap:sync        # 先 build:web，再 cap sync android（不会同步旧页面）
npm run android:debug   # cap:sync 后构建 debug APK
npm run android:release # cap:sync 后构建 release APK 与 AAB（可选正式签名）
```

- debug APK 输出：`android/app/build/outputs/apk/debug/app-debug.apk`
- release APK 输出：`android/app/build/outputs/apk/release/app-release.apk`（已配置正式签名）或 `app-release-unsigned.apk`（未配置签名，不能发布）
- release AAB 输出：`android/app/build/outputs/bundle/release/app-release.aab`
- 正式签名配置见 `docs/android-signing.md` 与 `keystore.properties.example`；未配置签名时不会回退 debug 签名。
- Android 图标与启动页由 `scripts/generate-android-assets.ps1` 使用项目靛蓝配色和 `∫` 品牌符号生成，资源全部打包在 APK 内，不依赖远程地址。

### 发布与隐私材料

- 隐私政策：`docs/privacy-policy.md`（应用内“设置 → 关于 → 隐私说明与数据安全”可离线查看）
- 数据安全与权限清单：`docs/data-safety.md`
- 上架资料与截图：`docs/store-listing.md`、`docs/screenshots/`
- Release 说明与验证记录：`docs/release-notes.md`
- Android 签名说明：`docs/android-signing.md`、`keystore.properties.example`
- Android Manifest 已设置 `android:allowBackup="false"`，关闭系统自动云备份，避免学习数据与 API Key 进入云备份。

### 本地来源与学习数据

Capacitor 不配置 `server.url`，应用首次启动直接从安装包内本地资源加载，可离线使用。Android WebView 使用新的本地 origin，首次安装不会自动拥有旧浏览器（例如电脑浏览器 `http://127.0.0.1` 或 `file://`）中的 `localStorage` / `IndexedDB` 学习数据。

如需迁移学习记录：

1. 在旧浏览器打开网页，进入 **设置 → 导出学习数据**，保存 JSON 备份。
2. 在 Android 应用进入 **我的 → 设置 → 导入学习数据**，选择或粘贴该 JSON 备份。
3. 导入会校验格式与版本，失败时自动回滚；备份不包含 API Key，原有备份格式和导入逻辑保持不变。

### 构建验证说明

- 修改网页后先运行 `npm run cap:sync`（或直接 `npm run android:debug`），确保 `www/` 和 Android 内置资源都是最新版本。
- `android/` 中只提交工程源码、Gradle 配置和图标/启动页资源；`android/.gradle/`、`android/build/`、`android/app/build/`、`android/app/src/main/assets/public/`、`local.properties`、keystore 等生成或本机文件已忽略。
