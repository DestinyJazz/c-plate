'use strict';
// Guide page bodies (static, authored HTML). Keep in step with README.md.

const { REPO, DOWNLOAD } = require('./content');

const en = `
<nav class="toc" aria-label="On this page"><ol>
  <li><a href="#install">Download and install</a></li>
  <li><a href="#shortcuts">Keyboard shortcuts</a></li>
  <li><a href="#own">Add your own commands</a></li>
  <li><a href="#files">Import file formats</a></li>
  <li><a href="#data">Where your data is stored</a></li>
  <li><a href="#privacy">Privacy policy</a></li>
  <li><a href="#verify">Verify your download</a></li>
  <li><a href="#uninstall">Uninstall</a></li>
</ol></nav>

<section id="install"><h2>Download and install</h2>
<p>Get C-Plate from the <a href="${DOWNLOAD}">download page</a>. It runs on 64-bit Windows 10 and 11.</p>
<ul>
  <li><code>C-Plate-Setup-&lt;version&gt;.exe</code>: the <strong>installer</strong> (recommended). Adds a Start menu entry and can start with Windows.</li>
  <li><code>C-Plate-&lt;version&gt;-portable.exe</code>: the <strong>portable</strong> version. No install, just double-click.</li>
</ul>
<p>The current release isn't code-signed yet, so the first time you run it Windows may show <em>“Windows protected your PC”</em>. Click <strong>More info → Run anyway</strong>. See <a href="#verify">Verify your download</a> to check the file first.</p>
</section>

<section id="shortcuts"><h2>Keyboard shortcuts</h2>
<div class="tbl"><table class="kv"><tbody>
  <tr><th scope="row">Show / hide the window</th><td><kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>K</kbd> (change it in settings), or click the tray icon</td></tr>
  <tr><th scope="row">Search</th><td>Just type; separate keywords with spaces. English and Chinese both work.</td></tr>
  <tr><th scope="row">Copy a command</th><td><kbd>↑</kbd> <kbd>↓</kbd> to select, <kbd>Enter</kbd> or click to copy</td></tr>
  <tr><th scope="row">Show one platform</th><td><kbd>Alt</kbd>+<kbd>1</kbd> all, <kbd>Alt</kbd>+<kbd>2</kbd> Windows, <kbd>Alt</kbd>+<kbd>3</kbd> Linux, <kbd>Alt</kbd>+<kbd>4</kbd> macOS</td></tr>
  <tr><th scope="row">Keep the window on top</th><td><kbd>Ctrl</kbd> <kbd>T</kbd>, or the pin button</td></tr>
  <tr><th scope="row">Import &amp; Settings</th><td><kbd>Ctrl</kbd> <kbd>,</kbd>, or the button at the top right</td></tr>
  <tr><th scope="row">Clear the search / hide</th><td><kbd>Esc</kbd></td></tr>
</tbody></table></div>
<p>Orange parts of a command, such as <code>&lt;host&gt;</code>, are the values to replace. Closing the window only hides it in the tray; to quit, right-click the tray icon and choose “Quit C-Plate”.</p>
<p><strong>Remote desktop:</strong> when a remote window is full screen, shortcuts usually go to the remote computer. Put the remote window on another screen, or keep C-Plate on top beside it.</p>
</section>

<section id="own"><h2>Add your own commands</h2>
<p>Open Import &amp; Settings (<kbd>Ctrl</kbd> <kbd>,</kbd>) and click <strong>Add / paste…</strong>. You get a spreadsheet-like table with columns for command, description, platform, category, tags and note, one command per row.</p>
<ul>
  <li>Every column is optional; only rows with a command are imported. Descriptions can be in any language.</li>
  <li>Paste a table copied from Excel and it fills the columns from the current cell. If the first row is a header (cmd, desc… or 命令, 说明…), columns are matched by name.</li>
  <li><kbd>Enter</kbd> moves to the next row, <kbd>Alt</kbd>+<kbd>Enter</kbd> adds a line break inside a command, <kbd>Ctrl</kbd>+<kbd>Enter</kbd> imports. Up to 2,000 rows at a time.</li>
  <li>Leave the platform empty and C-Plate works it out from the command (for example <code>Get-*</code> is PowerShell and <code>systemctl</code> is Linux).</li>
  <li>To change commands later, click <strong>Edit</strong> next to a group in Import &amp; Settings, change anything, and click Save.</li>
</ul>
</section>

<section id="files"><h2>Import file formats</h2>
<p>Click <strong>Import file…</strong> or drag a file into the window. Importing a file with the same name again replaces what it imported before.</p>
<h3>CSV (recommended, edit with Excel)</h3>
<p>Use <strong>Export CSV template</strong> to get a template. Only the <code>cmd</code> column is required; Excel's default encoding and “CSV UTF-8” both work.</p>
<pre><code>cmd,desc,platform,category,tags,note
ipconfig /all,Show network adapter details,windows,Network,ip dns,</code></pre>
<p><code>platform</code> can be <code>windows</code>, <code>linux</code>, <code>mac</code> or <code>all</code>; separate several with spaces or commas.</p>
<h3>TXT</h3>
<p>One command per line. A line in square brackets is a category; <code>command  # description</code> and a comment line before a command (<code>#</code>, <code>REM</code> or <code>//</code>) both set the description.</p>
<pre><code>[Windows Network]
# Test a port
Test-NetConnection 1.2.3.4 -Port 443
ss -tulpn  # listening ports</code></pre>
<h3>Markdown and JSON</h3>
<p>In Markdown, headings become categories and each line in a code block is a command. JSON is a list of objects such as <code>{"cmd": "...", "desc": "...", "platform": "linux"}</code>; the file saved by “Back up my commands” is in this format and imports as is.</p>
</section>

<section id="data"><h2>Where your data is stored</h2>
<p>Your commands and settings are stored in <code>%APPDATA%\\c-plate\\</code> (Import &amp; Settings has an “Open data folder” button). “Back up my commands” saves them to a single file; import that file on a new computer to restore them.</p>
</section>

<section id="privacy"><h2>Privacy policy</h2>
<p>This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.</p>
<p>C-Plate makes no network connections at all: no telemetry, no update checks, no accounts. It only writes to your clipboard when you copy a command, and only reads the clipboard when you paste into its table. In a remote desktop session the clipboard may be shared with the remote computer, so check that nothing sensitive is on it.</p>
<p>This website has no analytics, cookies or trackers. The download count on the download button is GitHub's public number; clicks on this site aren't counted.</p>
</section>

<section id="verify"><h2>Verify your download</h2>
<p>Every release lists SHA-256 checksums in <code>SHA256SUMS.txt</code>. Compare them in PowerShell:</p>
<pre><code>Get-FileHash .\\C-Plate-Setup-&lt;version&gt;.exe -Algorithm SHA256</code></pre>
<p>Every file is built by GitHub Actions from the <a href="${REPO}">public source code</a> and has a build provenance attestation. With the <a href="https://cli.github.com/">GitHub CLI</a> installed:</p>
<pre><code>gh attestation verify .\\C-Plate-Setup-&lt;version&gt;.exe --repo DestinyJazz/c-plate</code></pre>
<p>Read the <a href="${REPO}#code-signing-policy">code signing policy</a> for how releases are signed.</p>
</section>

<section id="uninstall"><h2>Uninstall</h2>
<p>Installer: uninstall C-Plate from Windows <strong>Settings → Apps</strong>. Portable: delete the exe. To remove your commands too, delete the <code>%APPDATA%\\c-plate\\</code> folder.</p>
</section>`;

const zh = `
<nav class="toc" aria-label="本页内容"><ol>
  <li><a href="#install">下载与安装</a></li>
  <li><a href="#shortcuts">快捷键</a></li>
  <li><a href="#own">加入自己的命令</a></li>
  <li><a href="#files">导入文件的格式</a></li>
  <li><a href="#data">资料保存在哪里</a></li>
  <li><a href="#privacy">隐私政策</a></li>
  <li><a href="#verify">验证下载的文件</a></li>
  <li><a href="#uninstall">卸载</a></li>
</ol></nav>

<section id="install"><h2>下载与安装</h2>
<p>到<a href="${DOWNLOAD}">下载页面</a>下载 C-Plate。需要 64 位的 Windows 10 或 11。</p>
<ul>
  <li><code>C-Plate-Setup-&lt;版本&gt;.exe</code>：<strong>安装版</strong>（推荐），会出现在开始菜单，可以设置开机启动。</li>
  <li><code>C-Plate-&lt;版本&gt;-portable.exe</code>：<strong>免安装版</strong>，双击就能用。</li>
</ul>
<p>目前的版本还没有代码签名，第一次运行时 Windows 可能会显示<em>「Windows 已保护你的电脑」</em>，点<strong>「更多信息 → 仍要运行」</strong>即可。想先确认文件没问题，请看<a href="#verify">验证下载的文件</a>。</p>
</section>

<section id="shortcuts"><h2>快捷键</h2>
<div class="tbl"><table class="kv"><tbody>
  <tr><th scope="row">打开 / 隐藏窗口</th><td><kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>K</kbd>（可在设置里改），或点托盘图标</td></tr>
  <tr><th scope="row">搜索</th><td>直接打字，空格分隔多个关键词，中文英文都能搜</td></tr>
  <tr><th scope="row">复制命令</th><td><kbd>↑</kbd> <kbd>↓</kbd> 选择，按 <kbd>Enter</kbd> 或点一下</td></tr>
  <tr><th scope="row">只看某个平台</th><td><kbd>Alt</kbd>+<kbd>1</kbd> 全部、<kbd>Alt</kbd>+<kbd>2</kbd> Windows、<kbd>Alt</kbd>+<kbd>3</kbd> Linux、<kbd>Alt</kbd>+<kbd>4</kbd> macOS</td></tr>
  <tr><th scope="row">窗口保持在最上层</th><td><kbd>Ctrl</kbd> <kbd>T</kbd>，或点图钉按钮</td></tr>
  <tr><th scope="row">导入与设置</th><td><kbd>Ctrl</kbd> <kbd>,</kbd>，或点右上角的按钮</td></tr>
  <tr><th scope="row">清空搜索 / 隐藏</th><td><kbd>Esc</kbd></td></tr>
</tbody></table></div>
<p>命令里橙色的部分（例如 <code>&lt;host&gt;</code>）是要换成你自己内容的地方。点关闭按钮只会收到托盘；要完全退出，在托盘图标上点右键，选「退出 C-Plate」。</p>
<p><strong>远程桌面：</strong>远程窗口全屏时，快捷键通常会被送到远程电脑。可以把远程窗口放到另一个屏幕，或者把 C-Plate 置顶放在旁边。</p>
</section>

<section id="own"><h2>加入自己的命令</h2>
<p>打开「导入与设置」（<kbd>Ctrl</kbd> <kbd>,</kbd>），点<strong>「填写 / 粘贴…」</strong>，会出现一个像 Excel 的表格，列是命令、说明、平台、分类、标签、备注，一行一条命令。</p>
<ul>
  <li>每一列都可以不填，只有填了命令的行会导入；说明可以用任何语言写。</li>
  <li>从 Excel 复制的表格直接粘贴，会从当前格开始按列填好；第一行是表头（命令、说明… 或 cmd、desc…）时按表头对应。</li>
  <li><kbd>Enter</kbd> 到下一行，<kbd>Alt</kbd>+<kbd>Enter</kbd> 在命令里换行，<kbd>Ctrl</kbd>+<kbd>Enter</kbd> 导入。一次最多 2,000 行。</li>
  <li>平台不填会按命令自动判断（例如 <code>Get-*</code> 是 PowerShell，<code>systemctl</code> 是 Linux）。</li>
  <li>之后要修改，在「导入与设置」里点那一组旁边的<strong>「编辑」</strong>，改好后点「保存」。</li>
</ul>
</section>

<section id="files"><h2>导入文件的格式</h2>
<p>点<strong>「从文件导入…」</strong>，或者直接把文件拖进窗口。再次导入同名文件，会替换上一次从这个文件导入的命令。</p>
<h3>CSV（推荐，用 Excel 编辑）</h3>
<p>点「导出 CSV 模板」拿到模板。只有 <code>cmd</code>（命令）一栏必填，表头也可以用中文；Excel 默认的编码和「CSV UTF-8」都能识别。</p>
<pre><code>cmd,desc,platform,category,tags,note
ipconfig /all,查看网卡配置,windows,网络,ip dns,</code></pre>
<p><code>platform</code> 可以填 <code>windows</code>、<code>linux</code>、<code>mac</code>、<code>all</code>，多个用空格或逗号分隔。</p>
<h3>TXT</h3>
<p>一行一条命令。方括号行是分类；<code>命令  # 说明</code>，或命令前一行的注释（<code>#</code>、<code>REM</code>、<code>//</code>）都会当作说明。</p>
<pre><code>[Windows 网络]
# 测试端口
Test-NetConnection 1.2.3.4 -Port 443
ss -tulpn  # 看监听端口</code></pre>
<h3>Markdown 和 JSON</h3>
<p>Markdown 的标题当作分类，代码块里每行一条命令。JSON 是一个对象数组，例如 <code>{"cmd": "...", "desc": "...", "platform": "linux"}</code>；「备份我的命令」存下的文件就是这个格式，可以直接导回去。</p>
</section>

<section id="data"><h2>资料保存在哪里</h2>
<p>你的命令和设置保存在 <code>%APPDATA%\\c-plate\\</code>（「导入与设置」里有「打开数据文件夹」按钮）。点「备份我的命令」可以存成一个文件，换电脑时导入它就能还原。</p>
</section>

<section id="privacy"><h2>隐私政策</h2>
<p>This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.</p>
<p>除非用户或安装、操作本程序的人明确要求，本程序不会把任何资料传送到其他网络系统。C-Plate 完全不联网：不收集使用数据、不检查更新、不需要帐号。它只在你复制命令时写入剪贴板，只在你往表格里粘贴时读取剪贴板。使用远程桌面时，剪贴板可能会同步到远程电脑，复制前注意里面没有敏感内容。</p>
<p>本网站也没有任何统计、cookie 或追踪代码。下载按钮上的下载次数是 GitHub 公开的数字，本网站不记录点击。</p>
</section>

<section id="verify"><h2>验证下载的文件</h2>
<p>每个版本都附有 <code>SHA256SUMS.txt</code>，列出每个文件的 SHA-256 校验值。在 PowerShell 里比对：</p>
<pre><code>Get-FileHash .\\C-Plate-Setup-&lt;版本&gt;.exe -Algorithm SHA256</code></pre>
<p>所有文件都由 GitHub Actions 从<a href="${REPO}">公开的源代码</a>自动构建，并附有构建出处证明。装了 <a href="https://cli.github.com/">GitHub CLI</a> 的话：</p>
<pre><code>gh attestation verify .\\C-Plate-Setup-&lt;版本&gt;.exe --repo DestinyJazz/c-plate</code></pre>
<p>版本怎么签名，请看<a href="${REPO}#代码签名政策code-signing-policy">代码签名政策</a>。</p>
</section>

<section id="uninstall"><h2>卸载</h2>
<p>安装版：在 Windows<strong>「设置 → 应用」</strong>里卸载 C-Plate。免安装版：直接删除 exe。如果也不想保留你的命令，再删除 <code>%APPDATA%\\c-plate\\</code> 文件夹。</p>
</section>`;

module.exports = { guide: { en, zh } };
