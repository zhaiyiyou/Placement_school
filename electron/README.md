# 座位表生成器 · Electron 桌面版

Windows 10 / 11 x64 安装包发布在本仓库 Releases：

- 下载页：https://github.com/zhaiyiyou/Placement_school/releases/latest
- GitHub 加速下载：https://gh-proxy.com/https://github.com/zhaiyiyou/Placement_school/releases/latest/download/PlacementSchool-Setup.exe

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

> 说明：`electron/renderer/index.html` 就是原网页版，仅把远端数据地址改成
> `http://47.108.28.79/file/222`；根目录 `index.html` 已换成下载引导页。
