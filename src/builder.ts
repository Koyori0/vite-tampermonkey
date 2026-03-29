import crypto from "crypto";
import fs from "fs";
import type { ExternalResource, TampermonkeyMeta } from "./types";
/**
 * 元数据构造器
 */
export class TampermonkeyMetaBuilder {
  private lines: string[] = ["// ==UserScript=="];

  add(key: string, value?: string | string[] | boolean) {
    if (value == null) return this;

    if (key === "icon") {
      // 判断是否是本地文件
      if (typeof value === "string" && !value.startsWith("http")) {
        const iconBase64 = fs.readFileSync(value as string, "base64");
        value = `data:image/png;base64,${iconBase64}`;
      }
    }

    if (Array.isArray(value)) {
      const set = new Set(value);
      set.forEach((v) => this.push(key, v));
    } else {
      this.push(key, value === true ? "" : String(value));
    }

    return this;
  }

  addRecord(record?: Record<string, string | string[] | true>) {
    if (!record) return this;

    for (const [k, v] of Object.entries(record)) {
      const key = k.replace(/([A-Z])/g, "-$1").toLowerCase();

      if (Array.isArray(v)) {
        v.forEach((val) => this.push(key, String(val)));
      } else {
        this.push(key, v === true ? "" : String(v));
      }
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

type _ExternalResource = {
  name: string;
  url: string;
};

export class TampermonkeyBuilder {
  private cssCode: string = "";
  private jsCode: string = "";
  private meta: TampermonkeyMeta = {};
  private external?: ExternalResource;
  private externalResources: _ExternalResource[] = [];

  constructor(meta: TampermonkeyMeta, external?: ExternalResource) {
    this.meta = meta;
    this.external = external;
    this.externalResources = this.getExternalResources();
    this.addCode("var global = window;\n");
  }

  /** 每次 generateBundle 前调用，避免多次构建时 js/css 累积重复 */
  resetBundleAccumulators() {
    this.cssCode = "";
    this.jsCode = "";
    this.addCode("var global = window;\n");
  }
  /**
   * 添加CSS代码
   * @param source 源码
   */
  addCss(source: any) {
    this.cssCode +=
      typeof source === "string"
        ? source
        : Buffer.from(source).toString("utf8");
  }

  /**
   * 添加JS代码
   * @param code 代码
   */
  addCode(code: string) {
    this.jsCode += code;
  }

  private getGrant() {
    let grant = this.meta.grant ?? [];
    if (typeof grant === "string") {
      grant = [grant];
    }
    return grant;
  }

  private getExternalResources() {
    const externalResources = Array.from(
      new Set(Object.values(this.external?.resources ?? {})),
    );
    return externalResources.map((resource) => {
      // md5(resource)
      const md5 = crypto
        .createHash("md5")
        .update(resource)
        .digest("hex")
        .substring(0, 8);
      return {
        name: md5,
        url: resource,
      } as _ExternalResource;
    });
  }

  buildHeader(isDev: boolean = false, filename?: string) {
    const name = isDev ? `${this.meta.name} (Dev)` : this.meta.name;

    const grant = this.getGrant();

    if (this.cssCode.trim().length > 0) {
      grant.push("GM_addStyle");
    }

    if (this.externalResources.length > 0 && !isDev) {
      grant.push("GM_getResourceText");
    }
    const requires = [
      ...(this.meta.require ?? []),
      ...(isDev ? [] : Object.values(this.external?.modules ?? {})),
      ...(filename && isDev ? [filename] : []),
    ];

    // 处理外部资源
    const resources = [
      ...(this.meta.resource ?? []),
      ...(isDev && this.externalResources.length > 0
        ? []
        : this.externalResources.map(
            (resource) => `${resource.name} ${resource.url}`,
          )),
    ];

    return new TampermonkeyMetaBuilder()
      .add("name", name)
      .add("namespace", this.meta.namespace)
      .add("version", this.meta.version)
      .add("description", this.meta.description)
      .add("author", this.meta.author)
      .add("match", this.meta.match)
      .add("include", this.meta.include)
      .add("grant", this.meta.grant)
      .add("run-at", this.meta.runAt)
      .add("icon", this.meta.icon)
      .add("require", requires)
      .add("resource", resources)
      .addRecord(this.meta.extra)
      .add("license", this.meta.license)
      .add("downloadUrl", this.meta.downloadUrl)
      .add("updateUrl", this.meta.updateUrl)
      .build();
  }

  build(isDev: boolean = false) {
    const header = !isDev ? this.buildHeader(isDev) : "";

    if (!isDev) {
      this.externalResources.forEach((resource) => {
        if (resource.url.endsWith(".css")) {
          this.jsCode =
            'GM_addStyle(GM_getResourceText("' +
            resource.name +
            '"));\n\n' +
            this.jsCode;
        }
      });
    }
    const cssCode =
      this.cssCode.trim().length > 0
        ? `GM_addStyle(${JSON.stringify(this.cssCode)});`
        : "";

    const code = `${header}\n${cssCode}\n${this.jsCode}`;
    return code;
  }
}
