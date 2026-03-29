import type { ExternalResource, PackageJson, TampermonkeyMeta } from './types';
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
  const grants = new Set(userMeta.grant ?? []);

  return {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    author: pkg.author,
    ...userMeta,
    grant: Array.from(grants),
  };
}

/**
 * 创建外部资源解析器
 * @param externals 外部资源
 * @param globals 全局变量
 * @returns 外部资源解析器
 */
export function createExternalResolver(external?: ExternalResource) {
  if (!external)
    return {
      isModule: () => false,
      getGlobal: () => '',
      isResource: () => false,
    };

  const modules = Object.keys(external.modules ?? {});
  const globals = external.globals ?? {};
  const resources = Object.keys(external.resources ?? {});

  return {
    isModule(id: string) {
      return modules.some((name) => id === name || id.startsWith(`${name}/`));
    },

    getGlobal(id: string) {
      return globals[id] ?? id.replace(/[^\w$]/g, '_');
    },
    isResource(id: string) {
      return resources.some((name) => id.endsWith(name));
    },
  };
}
