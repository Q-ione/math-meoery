/* ============================================================
 * 应用内离线隐私说明与数据安全清单（与 docs/privacy-policy.md、docs/data-safety.md 保持一致）
 * - 不依赖任何外链或远程资源
 * - 开发者名称、联系邮箱、生效日期、公开网址等待发布前由开发者补充，不虚构
 * ============================================================ */
(function (root) {
  'use strict';

  const PLACEHOLDER = '待填写';
  const TITLE = '隐私说明与数据安全';
  const HTML = `
    <div class="privacy-meta">
      <p><strong>应用：</strong>高数刷题宝（Android 包名 com.qione.mathquiz，版本 1.0.0 / 1）</p>
      <p><strong>开发者：</strong>${PLACEHOLDER}　<strong>联系邮箱：</strong>${PLACEHOLDER}</p>
      <p><strong>生效日期：</strong>${PLACEHOLDER}　<strong>隐私政策公开网址：</strong>${PLACEHOLDER}</p>
    </div>

    <h4>一、适用范围与总体说明</h4>
    <p>高数刷题宝是一款浙江专升本高等数学本地刷题工具，无需注册账号、无需登录即可使用。应用不包含广告 SDK、统计分析 SDK 或开发者自建的后端服务器，开发者不会主动收集、上传或出售你的学习数据。</p>
    <p>学习记录默认保存在你的设备本机。只有当你主动使用可选 AI 功能（向你自己配置的第三方接口发送请求）或主动导出文件并选择系统分享目标时，相关数据才会离开设备。因此本政策不声称“所有数据绝不离机”。</p>

    <h4>二、学习数据保存在哪里</h4>
    <ul>
      <li><strong>设备本机 WebView 的 IndexedDB：</strong>题库（内置题、自建题、AI 生成并加入题库的题）、做题记录、错题本、知识点掌握度、背诵标记、成绩摘要、AI 出题缓存、试卷历史与历次作答、试卷错题复习状态。</li>
      <li><strong>设备本机 WebView 的 localStorage：</strong>外观主题、刷题偏好、每日提醒开关与时间、AI 接口地址/模型/API Key、未交卷考试草稿、草稿纸笔迹、旧数据迁移标记与自动回滚备份。</li>
      <li><strong>应用内部文件目录：</strong>原生全屏草稿纸的临时笔迹文件（native_scratchpad_state.json）；应用缓存目录 exports/ 中临时生成的导出文件（用于系统分享，系统或清理缓存时可能删除）。</li>
    </ul>
    <p>以上数据均位于 Android 应用沙盒内，其他普通应用无法直接读取；本应用第一版已关闭系统自动云备份（allowBackup=false）。</p>

    <h4>三、API Key 与可选 AI 功能</h4>
    <p>“AI 智能出题 / AI 组卷”是可选高级功能，默认使用应用内置题型模板，无需配置 Key 即可正常刷题。只有你在“设置 → 高级 / 开发者设置 → AI 接口配置”中主动填写接口地址、模型名称和 API Key 后，应用才会调用你指定的第三方 OpenAI Chat Completions 兼容接口。</p>
    <ul>
      <li>API Key 仅保存在当前设备的本地存储中，不会进入“导出学习数据”备份，也不会被上传到开发者服务器。</li>
      <li>调用第三方接口时，请求由应用直接发送到你填写的接口地址，可能发送 API Key、模型名称、系统提示词、题型/知识点提示以及用于生成或测试的内容。第三方接口服务商将按照其自身的隐私政策和条款处理这些数据。</li>
      <li>开发者没有中转服务器，不参与、不记录上述第三方请求；第三方是否留存数据、用于何用途，请查阅你选择的接口服务商的隐私政策。</li>
      <li>AI 生成的题目会标注“AI 生成 · 未人工审核”，可能与内置题库相互独立，请核对后再使用。可随时在设置中清除已保存的 API Key。</li>
    </ul>

    <h4>四、本地通知、导出与分享</h4>
    <ul>
      <li><strong>本地通知：</strong>每日刷题提醒使用 Android 系统本地通知，由设备本机安排，不接入远程推送服务，也不向开发者或第三方推送服务器上传设备标识。提醒默认关闭，只有你主动打开并保存时才会请求通知权限。</li>
      <li><strong>导出与分享：</strong>导出学习数据、题库 JSON 或 Word 试卷时，应用会生成文件并打开系统分享面板，由你主动选择保存位置或目标应用；文件离开应用后的处理适用目标应用的隐私规则。</li>
      <li><strong>导入：</strong>导入学习数据时通过系统文件选择器读取你选择的 JSON 文件，仅在本地校验和写入。</li>
    </ul>

    <h4>五、Android 权限及用途</h4>
    <ul>
      <li><strong>INTERNET：</strong>仅用于在你主动配置并调用第三方 AI 接口时发起网络请求；日常离线刷题不需要联网。</li>
      <li><strong>POST_NOTIFICATIONS：</strong>仅用于在你主动开启每日刷题提醒时发送系统本地通知。</li>
      <li><strong>RECEIVE_BOOT_COMPLETED：</strong>用于设备重启后恢复已开启的本地每日提醒调度。</li>
      <li><strong>WAKE_LOCK：</strong>由本地通知插件在触发已安排的提醒时短暂唤醒设备，保证通知按时显示。</li>
      <li><strong>DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION：</strong>AndroidX 自动生成的应用内部签名级权限，仅用于限制动态广播接收器，不涉及个人信息。</li>
      <li>应用已明确移除精确闹钟权限 SCHEDULE_EXACT_ALARM；不申请存储、相机、麦克风、通讯录、位置等权限。</li>
    </ul>

    <h4>六、你的权利与数据删除</h4>
    <ul>
      <li><strong>导出：</strong>在“设置 → 数据管理 → 导出学习数据”生成 JSON 备份（不包含 API Key）。</li>
      <li><strong>导入：</strong>在“设置 → 数据管理 → 导入学习数据”选择或粘贴备份恢复；导入失败会自动回滚。</li>
      <li><strong>清空：</strong>“清空做题记录”会清除做题记录、错题、掌握度、背诵、成绩、试卷历史、AI 缓存、草稿与草稿纸等学习数据，保留题库与设置；“恢复全部默认”会清空全部本地学习数据并把题库、设置、提醒和 AI 接口配置重置为默认值。</li>
      <li><strong>卸载：</strong>卸载应用会删除应用沙盒内的本地学习数据、草稿、缓存和已保存的 API Key（系统或第三方备份中可能存在的副本由系统备份策略决定，本应用已关闭自动云备份）。</li>
    </ul>

    <h4>七、未成年人、政策更新与联系方式</h4>
    <p>应用不面向未成年人单独收集个人信息，也不提供账号或社交功能。若本政策发生变更，将在应用内“设置 → 关于 → 隐私说明”和公开页面同步更新。开发者名称、联系邮箱、生效日期和隐私政策公开网址需由开发者本人确认后填写，当前标记为“${PLACEHOLDER}”。</p>
    <p class="privacy-note">本说明依据当前版本实际代码编写；完整发布文稿见随项目提供的 docs/privacy-policy.md 与 docs/data-safety.md。</p>
  `;

  const api = { TITLE, HTML, PLACEHOLDER };
  if (root) root.PrivacyContent = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
