# 座位表生成器 · Electron 桌面版

Windows 10 / 11 x64 安装包发布在本仓库 Releases：

- 下载页：https://github.com/zhaiyiyou/Placement_school/releases/latest
- GitHub 加速下载：https://gh-proxy.com/https://github.com/zhaiyiyou/Placement_school/releases/latest/download/PlacementSchool-Setup.exe
- 网页版（免安装）：https://infplace.gorsu.ch/web/

启动时会播放元旦节庆动画（烟花、红灯笼、Q版波奇、2027 丁未羊年），随后进入主界面；
动画期间按 `Esc` / `Enter` / 空格可跳过。

应用运行时从 `http://47.108.28.79/file/222/` 获取数据文件：

| 文件 | 用途 |
| --- | --- |
| `students.txt` | 学生名单（空格分隔） |
| `rules.txt` | 座位规则（当前为空 = 不启用规则） |
| `password.txt` | 普通/特殊访问密码 |
| `page.txt` | 访客页按钮文字 + 链接 |

## 本地开发

```powershell
cd electron
npm install
npm start
```

## 打包

```powershell
cd electron
npm run dist
```

产物：`electron/dist/PlacementSchool-Setup.exe`（NSIS 安装程序，x64）。

> 说明：
> - `electron/renderer/index.html` 是桌面版界面，远端数据地址为 `http://47.108.28.79/file/222`。
> - `web/index.html` 是同一界面的网页版，供下载页的「网页生成」入口使用。浏览器无法直接读取
>   `http://47.108.28.79`（HTTPS 页面会被混合内容拦截，且服务器没有 CORS 头），所以网页版优先读取
>   仓库根目录的同源数据镜像（`students.txt` / `rules.txt` / `password.txt` / `page.txt`），
>   读取失败时仍会尝试远端地址。
> - 根目录 `index.html` 是下载引导页，提供桌面版下载与网页生成两个入口。

## 启动动画素材与字体

- Q版波奇（后藤一里）同人图：来自
  <https://gengtu.net/memes/hitori-gotoh-chibi-derivative-from-bocchi-the-rock/>。
  角色版权归原作者及芳文社 / Aniplex 所有，本仓库仅作个人非商业使用。
- 标题字体：**Ma Shan Zheng**（马善政毛笔楷书），采用 SIL Open Font License 1.1，
  许可证见 `splash/fonts/MaShanZheng-OFL.txt`。
