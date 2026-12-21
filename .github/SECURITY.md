# Security Policy / 安全政策

## Reporting a vulnerability / 报告漏洞

Please **do not** open a public issue for security problems. Use GitHub's private reporting instead: go to the **Security** tab of this repository and click **Report a vulnerability**.

Include what you found, how to reproduce it, and the C-Plate version. You should get a first reply within 7 days.

请**不要**在公开的 Issue 里报告安全问题。请到本仓库的 **Security** 页面，点 **Report a vulnerability** 私下报告，写明问题、重现步骤和 C-Plate 的版本。一般 7 天内会回复。

## Supported versions / 支持的版本

Only the latest release gets security fixes. 只有最新版本会收到安全修复。

## Scope / 范围

C-Plate is an offline desktop app: it makes no network requests and stores data only in `%APPDATA%\c-plate\`. Things worth reporting include:

- an imported file (CSV, TXT, Markdown, JSON) that runs code, crashes or freezes the app, or makes a command display differently from what gets copied;
- a way for page content to reach Node.js or the file system;
- a release file whose SHA-256 or build provenance does not match.

C-Plate 是离线的桌面程序，不联网，数据只保存在 `%APPDATA%\c-plate\`。值得报告的例如：导入的文件能执行代码、让程序崩溃或卡死，或让显示的命令和复制出来的不一样；页面内容能接触到 Node.js 或文件系统；发布的文件和公布的 SHA-256 或构建出处对不上。

## Verifying a download / 验证下载的文件

Every release lists SHA-256 checksums and has a build provenance attestation:

```powershell
Get-FileHash .\C-Plate-Setup-<version>.exe -Algorithm SHA256
gh attestation verify .\C-Plate-Setup-<version>.exe --repo DestinyJazz/c-plate
```
