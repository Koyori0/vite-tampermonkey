import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ExternalResource, TampermonkeyMeta } from "./types";

const ICON_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
};

/** 把 string | string[] | undefined 统一成数组 */
export function toArray(value?: string | string[] | null): string[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

/** 判断 URL 是否指向 css（忽略 query / hash） */
function isCssUrl(url: string) {
  try {
    return new URL(url).pathname.endsWith(".css");
  } catch {
    return url.split(/[?#]/)[0].endsWith(".css");
  }
}

/**
 * 元数据构造器
 */
export class TampermonkeyMetaBuilder {
  private lines: string[] = ["// ==UserScript=="];

  add(key: string, value?: string | string[] | boolean | null) {
    if (value == null || value === false) return this;

    if (Array.isArray(value)) {
      new Set(value).forEach((v) => this.push(key, v));
    } else {
      this.push(key, value === true ? "" : String(value));
    }

    return this;
  }

  addRecord(record?: Record<string, string | string[] | true>) {
    if (!record) return this;

    for (const [k, v] of Object.entries(record)) {
      const key = k.replace(/([A-Z])/g, "-$1").toLowerCase();
      this.add(key, v);
    }

    return this;
  }

  private push(key: string, value: string) {
    const spacing = " ".repeat(Math.max(1, 12 - key.length));
    this.lines.push(`// @${key}${spacing}${value}`.trimEnd());
  }

  build() {
    return [...this.lines, "// ==/UserScript==", ""].join("\n");
  }
}

type NamedResource = {
  name: string;
  url: string;
};

const JS_PRELUDE = "var global = window;\n";

export class TampermonkeyBuilder {
  private cssCode = "";
  private jsCode = JS_PRELUDE;
  private meta: TampermonkeyMeta;
  private external?: ExternalResource;
  private externalResources: NamedResource[];
  private root: string;
  private iconCache?: string;

  constructor(
    meta: TampermonkeyMeta,
    external?: ExternalResource,
    root: string = process.cwd(),
  ) {
    this.meta = meta;
    this.external = external;
    this.root = root;
    this.externalResources = this.getExternalResources();
  }

  /** 每次 generateBundle 前调用，避免多次构建时 js/css 累积重复 */
  resetBundleAccumulators() {
    this.cssCode = "";
    this.jsCode = JS_PRELUDE;
  }

  /**
   * 添加CSS代码
   * @param source 源码
   */
  addCss(source: string | Uint8Array) {
    const css =
      typeof source === "string"
        ? source
        : Buffer.from(source).toString("utf8");
    // 去掉 Vite 内部遗留的占位注释，如 /*$vite$:1*/
    this.cssCode += css.replace(/\/\*\$vite\$:\d+\*\//g, "").trim();
  }

  /**
   * 添加JS代码
   * @param code 代码
   */
  addCode(code: string) {
    this.jsCode += code;
  }

  private hasCss() {
    return this.cssCode.trim().length > 0;
  }

  private getExternalResources(): NamedResource[] {
    const urls = Array.from(
      new Set(Object.values(this.external?.resources ?? {})),
    );
    return urls.map((url) => ({
      // 用 url 的 md5 前 8 位作为资源名
      name: crypto.createHash("md5").update(url).digest("hex").substring(0, 8),
      url,
    }));
  }

  /** 需要通过 GM_addStyle 注入的外部 css 资源 */
  private getCssResources() {
    return this.externalResources.filter((r) => isCssUrl(r.url));
  }

  /** 计算 @grant，不修改传入的 meta */
  private getGrant(isDev: boolean) {
    const grant = new Set(toArray(this.meta.grant));
    const useResources = !isDev && this.externalResources.length > 0;

    if (this.hasCss() || (!isDev && this.getCssResources().length > 0)) {
      grant.add("GM_addStyle");
    }
    if (useResources) {
      grant.add("GM_getResourceText");
    }
    // none 不能与其它授权共存
    if (grant.size > 1) grant.delete("none");

    return Array.from(grant);
  }

  /** 本地图标转 data URI，远程地址 / data URI 原样返回 */
  private getIcon() {
    const icon = this.meta.icon;
    if (!icon || /^(https?:|data:)/i.test(icon)) return icon;

    if (this.iconCache === undefined) {
      const file = path.resolve(this.root, icon);
      const mime = ICON_MIME[path.extname(file).toLowerCase()] ?? "image/png";
      this.iconCache = `data:${mime};base64,${fs.readFileSync(file, "base64")}`;
    }
    return this.iconCache;
  }

  buildHeader(isDev: boolean = false, filename?: string) {
    const name =
      isDev && this.meta.name ? `${this.meta.name} (Dev)` : this.meta.name;

    const requires = [
      ...toArray(this.meta.require),
      ...(isDev
        ? []
        : Object.values(this.external?.modules ?? {}).filter(
            (v): v is string => typeof v === "string" && v.length > 0,
          )),
      ...(filename && isDev ? [filename] : []),
    ];

    // 处理外部资源（开发模式下资源直接打进包里）
    const resources = [
      ...toArray(this.meta.resource),
      ...(isDev
        ? []
        : this.externalResources.map((r) => `${r.name} ${r.url}`)),
    ];

    return new TampermonkeyMetaBuilder()
      .add("name", name)
      .add("namespace", this.meta.namespace)
      .add("version", this.meta.version)
      .add("description", this.meta.description)
      .add("author", this.meta.author)
      .add("match", this.meta.match)
      .add("include", this.meta.include)
      .add("exclude", this.meta.exclude)
      .add("grant", this.getGrant(isDev))
      .add("connect", this.meta.connect)
      .add("run-at", this.meta.runAt)
      .add("icon", this.getIcon())
      .add("require", requires)
      .add("resource", resources)
      .addRecord(this.meta.extra)
      .add("license", this.meta.license)
      .add("downloadURL", this.meta.downloadUrl)
      .add("updateURL", this.meta.updateUrl)
      .build();
  }

  build(isDev: boolean = false) {
    const parts: string[] = [];

    if (!isDev) {
      parts.push(this.buildHeader(isDev));
      // 外部 css 资源先于本地样式注入，保持声明顺序
      for (const resource of this.getCssResources()) {
        parts.push(
          `GM_addStyle(GM_getResourceText(${JSON.stringify(resource.name)}));`,
        );
      }
    }

    if (this.hasCss()) {
      parts.push(`GM_addStyle(${JSON.stringify(this.cssCode)});`);
    }

    parts.push(this.jsCode);
    return parts.join("\n");
  }
}
