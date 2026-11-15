import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Plugin } from 'vite';
import { TampermonkeyBuilder } from './builder';
import { createExternalResolver, resolveMeta } from './resolver';
import type { TampermonkeyMeta, TampermonkeyPluginOptions } from './types';

const DEFAULT_META: TampermonkeyMeta = {
  namespace: 'https://github.com/',
  runAt: 'document-idle',
  grant: [],
};

const DEFAULT_PKG_NAME = 'userscript';

/**
 * 油猴插件
 */
export function tampermonkeyPlugin(
  options: TampermonkeyPluginOptions = {},
): Plugin {
  const {
    root = process.cwd(),
    entry = 'src/main.tsx',
    packageJson = resolve(root, 'package.json'),
    meta: userMeta = {},
  } = options;
  // 解析package.json
  const pkg = JSON.parse(readFileSync(packageJson, 'utf8'));
  const pkgName = pkg.name || DEFAULT_PKG_NAME;
  const baseName = pkgName.replace(/^@/, '').replace(/\//g, '-');

  // 预处理外部资源
  const externalResolver = createExternalResolver(options.external);
  const meta = resolveMeta(pkg, { ...DEFAULT_META, ...userMeta });

  // 创建构建器
  const builder = new TampermonkeyBuilder(meta, options.external, root);

  let isDev = false;
  const fileName = `user.js`;
  let outDirAbs = '';

  return {
    name: 'vite-tampermonkey-plugin',
    enforce: 'post',
    apply: 'build',

    /**
     * 配置
     * @param _config 用户配置
     * @param env 环境（mode 需从这里取，用户配置里的 mode 可能为空）
     * @returns 配置
     */
    config(_config, { mode }) {
      isDev = mode === 'development';
      return {
        publicDir: false,

        build: {
          lib: {
            entry: resolve(root, entry),
            name: baseName.replace(/-/g, '_'),
            fileName: () => fileName,
            formats: ['iife'],
          },

          minify: false,
          cssMinify: true,
          sourcemap: false,
          emptyOutDir: true,
          cssCodeSplit: false,
          rolldownOptions: isDev ? undefined : {
            external: externalResolver.isModule,
            output: {
              globals: externalResolver.getGlobal,
              comments: false,
            },
          },
        },
        define: {
          'process.env.NODE_ENV': JSON.stringify(mode),
        },
      };
    },
    configResolved(config) {
      outDirAbs = resolve(config.root, config.build.outDir);
    },

    /**
     * 拦截外部资源,防止写入到输出文件,之后自定义代码注入到用户脚本中.
     * @param id 模块 id
     */
    load(id) {
      if (externalResolver.isResource(id) && !isDev) {
        return {
          code: '',
          map: null,
        };
      }
      return null;
    },

    /**
     * 生成打包
     * @param _options 选项
     * @param bundle 打包
     */
    generateBundle(_, bundle) {
      builder.resetBundleAccumulators();
      // 先处理一次css代码
      for (const key of Object.keys(bundle)) {
        const file = bundle[key];
        if (file.type === 'asset' && file.fileName.endsWith('.css')) {
          builder.addCss(file.source);
          delete bundle[key];
        }
      }

      // 再处理js代码
      for (const key of Object.keys(bundle)) {
        const file = bundle[key];
        // 不是入口文件或者不是chunk,跳过
        if (file.type !== 'chunk' || !file.isEntry) continue;

        builder.addCode(file.code);

        if (isDev) {
          const fileUrl = pathToFileURL(resolve(outDirAbs, fileName)).href;
          const header = builder.buildHeader(isDev, fileUrl);
          this.emitFile({
            type: 'asset',
            fileName: `user.dev.js`,
            source: header,
          });
        }

        file.code = builder.build(isDev);
        // 产生一个meta.json文件
        this.emitFile({
          type: 'asset',
          fileName: `meta.json`,
          source: JSON.stringify(meta, null, 2),
        });
      }
    },
  };
}

export default tampermonkeyPlugin;

export type {
  ExternalResource,
  TampermonkeyMeta,
  TampermonkeyPluginOptions,
} from './types';
