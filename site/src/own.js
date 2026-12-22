'use strict';
// "Your own commands" page bodies (static, authored HTML). Every feature here exists in the app; keep in step with README.md.

const en = (img) => `
<figure class="own-shot"><img src="${img.src}" width="${img.w}" height="${img.h}" alt="The Add or paste commands table in C-Plate, with four commands pasted from Excel and descriptions in English and Spanish" loading="lazy" decoding="async"></figure>

<section id="paste"><h2>Paste from Excel, in any language</h2>
<p>Open Import &amp; Settings (<kbd>Ctrl</kbd> <kbd>,</kbd>) and click <strong>Add / paste…</strong>. You get a table with one command per row and six columns: command, description, platform, category, tags and note.</p>
<ul>
  <li><strong>Only the command is required.</strong> Leave anything else empty; rows without a command are skipped, and C-Plate tells you how many.</li>
  <li><strong>Paste straight from Excel or Google Sheets.</strong> The cells land in the right columns. If your first row is a header (cmd, desc… or 命令, 说明…), columns are matched by name, in any order.</li>
  <li><strong>Write descriptions in any language.</strong> Nothing is guessed from the text, so English, Chinese, Spanish or Japanese all work the same.</li>
  <li><strong>Platform is worked out for you.</strong> Leave it empty and <code>Get-*</code> becomes PowerShell, <code>systemctl</code> becomes Linux, and so on.</li>
  <li><kbd>Ctrl</kbd>+<kbd>Enter</kbd> imports. Up to 2,000 rows at a time.</li>
</ul>
</section>

<section id="search"><h2>Searched together with the built-in commands</h2>
<p>Your commands show up in the same instant search as the 560+ built-in ones, marked <span class="b b-mine">Mine</span>. Want only yours? Click <strong>Mine</strong> in the filter bar.</p>
<p>That's where C-Plate is most useful: the server names, internal scripts, client-specific fixes and exact flags you type every week, one hotkey away instead of in a notes file you have to dig up.</p>
</section>

<section id="edit"><h2>Edit any time</h2>
<p>Each group you add appears in Import &amp; Settings with an <strong>Edit</strong> button. It opens the same table: change any cell, add or delete rows, paste more, rename the group, then click Save.</p>
</section>

<section id="import"><h2>Or import a file</h2>
<p>Click <strong>Import file…</strong> or drag a file into the window:</p>
<ul>
  <li><strong>CSV</strong> (recommended for Excel): use <em>Export CSV template</em> to get started. Excel's default encoding and “CSV UTF-8” both work.</li>
  <li><strong>TXT</strong>: one command per line, straight from your sticky notes. <code>command  # description</code> works, and so does a comment line above a command.</li>
  <li><strong>Markdown</strong>: headings become categories, each line in a code block is a command.</li>
  <li><strong>JSON</strong>: including the file saved by <em>Back up my commands</em>.</li>
</ul>
<pre><code>cmd,desc,platform,category,tags,note
Restart-Service -Name Spooler,Restart the print spooler,windows,Printing,printer,
ssh admin@&lt;client-server&gt;,Log in to a client server,all,Clients,ssh,</code></pre>
<p>Import a file with the same name again and it replaces what that file imported before, so you can keep editing the file and re-import it.</p>
</section>

<section id="team"><h2>Share them with your team</h2>
<p>Keep a CSV in a shared folder, or send the file saved by <em>Back up my commands</em>. Everyone imports it into their own C-Plate. When the list changes, re-import the updated file and it replaces the old version.</p>
</section>

<section id="private"><h2>Private by design</h2>
<p>Your commands are stored only on your computer, in <code>%APPDATA%\\c-plate\\</code>. C-Plate makes no network connections, so nothing you add is ever uploaded. See the <a href="/guide/#privacy">privacy policy</a>.</p>
</section>`;

const zh = (img) => `
<figure class="own-shot"><img src="${img.src}" width="${img.w}" height="${img.h}" alt="C-Plate 的「填写或粘贴命令」表格，里面有从 Excel 粘贴进来的四条命令，说明用了中文、英文和日文" loading="lazy" decoding="async"></figure>

<section id="paste"><h2>从 Excel 粘贴，说明用任何语言</h2>
<p>打开「导入与设置」（<kbd>Ctrl</kbd> <kbd>,</kbd>），点<strong>「填写 / 粘贴…」</strong>，会出现一个表格：一行一条命令，六列分别是命令、说明、平台、分类、标签、备注。</p>
<ul>
  <li><strong>只有命令必填。</strong>其他都可以空着；没填命令的行会跳过，C-Plate 也会告诉你跳过了几行。</li>
  <li><strong>直接从 Excel 或 Google 表格粘贴。</strong>每一格会落在对的列里；第一行是表头（命令、说明… 或 cmd、desc…）时按名称对应，顺序随意。</li>
  <li><strong>说明用什么语言都行。</strong>程序不会去猜文字的意思，中文、英文、日文、西班牙文都一样。</li>
  <li><strong>平台会自动判断。</strong>平台空着的话，<code>Get-*</code> 会判断为 PowerShell，<code>systemctl</code> 会判断为 Linux，以此类推。</li>
  <li>按 <kbd>Ctrl</kbd>+<kbd>Enter</kbd> 导入，一次最多 2,000 行。</li>
</ul>
</section>

<section id="search"><h2>跟内置命令一起搜</h2>
<p>你的命令和 560 多条内置命令出现在同一个即时搜索里，标有 <span class="b b-mine">我的</span>。只想看自己的？点筛选栏里的<strong>「我的」</strong>。</p>
<p>这正是 C-Plate 最好用的地方：每周都要打的服务器名称、公司内部脚本、给某个客户用的修复步骤、记不住的参数，都只差一个快捷键，不用再去翻笔记文件。</p>
</section>

<section id="edit"><h2>随时修改</h2>
<p>加入的每一组命令都会出现在「导入与设置」里，旁边有<strong>「编辑」</strong>按钮。点开是同一个表格，可以改任何格、加行、删行、再粘贴，也可以改名称，改好后点「保存」。</p>
</section>

<section id="import"><h2>或者导入文件</h2>
<p>点<strong>「从文件导入…」</strong>，或者直接把文件拖进窗口：</p>
<ul>
  <li><strong>CSV</strong>（推荐用 Excel 编辑）：先点「导出 CSV 模板」。Excel 默认的编码和「CSV UTF-8」都能识别。</li>
  <li><strong>TXT</strong>：一行一条命令，可以直接从便利贴复制。<code>命令  # 说明</code>，或命令前一行写注释，都能识别。</li>
  <li><strong>Markdown</strong>：标题当作分类，代码块里每行一条命令。</li>
  <li><strong>JSON</strong>：包括「备份我的命令」存下的文件。</li>
</ul>
<pre><code>命令,说明,平台,分类,标签,备注
Restart-Service -Name Spooler,重启打印服务,windows,打印,打印机,
ssh admin@&lt;client-server&gt;,登录客户的服务器,all,客户,ssh,</code></pre>
<p>再次导入同名文件，会替换上一次从这个文件导入的命令。所以你可以一直改同一个文件，改完重新导入就好。</p>
</section>

<section id="team"><h2>分享给团队</h2>
<p>把 CSV 放在共享文件夹里，或者把「备份我的命令」存下的文件发给同事，每个人导入到自己的 C-Plate。清单有更新时，重新导入新的文件，就会替换旧的版本。</p>
</section>

<section id="private"><h2>只存在你的电脑上</h2>
<p>你的命令只保存在你电脑的 <code>%APPDATA%\\c-plate\\</code> 里。C-Plate 完全不联网，你加入的任何内容都不会被上传。请看<a href="/zh/guide/#privacy">隐私政策</a>。</p>
</section>`;

module.exports = { own: { en, zh } };
