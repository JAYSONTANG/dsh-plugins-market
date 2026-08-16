# dsh-plugins-market

DeepSeek Harness (DSH) 插件市场：在 **设置 → 插件** 里新增一个 **插件市场** 标签页，实时显示 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 收录的全部插件，并默认按 GitHub Star 从高到低排名。

An in-harness plugin market for DeepSeek Harness: adds a **Plugin Market** tab under **Settings → Plugins**, listing every plugin from the awesome-dsh-plugin catalog and ranking them by GitHub stars by default.

## 功能 Features

- 实时拉取 `https://awesome-dsh-plugin.com/plugins.json`（与 awesome-dsh-plugin.com / dsh-market 同源），每次打开插件市场都会拿到最新目录
- 默认按 **Star 从高到低** 排序，无 Star 的插件排在最后
- 支持搜索、按名称/收录时间排序
- 卡片展示仓库名、分类、简介、Star 数、GitHub 链接和官方安装命令
- 一键复制安装命令，方便用 `dsh plugin add` 安装
- 中文 / English 界面自动切换
- 在线抓取失败时自动回退：内存缓存 → 内置离线快照

## 安装 Install

从 GitHub 安装：

```sh
dsh plugin --profile web add github:JAYSONTANG/dsh-plugins-market
```

发布到 npm 后也可以：

```sh
dsh plugin --profile web add dsh-plugins-market
```

本地源码安装：

```sh
dsh plugin --profile web add file:/Users/tangzhixian/Projects/dsh-plugins-market
```

> 本地 `file:` 安装建议使用 pnpm 10+。如果你使用 pnpm 9 并遇到 `ERR_PNPM_ADDING_TO_ROOT`，请升级 pnpm：
> ```sh
> npm install -g pnpm@latest
> ```
> 也可以改用 GitHub 安装（无需本机 pnpm 处理 workspace root）：
> ```sh
> dsh plugin --profile web add github:JAYSONTANG/dsh-plugins-market
> ```

安装后重启 Web 服务：

```sh
pnpm dsh web
```

打开 **设置（Settings）→ 插件（Plugins）→ 插件市场（Plugin Market）** 即可看到全部插件。

## 不安装 pnpm 的手动挂载方式

如果你不想安装 pnpm，也可以直接把插件手动挂到 DSH profile：

```sh
cd ~/.dsh/profiles/web
mkdir -p node_modules
ln -s /Users/tangzhixian/Projects/dsh-plugins-market node_modules/dsh-plugins-market
```

然后编辑 `~/.dsh/profiles/web/package.json`，在已有内容基础上加入：

```json
{
  "dependencies": {
    "dsh-plugins-market": "file:/Users/tangzhixian/Projects/dsh-plugins-market"
  },
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "dsh-plugins-market"
      ]
    }
  }
}
```

> 注意：保留你原有的 dependencies / bundles，不要覆盖。

保存后重启：

```sh
dsh web
```

这样不需要 pnpm 也能让插件市场出现在 **设置 → 插件** 里。

## 开发 Development


```sh
npm run test        # 运行测试
npm run snapshot    # 刷新 data/catalog-snapshot.json 离线快照
```

## 目录结构 Structure

```
lib/host.js                 # Host 半端：注册 /api/dsh-plugins-market，实时抓取目录
lib/client.js               # Browser 半端：注册“插件市场”标签页并渲染卡片
data/catalog-snapshot.json  # 离线兜底快照
cordis.patch.yml            # 将插件挂载进 web profile
scripts/snapshot.mjs        # 快照刷新脚本
```

## 安全说明 Safety

本插件只负责浏览目录和复制安装命令，不会自动执行 `dsh plugin add`。安装前请自行确认插件来源可信，并了解 DSH 插件会运行第三方代码。

This plugin only browses the catalog and copies the install command; it does not automatically run `dsh plugin add`. Please review third-party plugins before installing them.
