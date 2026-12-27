# 高数刷题宝 1.0.0 发布说明与验证记录

- 应用名称：高数刷题宝
- applicationId：`com.qione.mathquiz`
- versionName：`1.0.0`
- versionCode：`1`
- 版本策略：当前未发现此前以 versionCode 1 对外发布的记录，保持 `1.0.0 / 1` 不变；如正式发布前已有同版本外发，请按“只升不降”递增 versionCode。

## 一、版本说明（可直接用于商店）

首个正式版本：提供本地题库刷题、章节练习、随机组卷、错题本/薄弱点练习/试卷错题复习、知识点总结与背诵、自建题、公式键盘、解答题自评、Word 导出、原生草稿纸、本地学习提醒、深色模式与键盘/读屏可访问性等基础功能。本版本关闭系统自动云备份，隐私说明可在应用内离线查看。

## 二、正式发布签名状态

当前机器**未提供正式 keystore**，因此最终产物为**未签名** release 包，不能上传应用商店或安装到设备：

| 产物 | 路径 | 大小 | 签名状态 |
| --- | --- | --- | --- |
| Release APK（最终产物） | `android/app/build/outputs/apk/release/app-release-unsigned.apk` | 1,564,914 字节（约 1.49 MB） | **未签名** |
| Release AAB（最终产物） | `android/app/build/outputs/bundle/release/app-release.aab` | 2,052,946 字节（约 1.96 MB） | **未签名** |

校验值：

- APK SHA-256：`7ADE41A363970B10DB2E54E8C2021F692CA741DD18338F70B8F28EC00CCF86DA`
- AAB SHA-256：`DF05CFD930421EBC4BF3D75B1D6626831C62067299BA1F28200FE8F6FF66B348`

验证结果：

- `apksigner verify`：`DOES NOT VERIFY`（符合未签名预期，未用 debug 签名冒充正式包）。
- `jarsigner -verify` AAB：jar 未签名（符合未签名预期）。
- `aapt2 dump badging`：`package: name='com.qione.mathquiz' versionCode='1' versionName='1.0.0'`；应用名资源为“高数刷题宝”；无 `application-debuggable`（release 的 `android:debuggable=false`）。
- 合并后 AndroidManifest：`android:allowBackup="false"`；权限为 `INTERNET`、`POST_NOTIFICATIONS`、`RECEIVE_BOOT_COMPLETED`、`WAKE_LOCK` 及 AndroidX 内部签名级权限 `com.qione.mathquiz.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`；`SCHEDULE_EXACT_ALARM` 已通过 `tools:node="remove"` 移除。
- 为验证可选签名配置路径，曾使用临时测试密钥（保存在仓库外 `D:\tmp`，非正式发布密钥）通过环境变量构建并验证：`apksigner verify` 显示 `Verifies`、`Verified using v2 scheme: true`；随后已删除临时密钥并重新构建上述未签名最终产物。
- 配置不完整保护已验证：仅提供不存在的 keystore 路径时 Gradle 直接失败并提示“Release 签名配置不完整：keystore 文件不存在…”，不会静默输出未签名或 debug 签名包。

## 三、实际运行的构建与测试

| 命令 | 结果 |
| --- | --- |
| `npm test` | 全部通过：115 项（原有 110 项 + 新增 5 项发布准备测试） |
| `npm run android:test` | `BUILD SUCCESSFUL`，`testDebugUnitTest` 通过 |
| `npm run cap:sync` | 成功，`www/` 与 `android/app/src/main/assets/public/` 已同步最新资源（含 `js/privacy-content.js`） |
| `npm run android:release` | `BUILD SUCCESSFUL`，同时生成 release APK 与 release AAB（最终未签名） |

## 四、真机/模拟器验证记录

### 已实测（Android 模拟器 Pixel_4，Android 版本以 AVD 为准）

由于最终 release 产物未签名无法安装，回归使用由同一份 release 未签名 APK 生成的**仅测试签名副本**（临时测试密钥，仓库外保存，测试后删除；不改变最终未签名产物），安装前先备份模拟器原有应用数据，测试后卸载测试包并恢复原应用与备份数据：

- 断网（飞行模式）冷启动：正常进入学习总览，离线题库 503 题可用。
- 刷题模式选择题：进入 → 选择选项 → 提交 → 查看答对/答错反馈与解析 → 下一题 → 退出确认。
- 填空题：打开公式键盘 → 插入 π → 关闭键盘 → 提交 → 查看判分反馈与更正入口。
- 解答题：提交并查看参考答案/解析 → 点击自评 8/10 成功。
- 自建题：题库管理新增一道选择题（四个选项、答案、解析）并保存，题库总数 503 → 504。
- Word 导出：试卷答题页点击“导出 Word”，toast 提示“已生成 Word，已打开分享面板”，系统分享面板显示 `.docx` 文件。
- 学习数据导出/清空/导入：导出 JSON 到分享面板（检查导出文件不含 `apiKey` 字段）；清空做题记录后做题 0、错题 0、题库 504 保留；通过系统文件选择器选择备份 JSON 导入，恢复为做题 3、错题 3、题库 504。
- 每日提醒：开启并保存提示“每日刷题提醒已开启，将在每天 20:00 提醒”；关闭并保存提示“每日刷题提醒已关闭”。
- 返回键：设置页按返回键回到学习总览；原生草稿纸按返回键关闭并返回原页面（未双重关闭）；原生草稿纸关闭后焦点回到草稿纸悬浮按钮。
- 切后台保存：试卷作答选中答案后按 Home 切后台并强制结束进程，重新进入“试卷”显示未完成草稿（已作答 1/21 题）并可继续作答。
- 原生草稿纸：手机宽度下全屏打开、选择红色画笔并绘制笔迹、返回键关闭；平板宽度（模拟 900×1200dp）下显示浮窗、拖动标题栏移动位置、拖动右下角手柄缩放，笔迹保留。
- 主题与键盘：切换深色模式成功；设置页使用 Tab 移动焦点、Enter 触发“开启自动下一题”成功；离线隐私说明弹窗可正常打开和关闭。
- 原有模拟器应用数据：测试前已备份并恢复原 debug 包及数据，恢复后启动显示原有题库 504、做题 3、错题 3；未触碰真实浏览器学习数据。

### 待用户或商店后台完成

- 提供正式 keystore 后重新运行 `npm run android:release`，用 `apksigner verify --print-certs` 与 `jarsigner -verify` 复核正式签名，并用正式签名包在真机做一次安装升级冒烟测试。
- 正式签名 APK/AAB 上传各应用商店后台；本步骤未提交任何应用商店或代替开发者接受法律条款。
- 真机上的通知权限弹窗、系统分享目标应用、不同厂商 ROM 的后台行为、TalkBack 读屏逐项验证。
- 隐私政策公开网址部署与各商店要求的截图尺寸/图标规格复核。
- 如商店要求，完成 APP 备案、软件著作权、开发者主体资质等材料。

## 五、隐私材料与 allowBackup 处理

- 隐私政策文稿：`docs/privacy-policy.md`（发布前需补充开发者名称、联系邮箱、生效日期、公开网址）。
- 应用内离线隐私说明：设置 → 关于 → “隐私说明与数据安全”（`js/privacy-content.js`，不依赖外链）。
- 数据安全与权限清单：`docs/data-safety.md`（含 Google Play Data Safety 填表参考与国内商店材料清单）。
- 上架资料：`docs/store-listing.md`；真实界面截图：`docs/screenshots/`。
- `allowBackup` 处理：采用保守方案，在 `android/app/src/main/AndroidManifest.xml` 设置 `android:allowBackup="false"`，第一版关闭系统自动云备份，避免本机 WebView 中的学习数据与 API Key 进入系统云备份，与隐私说明保持一致；已在合并后的 release Manifest 中确认生效。

## 六、发布前仍需用户本人提供的值/材料

1. 正式签名：keystore 文件路径、`storePassword`、`keyAlias`、`keyPassword`（可写入仓库外/根目录未提交的 `keystore.properties` 或通过环境变量提供；不要发送到聊天或提交到 Git）。
2. 隐私政策：开发者名称、联系邮箱、生效日期、隐私政策公开网址（替换文稿及应用内“待填写”）。
3. 商店资质：APP 备案号、软件著作权登记证书（如商店要求）、开发者主体资质、商店开发者账号。
4. Google Play（如使用）：正式签名 AAB、Play Console 的 Data Safety 表单填写与确认、App Signing/上传密钥、隐私政策网址、内容分级与目标受众信息。
5. 商店要求的最终图标/截图规格（当前截图来自真实应用界面，可按后台要求从真机重新截取）。

## 七、剩余风险

- 最终 release APK/AAB 为未签名状态，不能直接安装或上架；正式签名后需重新构建并复核。
- 模拟器回归使用的是同一 release 代码的临时测试签名副本，不等同于正式签名真机验证；正式密钥签名后的安装升级与商店审核仍需验证。
- 应用内与文档中的开发者名称、联系邮箱、生效日期、隐私政策网址、备案号、软著号均为“待填写”，对外发布前必须补齐，不能虚构。
- 隐私政策与 Data Safety 表单最终法律合规性需开发者本人核对并在商店后台确认。
