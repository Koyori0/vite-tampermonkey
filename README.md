# 🚀 vite-tampermonkey

一个专为 Vite 设计的 Tampermonkey (油猴) 脚本构建插件。让你能以开发现代 Web 应用的体验（HMR、TypeScript、Tailwind CSS）来编写 Userscript。

## ✨ 功能特性

- **自动元数据生成**：根据配置自动生成脚本头 (`Userscript Header`)。
- **双模式开发驱动**：
    - **Dev 模式**：自动生成 `user.dev.js` 指向本地服务，支持热更新（HMR）。
    - **Build 模式**：生产环境构建，支持代码压缩与混淆。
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
          match: ['[https://www.google.com/](https://www.google.com/)*'],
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
            'animate-css': 'https://cdn.bootcdn.net/ajax/libs/animate.css/4.1.1/animate.min.css'
          }
        },
      }),
    ],
  };
});
```

## 💡 开发工作流

1. 启动本地服务：运行 `pnpm dev`。
2. 安装开发脚本：插件会在 dist 目录生成 `index.dev.user.js`。将其内容复制并粘贴到 Tampermonkey 编辑器中保存。
3. 实时调试：修改源码并保存后，受脚本控制的页面将自动应用更改或刷新，无需手动更新脚本内容。

## 📝 配置项说明 (Options)

| 属性 | 类型 | 描述 |
| :--- | :--- | :--- |
| **entry** | `string` | **必填**。脚本入口文件路径 (例如: `src/main.tsx`)。 |
| **meta** | `UserscriptMeta` | **必填**。油猴脚本头配置，支持所有标准的 `@match`, `@grant`, `@run-at` 等。 |
| **external.modules** | `Record<string, string>` | 需要从 Bundle 中排除的依赖及其对应的 CDN 链接。 |
| **external.globals** | `Record<string, string>` | 外部依赖对应的全局变量映射 (例如: `react` -> `React`)。 |
| **external.resources** | `Record<string, string>` | 使用 `@resource` 注入的外部资源列表，自动添加至脚本头。 |