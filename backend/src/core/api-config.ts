import { mergeStorefrontContext } from "./context.js";
import type { ShoplineApiConfig } from "./types.js";

export function normalizeShoplineApiConfig(raw: string | unknown): ShoplineApiConfig {
  const parsed =
    typeof raw === "string"
      ? (JSON.parse(raw) as Partial<ShoplineApiConfig>)
      : (raw as Partial<ShoplineApiConfig>);

  return {
    storeHandle: parsed.storeHandle ?? "",
    storefrontAccessToken: parsed.storefrontAccessToken ?? "",
    adminAccessToken: parsed.adminAccessToken ?? "",
    apiVersion: parsed.apiVersion ?? "v20260901",
    storefrontContext: mergeStorefrontContext(parsed.storefrontContext),
  };
}
