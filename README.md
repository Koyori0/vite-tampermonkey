# 🚀 vite-tampermonkey

一个专为 Vite 设计的 Tampermonkey (油猴) 脚本构建插件。让你能以开发现代 Web 应用的体验（HMR、TypeScript、Tailwind CSS）来编写 Userscript。

## ✨ 功能特性

- **自动元数据生成**：根据配置自动生成脚本头 (`Userscript Header`)。
- **双模式开发驱动**：
    - **Dev 模式**：自动生成 `user.dev.js`，通过 `@require file://` 指向本地构建产物，配合 `--watch` 保存即更新。
    - **Build 模式**：生产环境构建，输出带完整脚本头的 `dist/user.js`。
- **智能资源处理**：
    - **CDN 自动映射**：自动排除 `dependencies` 中的包并替换为远程 CDN 引用。
    - **资源转换**：本地 `Icon` 图片自动转为 `base64` 嵌入。
- **样式深度集成**：完美支持 `tailwindcss`，自动压缩并注入到脚本中。
- **高度可定制**：灵活配置 `external` 模块、`globals` 全局变量及 `@resource` 资源。

---

## 📦 安装

```bash
pnpm add -D vite-tampermonkey
```

## 🛠️ 快速开始

1. 配置 package.json

为了配合插件的开发逻辑，建议在 `scripts` 中配置如下命令：

```json
"scripts": {
    "dev": "vite build --mode development --watch",
    "build": "vite build --mode production"
}
```

2. 配置 vite.config.ts

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import tampermonkeyPlugin from 'vite-tampermonkey';

export default defineConfig(({ mode }) => {
  const isDev = mode === 'development';

  return {
    plugins: [
      tailwindcss(),
      react({
        // 开发模式开启自动 Runtime，生产模式建议 classic 以减小体积
        jsxRuntime: isDev ? 'automatic' : 'classic',
      }),
      tampermonkeyPlugin({
        entry: 'src/main.tsx',
        // 脚本元属性 (Userscript Header)
        meta: {
          name: 'My Awesome Script',
          match: ['https://www.google.com/*'],
          grant: ['GM_addStyle', 'GM_xmlhttpRequest', 'GM_setValue', 'GM_getValue'],
        },
        external: {
          // 排除包体，自动添加 CDN 映射
          modules: {
            'react': 'https://cdn.jsdelivr.net/npm/react@18/umd/react.production.min.js',
            'react-dom': 'https://cdn.jsdelivr.net/npm/react-dom@18/umd/react-dom.production.min.js',
          },
          // 全局变量映射
          globals: {
            'react': 'React',
            'react-dom': 'ReactDOM',
          },
          // 外部资源引用 (CSS等)
          resources: {
            // key 为导入路径（后缀匹配），如 import 'animate.css'
            'animate.css': 'https://cdn.bootcdn.net/ajax/libs/animate.css/4.1.1/animate.min.css'
          }
        },
      }),
    ],
  };
});
```

## 💡 开发工作流

1. 启动本地服务：运行 `pnpm dev`。
2. 安装开发脚本：插件会在 dist 目录生成 `user.dev.js`。将其内容复制并粘贴到 Tampermonkey 编辑器中保存（需在浏览器扩展设置中为 Tampermonkey 开启「允许访问文件网址」）。
3. 实时调试：修改源码并保存后会自动重新构建，刷新目标页面即可生效，无需手动更新脚本内容。

## 📝 配置项说明 (Options)

| 属性 | 类型 | 描述 |
| :--- | :--- | :--- |
| **entry** | `string` | 脚本入口文件路径，默认 `src/main.tsx`。 |
| **root** | `string` | 工程根目录，默认 `process.cwd()`。 |
| **packageJson** | `string` | package.json 路径，默认 `<root>/package.json`。 |
| **meta** | `TampermonkeyMeta` | 油猴脚本头配置，支持 `@match`, `@grant`, `@run-at` 等；`name` / `version` / `description` / `author` 默认取自 package.json，其它字段可用 `extra` 补充。 |
| **external.modules** | `Record<string, string \| null>` | 需要从 Bundle 中排除的依赖及其对应的 CDN 链接（值为空时只排除、不生成 `@require`）。 |
| **external.globals** | `Record<string, string>` | 外部依赖对应的全局变量映射 (例如: `react` -> `React`)。 |
| **external.resources** | `Record<string, string>` | 导入路径（后缀匹配）到 CDN 地址的映射；生产构建时不打包，改用 `@resource` + `GM_addStyle` 注入。 |