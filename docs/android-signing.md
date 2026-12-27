# Android 正式发布签名说明

当前仓库**不包含任何真实 keystore 或密码**。未配置签名时，`npm run android:release` 会构建**未签名** release APK/AAB，并明确提示未签名；它不会回退到 debug 签名，也不能上传应用商店或安装到设备。

## 一、准备正式 keystore

使用你自己的正式发布密钥（不要使用 debug.keystore，也不要把密码写进源码、Git 或聊天记录）。示例命令（由开发者本人在安全目录执行）：

```bash
keytool -genkeypair -v -keystore release-keystore.jks -alias mathquiz-release -keyalg RSA -keysize 2048 -validity 10000
```

请妥善备份 keystore 文件、alias 和两个密码；丢失后无法以同一签名更新应用。

## 二、配置签名（二选一）

### 方式 A：本机 keystore.properties（推荐）

复制模板：

```bash
cp keystore.properties.example keystore.properties
```

编辑仓库根目录的 `keystore.properties`（或 `android/keystore.properties`）：

```properties
storeFile=release-keystore.jks
storePassword=你的密钥库密码
keyAlias=mathquiz-release
keyPassword=你的密钥密码
```

- `storeFile` 为相对路径时，相对于 `keystore.properties` 所在目录；也可以填写绝对路径。
- 仓库根目录和 `android/` 目录的 `keystore.properties` 均受支持，优先读取仓库根目录文件。
- `keystore.properties`、`*.jks`、`*.keystore`、`*.p12`、`local.properties`、`.env` 已被 `.gitignore` 排除，**不要强制 add 或提交**。

### 方式 B：环境变量（适合 CI/本机临时构建）

```powershell
$env:ANDROID_KEYSTORE_PATH = 'D:\secure\release-keystore.jks'
$env:ANDROID_STORE_PASSWORD = '...'
$env:ANDROID_KEY_ALIAS = 'mathquiz-release'
$env:ANDROID_KEY_PASSWORD = '...'
npm run android:release
```

环境变量优先级高于 `keystore.properties`；环境变量中的相对 keystore 路径相对于仓库根目录解析。

## 三、构建与验证

```bash
npm run cap:sync
npm run android:release
```

输出位置：

- 已签名 APK：`android/app/build/outputs/apk/release/app-release.apk`
- 未签名 APK：`android/app/build/outputs/apk/release/app-release-unsigned.apk`
- AAB：`android/app/build/outputs/bundle/release/app-release.aab`（配置签名后为已签名包；未配置签名为未签名包）

使用 Android Build Tools 的 `apksigner` 验证 APK 签名（将 `36.0.0` 替换为本机 build-tools 版本）：

```powershell
& "$env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat" verify --verbose --print-certs android\app\build\outputs\apk\release\app-release.apk
```

验证 AAB：

```powershell
jarsigner -verify -verbose -certs android\app\build\outputs\bundle\release\app-release.aab
```

检查 applicationId、版本、应用名与 debuggable：

```powershell
& "$env:ANDROID_HOME\build-tools\36.0.0\aapt2.exe" dump badging android\app\build\outputs\apk\release\app-release.apk
```

确认输出中 `package: name='com.qione.mathquiz' versionCode='1' versionName='1.0.0'`、应用名“高数刷题宝”，且没有 `application-debuggable`。

## 四、防误用规则

- 只配置了部分签名项（如缺少密码、keystore 文件不存在）时，Gradle 构建会直接失败并列出缺失项，不会静默输出未签名包。
- 未配置任何签名项时，release 输出文件名带 `-unsigned`，脚本会提示未签名；不会使用 debug 签名冒充正式 release。
- 正式发布前请确认版本号：当前保持 `versionName 1.0.0`、`versionCode 1`；如已用该版本对外发布过，需要按“版本号只升不降”递增 `versionCode`（通常同时更新 `versionName`）。
