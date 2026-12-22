# C-Plate

**English** · [中文](#c-plate-命令速查)

**Can't remember how a command goes? Press a shortcut, type a few words, and copy it: from 560+ built-in commands, or from your own.**

C-Plate sits on your desktop like a sticky note, with 560+ everyday commands for Windows, Linux and macOS. The commands you reuse most, like your server names, internal scripts and the exact flags your team uses, aren't in any cheat sheet, so C-Plate lets you **add your own, pasted straight from Excel**, and searches them together with the built-in ones.

<p align="center"><img src="docs/images/en-demo.gif" width="600" alt="Press Ctrl+Alt+K, type “port listen”, pick a command and press Enter to copy it"></p>

<p align="center"><a href="../../releases/latest"><b>⬇ Free download (Windows)</b></a> · <a href="https://c-plate.poetreex.com/">Website and command cheat sheets</a></p>

## What it does

### Type to find

Press `Ctrl+Alt+K` and type what you want to do, like "port", "disk" or "flush dns". Add more words separated by spaces to narrow it down. Pick one with `↑` `↓`, press `Enter` to copy, then paste it into your terminal.

Orange parts of a command, such as `<host>`, are the bits to replace with your own values.

### Add your own commands

This is what makes C-Plate yours. Open Import & Settings and click "Add / paste…" to get a spreadsheet-like table, one command per row:

- **Paste straight from Excel or Google Sheets.** Cells land in the right columns, and a header row (cmd, desc…) is matched by name. Only the command is required.
- **Write descriptions in any language.** Nothing is guessed from the text.
- **Searched together with the built-in commands**, marked "Mine". Click "Mine" to see only yours.
- **Edit any time:** reopen a group in the same table to change cells, add rows or rename it.
- **Import files too:** CSV, TXT, Markdown or JSON. Drag a file into the window.
- **Share with your team:** keep a CSV in a shared folder. Everyone imports it, and re-importing the updated file replaces the old version.

<p align="center"><img src="docs/images/en-table.png" width="700" alt="A spreadsheet-like table where you can paste several commands at once"></p>

More on the website: [Your own command cheat sheet](https://c-plate.poetreex.com/your-own-commands/).

### The usual commands, ready to go

560+ built-in commands for networking, disks, processes, users, services, logs and more. Windows commands are marked cmd or PowerShell, and there are commands for Git, Docker, Kubernetes, ssh and openssl too. Show just one platform if you like, and switch between light and dark.

<p align="center"><img src="docs/images/en-platform-dark.png" width="600" alt="Disk commands for Linux only, in dark mode"></p>

### Offline and private

C-Plate works entirely offline. It never connects to the internet and collects or uploads nothing. Your commands stay on your computer.

## Download and install

Pick one from the [download page](../../releases/latest):

| File | Best for |
| --- | --- |
| `C-Plate-Setup-<version>.exe` | **Installer**, recommended. Adds a Start menu entry and can start with Windows |
| `C-Plate-<version>-portable.exe` | **Portable**, just double-click. Good for USB drives or PCs where you can't install software |

Windows 10 / 11 only for now.

**The first time you open it, Windows may say "Windows protected your PC".** That's because C-Plate is free software from an individual developer and doesn't have a paid Microsoft-recognized code signature yet; it doesn't mean the file is harmful. If you downloaded it from this page, click "More info" → "Run anyway". To double-check, see "Verify your download" below.

## Quick start

| To… | Do this |
| --- | --- |
| Show / hide the window | `Ctrl+Alt+K`, or click the tray icon at the bottom right of the taskbar |
| Search | Just type; separate keywords with spaces |
| Copy a command | Select with `↑` `↓` and press `Enter`, or click it |
| Show one platform | `Alt+1` all, `Alt+2` Windows, `Alt+3` Linux, `Alt+4` macOS |
| Keep the window on top | `Ctrl+T`, or the pin button |
| Import commands, change settings | `Ctrl+,`, or the button at the top right |
| Clear the search / hide | `Esc` |

In Import & Settings you can also change the shortcut, switch between English and 中文, start C-Plate at login, and hide the window after copying.

## FAQ

**Is it still running after I close the window? How do I quit?**
The close button only tucks it into the tray, so the shortcut can bring it back any time. To quit completely, right-click the C-Plate icon at the bottom right of the taskbar and choose "Quit C-Plate".

**The shortcut does nothing?**
Another app may be using the same shortcut; pick a different one in Import & Settings. In a full-screen remote desktop session, keys usually go to the remote computer: put the remote window on another screen, or keep C-Plate on top beside it.

**Where are my commands stored? How do I back them up?**
In `%APPDATA%\c-plate\` on your computer (Import & Settings has an "Open data folder" button). "Back up my commands" saves them to a file; import that file on a new computer to restore them.

**Can I share my commands with my team?**
Yes. Keep a CSV file in a shared folder, or send the file saved by "Back up my commands". Each person imports it into their own C-Plate; importing an updated file with the same name replaces the old version.

**Can anyone else see what I copy?**
C-Plate only puts the command on your clipboard and never sends it anywhere. Note that in a remote desktop session, the clipboard may be shared with the remote computer.

**How do I uninstall?**
Installer: uninstall C-Plate from Windows Settings → Apps. Portable: delete the exe. To remove your commands too, delete the `%APPDATA%\c-plate\` folder.

**Found a problem, or want a command added?**
Please open an [issue](../../issues).

<details>
<summary><b>Verify your download</b> (advanced)</summary>

Each release includes `SHA256SUMS.txt` with the SHA-256 checksum of every file. Run this in PowerShell; the result should match the file:

```powershell
Get-FileHash .\C-Plate-Setup-<version>.exe -Algorithm SHA256
```

Every exe is built by GitHub from the public source code here and comes with a build provenance attestation. With the [GitHub CLI](https://cli.github.com/) installed, you can confirm a file came from this repository:

```powershell
gh attestation verify .\C-Plate-Setup-<version>.exe --repo DestinyJazz/c-plate
```

</details>

<details>
<summary><b>Import file formats</b></summary>

In Import & Settings, click "Export CSV template" and fill it in with Excel. Only the `cmd` column is required.

```csv
cmd,desc,platform,category,tags,note
ipconfig /all,Show network adapter details,windows,Network,ip dns,
```

`platform` can be `windows`, `linux`, `mac` or `all`; leave it empty to detect it from the command.

You can also import:

- **TXT**: one command per line, e.g. `ss -tulpn  # listening ports`; the text after `#` is the description.
- **Markdown**: headings become categories, and each line in a code block is a command.
- **JSON**: the file saved by "Back up my commands" can be imported as is.

Importing a file with the same name again replaces the commands it imported last time.

</details>

<details>
<summary><b>For developers</b></summary>

Requires Node.js 24.

```bash
npm install
npm start          # run
npm test           # tests
npm run dist       # build the exe files into dist/
```

Built-in commands live in `data/builtin/*.json`; each entry is `[command, Chinese description, English description, tags, note]`. Contributions welcome.

</details>

## Code signing policy

Starting with the next release, the Windows files on the [download page](../../releases/latest) will be code-signed, so you can check that they haven't been changed since they were built. C-Plate 0.1.6 and earlier are not signed.

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org)

- **What gets signed:** only files that GitHub Actions builds from the source code in this repository. Nothing built on a personal computer is signed.
- **Approval:** every release is approved by hand before it's signed.
- **Team roles:**
  - Committers and reviewers: [DestinyJazz](https://github.com/DestinyJazz)
  - Approvers: [DestinyJazz](https://github.com/DestinyJazz)

  Changes from anyone else (pull requests) are reviewed by a committer before they're merged.

### Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

In fact, C-Plate makes no network connections at all. Your commands and settings are stored only on your computer, in `%APPDATA%\c-plate\`.

## Security

Please don't report security problems in a public issue; see the [security policy](.github/SECURITY.md) to tell us privately.

## License

C-Plate is free and open source under the [Apache License 2.0](LICENSE). You can use it, change it and share it, including for commercial purposes.

If you share C-Plate or build something on its code, keep the [NOTICE](NOTICE) file that credits the author, DestinyJazz, and say which files you changed. The name "C-Plate" isn't covered by the license, so please don't use it for your own version.

---

# C-Plate 命令速查

[English](#c-plate) · **中文**

**忘了命令怎么写？按一下快捷键，打几个字，就能找到并复制：可以是内置的 560 多条，也可以是你自己的。**

C-Plate 像一张贴在桌面上的便利贴，收录了 560 多条 Windows、Linux、macOS 常用命令。你最常重复用的命令，例如服务器名称、公司内部脚本、团队惯用的参数，是任何速查表都没有的，所以 C-Plate 让你**直接从 Excel 粘贴，加入你自己的命令**，并且和内置命令一起搜。

<p align="center"><img src="docs/images/zh-demo.gif" width="600" alt="按 Ctrl+Alt+K 呼出，输入「端口 监听」，找到命令后按 Enter 复制"></p>

<p align="center"><a href="../../releases/latest"><b>⬇ 免费下载（Windows）</b></a> · <a href="https://c-plate.poetreex.com/zh/">网站和命令速查表</a></p>

## 能做什么

### 打字就能找到

按 `Ctrl+Alt+K` 呼出窗口，直接输入你想做的事，比如「端口」「磁盘」「清 DNS」，中文、英文都能搜。多个关键词用空格隔开，结果会越来越精准。用 `↑` `↓` 选择，按 `Enter` 复制，再到终端里粘贴就行。

命令里橙色的部分（例如 `<host>`）是要换成你自己内容的地方，一眼就看得出来。

### 加入你自己的命令

这是让 C-Plate 变成「你的」工具的关键。打开「导入与设置」，点「填写 / 粘贴…」，会出现一个像 Excel 的表格，一行一条命令：

- **直接从 Excel 或 Google 表格粘贴。**每一格会落在对的列，第一行是表头（命令、说明…）时按名称对应。只有命令必填。
- **说明用任何语言写都行。**程序不会去猜文字的意思。
- **跟内置命令一起搜**，标有「我的」；点「我的」就只看你自己的。
- **随时修改：**用同一个表格重新打开任何一组，改格子、加行、改名称。
- **也能导入文件：**CSV、TXT、Markdown、JSON，把文件拖进窗口就行。
- **分享给团队：**把 CSV 放在共享文件夹，大家各自导入；更新后重新导入，就会替换旧的版本。

<p align="center"><img src="docs/images/zh-table.png" width="700" alt="像 Excel 一样的表格，可以直接粘贴多行命令"></p>

网站上有更详细的说明：[你自己的命令速查表](https://c-plate.poetreex.com/zh/your-own-commands/)。

### 常用命令都准备好了

内置 560 多条命令，涵盖网络、磁盘、进程、用户、服务、日志等，Windows 分 cmd 和 PowerShell 标示，另有 Git、Docker、Kubernetes、ssh、openssl 等。可以只看某个平台的命令，也可以切换浅色和深色外观。

<p align="center"><img src="docs/images/zh-platform-dark.png" width="600" alt="深色外观下只看 Linux 的「磁盘」相关命令"></p>

### 不联网，保护隐私

C-Plate 完全离线运行，不会连接网络，也不会收集或上传任何资料。你的命令只保存在你自己的电脑上。

## 下载与安装

到 [下载页面](../../releases/latest) 选一个：

| 文件 | 适合 |
| --- | --- |
| `C-Plate-Setup-<版本>.exe` | **安装版**，推荐。会出现在开始菜单，可以设置开机启动 |
| `C-Plate-<版本>-portable.exe` | **免安装版**，双击就能用，适合放在 U 盘或没有安装权限的电脑 |

目前只支持 Windows 10 / 11。

**第一次打开时，Windows 可能会显示「Windows 已保护你的电脑」。** 这是因为 C-Plate 是个人开发的免费软件，还没有购买微软认可的“代码签名”，并不代表文件有问题。如果文件是从本页面下载的，点「更多信息」→「仍要运行」即可。担心的话，可以按下面「验证下载的文件」的方法检查。

## 快速上手

| 想做的事 | 怎么做 |
| --- | --- |
| 打开 / 隐藏窗口 | `Ctrl+Alt+K`，或点任务栏右下角的托盘图标 |
| 搜索 | 直接打字，空格分隔多个关键词 |
| 复制命令 | `↑` `↓` 选择，按 `Enter`，或直接点一下 |
| 只看某个平台 | `Alt+1` 全部、`Alt+2` Windows、`Alt+3` Linux、`Alt+4` macOS |
| 让窗口保持在最上层 | `Ctrl+T`，或点图钉按钮 |
| 导入命令、更改设置 | `Ctrl+,`，或点右上角的按钮 |
| 清空搜索 / 隐藏窗口 | `Esc` |

在「导入与设置」里还可以：更改呼出快捷键、切换中文 / English 界面、设置开机启动、复制后自动隐藏窗口。

## 常见问题

**关掉窗口后程序还在吗？怎么完全退出？**
点窗口的关闭按钮只会把它收到托盘，随时按快捷键就能叫回来。要完全退出，请在任务栏右下角的 C-Plate 图标上点右键，选「退出 C-Plate」。

**按快捷键没反应？**
可能和其他软件的快捷键冲突了，到「导入与设置」里换一个。如果你正在使用全屏的远程桌面，按键通常会被送到远程电脑，可以把远程窗口放到另一个屏幕，或者把 C-Plate 设为置顶放在旁边。

**我的命令存在哪里？怎么备份？**
存在你电脑的 `%APPDATA%\c-plate\` 文件夹里（「导入与设置」里有「打开数据文件夹」按钮）。点「备份我的命令」可以存成一个文件，换电脑时导入这个文件就能还原。

**能把我的命令分享给团队吗？**
可以。把 CSV 文件放在共享文件夹里，或者把「备份我的命令」存下的文件发给同事，每个人导入到自己的 C-Plate。之后导入同名的新文件，就会替换旧的版本。

**复制的命令会不会被别人看到？**
C-Plate 只把命令放进剪贴板，不会传到任何地方。不过要注意：如果你在使用远程桌面，剪贴板内容可能会同步到远程电脑。

**怎么卸载？**
安装版：在 Windows「设置 → 应用」里找到 C-Plate 卸载。免安装版：直接删除 exe 文件。如果也不想保留你的命令，再删除 `%APPDATA%\c-plate\` 文件夹。

**发现问题或想加命令？**
欢迎在 [Issues](../../issues) 留言。

<details>
<summary><b>验证下载的文件</b>（进阶）</summary>

每个版本的下载页面都附有 `SHA256SUMS.txt`，列出每个文件的 SHA-256 校验值。在 PowerShell 里运行下面的命令，结果应该和文件里的一样：

```powershell
Get-FileHash .\C-Plate-Setup-<版本>.exe -Algorithm SHA256
```

所有 exe 都由 GitHub 从本页面公开的源代码自动构建，并附有构建出处证明。安装了 [GitHub CLI](https://cli.github.com/) 的话，可以确认文件确实来自这里：

```powershell
gh attestation verify .\C-Plate-Setup-<版本>.exe --repo DestinyJazz/c-plate
```

</details>

<details>
<summary><b>导入文件的格式</b></summary>

在「导入与设置」里点「导出 CSV 模板」，用 Excel 打开填写即可。只有 `cmd`（命令）一栏必填，表头也可以用中文：命令、说明、平台、分类、标签、备注。

```csv
cmd,desc,platform,category,tags,note
ipconfig /all,查看网卡配置,windows,网络,ip dns,
```

`platform` 可以填 `windows`、`linux`、`mac`、`all`，不填会按命令自动判断。

也可以导入：

- **TXT**：一行一条命令，例如 `ss -tulpn  # 看监听端口`，`#` 后面是说明。
- **Markdown**：标题当作分类，代码块里每行一条命令。
- **JSON**：「备份我的命令」存下的文件可以直接导回去。

再次导入同名文件，会替换上一次从这个文件导入的命令。

</details>

<details>
<summary><b>开发者</b></summary>

需要 Node.js 24。

```bash
npm install
npm start          # 运行
npm test           # 测试
npm run dist       # 打包成 exe（在 dist/ 里）
```

内置命令在 `data/builtin/*.json`，每条是 `[命令, 中文说明, 英文说明, 标签, 备注]`，欢迎补充。

</details>

## 代码签名政策（Code signing policy）

从下一个版本开始，[下载页面](../../releases/latest)上的 Windows 文件都会有代码签名，你可以用它确认文件在构建之后没有被改动过。C-Plate 0.1.6 及更早的版本没有签名。

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org)
（免费代码签名由 SignPath.io 提供，证书由 SignPath Foundation 签发。）

- **签名范围**：只签 GitHub Actions 从本仓库源代码构建出来的文件，不签任何在个人电脑上打包的文件。
- **批准**：每个版本在签名前都要人工批准。
- **团队角色**：
  - 提交者和审核者（Committers and reviewers）：[DestinyJazz](https://github.com/DestinyJazz)
  - 批准者（Approvers）：[DestinyJazz](https://github.com/DestinyJazz)

  其他人提交的修改（pull request）都要经过提交者审核才会合并。

### 隐私政策（Privacy policy）

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

除非用户或安装、操作本程序的人明确要求，本程序不会把任何资料传送到其他网络系统。实际上 C-Plate 完全不联网，你的命令和设置只保存在你电脑的 `%APPDATA%\c-plate\` 里。

## 安全

发现安全问题时，请不要公开发 Issue，请按 [安全政策](.github/SECURITY.md) 私下告诉我们。

## 授权

C-Plate 是免费的开源软件，采用 [Apache License 2.0](LICENSE) 授权：可以使用、修改和分享，商业用途也可以。

如果你转发 C-Plate，或拿它的代码去做别的东西，必须保留注明作者 DestinyJazz 的 [NOTICE](NOTICE) 文件，并标明你改了哪些文件。授权不包括「C-Plate」这个名称，请不要用它来命名你自己的版本。
