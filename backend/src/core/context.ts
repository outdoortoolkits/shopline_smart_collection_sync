export interface StorefrontContextConfig {
  country: string;
  language: string;
  saleChannel: string;
}

export const DEFAULT_STOREFRONT_CONTEXT: StorefrontContextConfig = {
  country: "US",
  language: "EN",
  saleChannel: "web",
};

export function mergeStorefrontContext(
  partial?: Partial<StorefrontContextConfig>
): StorefrontContextConfig {
  return {
    ...DEFAULT_STOREFRONT_CONTEXT,
    ...partial,
  };
}

/** Builds GraphQL @inContext directive from config */
export function buildInContextDirective(
  ctx: StorefrontContextConfig
): string {
  const saleChannel = ctx.saleChannel.includes('"')
    ? ctx.saleChannel
    : `"${ctx.saleChannel}"`;
  return `@inContext(country: ${ctx.country}, language: ${ctx.language}, saleChannel: ${saleChannel})`;
}
