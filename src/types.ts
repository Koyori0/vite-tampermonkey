/**
 * 油猴元数据
 */
export type TampermonkeyMeta = {
  name?: string;
  namespace?: string;
  version?: string;
  description?: string;
  author?: string;
  /** 单条或多条 @match */
  match?: string | string[];
  /** 单条或多条 @include */
  include?: string | string[];
  /** 单条或多条 @grant */
  grant?: string | string[];
  runAt?: 'document-start' | 'document-end' | 'document-idle';
  icon?: string;
  exclude?: string | string[];
  require?: string | string[];
  connect?: string | string[];
  resource?: string | string[];
  /** 其它 // @key value，如 { noframes: '' } -> // @noframes */
  extra?: Record<string, string | string[] | true>;
  license?: string;
  downloadUrl?: string;
  updateUrl?: string;
};

/**
 * 外部资源
 */
export type ExternalResource = {
  /** 外部资源（JS/CSS 等），用于生成 @require/@resource */
  resources?: Record<string, string>;
  /** 外部模块（用于 rolldown external + @require） */
  modules?: Record<string, string>;
  /** 外部全局变量映射 */
  globals?: Record<string, string>;
};

/**
 * 油猴插件选项
 */
export type TampermonkeyPluginOptions = {
  /** 用户脚本入口，默认 `src/userscript.tsx`（相对 root） */
  entry?: string;
  /** 工程根目录，默认 `process.cwd()` */
  root?: string;
  /** package.json 路径，默认 `<root>/package.json` */
  packageJson?: string;
  /** 覆盖 / 补充 UserScript 元数据 */
  meta?: TampermonkeyMeta;
  /** 外部资源 */
  external?: ExternalResource;
};

/**
 * package.json需要包含的字段
 */
export type PackageJson = {
  name: string;
  version: string;
  description?: string;
  author?: string;
};
