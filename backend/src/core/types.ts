import type { StorefrontContextConfig } from "./context.js";

export interface ProductRef {
  id: string;
  handle?: string;
}

export interface CollectionRef {
  id: string;
  handle?: string;
  title: string;
}

export interface MetafieldTarget {
  namespace: string;
  key: string;
  value: string;
}

export interface ShoplineApiConfig {
  storeHandle: string;
  storefrontAccessToken: string;
  adminAccessToken: string;
  apiVersion?: string;
  storefrontContext: StorefrontContextConfig;
}

export interface TaskConfig {
  sourceCollection: string;
  targetCollection: string;
  topN: number;
  metafield: MetafieldTarget;
  apiConfig: ShoplineApiConfig;
}

export interface DiffResult {
  toSet: ProductRef[];
  toClear: ProductRef[];
}

export interface RunStats {
  setCount: number;
  clearCount: number;
  errors: string[];
}

export interface PlatformAdapter {
  fetchSourceTopN(config: TaskConfig): Promise<ProductRef[]>;
  fetchTargetAll(config: TaskConfig): Promise<ProductRef[]>;
  listCollections(config: TaskConfig): Promise<CollectionRef[]>;
  setMetafield(
    config: TaskConfig,
    product: ProductRef,
    metafield: MetafieldTarget
  ): Promise<void>;
  clearMetafield(
    config: TaskConfig,
    product: ProductRef,
    namespace: string,
    key: string
  ): Promise<void>;
}
