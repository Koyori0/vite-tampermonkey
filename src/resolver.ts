import { toArray } from './builder';
import type { ExternalResource, PackageJson, TampermonkeyMeta } from './types';

/** package.json 的 author 可能是字符串，也可能是 { name, email, url } */
function resolveAuthor(author: PackageJson['author']) {
  if (!author) return undefined;
  return typeof author === 'string' ? author : author.name;
}

/**
 * 解析元数据
 * @param pkg package.json
 * @param userMeta 用户元数据
 * @returns 元数据
 */
export function resolveMeta(
  pkg: PackageJson,
  userMeta: TampermonkeyMeta,
): TampermonkeyMeta {
  return {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    author: resolveAuthor(pkg.author),
    ...userMeta,
    grant: Array.from(new Set(toArray(userMeta.grant))),
  };
}

/**
 * 创建外部资源解析器
 * @param external 外部资源配置
 * @returns 外部资源解析器
 */
export function createExternalResolver(external?: ExternalResource) {
  const modules = Object.keys(external?.modules ?? {});
  const globals = external?.globals ?? {};
  const resources = Object.keys(external?.resources ?? {});

  return {
    isModule(id: string) {
      return modules.some((name) => id === name || id.startsWith(`${name}/`));
    },

    getGlobal(id: string) {
      return globals[id] ?? id.replace(/[^\w$]/g, '_');
    },

    isResource(id: string) {
      // 去掉 ?query / #hash，并统一分隔符（Windows）
      const clean = id.split(/[?#]/)[0].replace(/\\/g, '/');
      return resources.some((name) => clean.endsWith(name));
    },
  };
}
