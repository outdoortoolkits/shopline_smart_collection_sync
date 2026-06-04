import type {
  CollectionRef,
  MetafieldTarget,
  PlatformAdapter,
  ProductRef,
  ShoplineApiConfig,
  TaskConfig,
} from "../core/types.js";
import {
  buildInContextDirective,
  mergeStorefrontContext,
} from "../core/context.js";
import { withRetry } from "../core/retry.js";

const STOREFRONT_PAGE_SIZE = 50;

function inContextFor(cfg: ShoplineApiConfig): string {
  return buildInContextDirective(mergeStorefrontContext(cfg.storefrontContext));
}

function collectionProductsQuery(cfg: ShoplineApiConfig): string {
  return `
  query CollectionProducts($id: ID!, $first: Int!, $after: String, $sortKey: ProductCollectionSortKeys) ${inContextFor(cfg)} {
    collection(id: $id) {
      products(first: $first, after: $after, sortKey: $sortKey) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          node {
            id
            handle
          }
        }
      }
    }
  }
`;
}

function collectionsQuery(cfg: ShoplineApiConfig): string {
  return `
  query Collections($first: Int!) ${inContextFor(cfg)} {
    collections(first: $first) {
      edges {
        node {
          id
          handle
          title
        }
      }
    }
  }
`;
}

function shoplineConfig(config: TaskConfig): ShoplineApiConfig {
  const cfg = config.apiConfig;
  return {
    ...cfg,
    storefrontContext: mergeStorefrontContext(cfg.storefrontContext),
  };
}

function adminBase(cfg: ShoplineApiConfig): string {
  const version = cfg.apiVersion ?? "v20260901";
  return `https://${cfg.storeHandle}.myshopline.com/admin/openapi/${version}`;
}

function storefrontGraphqlUrl(cfg: ShoplineApiConfig): string {
  const version = cfg.apiVersion ?? "v20260901";
  return `https://${cfg.storeHandle}.myshopline.com/storefront/graph/${version}/graphql.json`;
}

function toCollectionGid(idOrGid: string): string {
  return idOrGid.startsWith("gid://")
    ? idOrGid
    : `gid://shopline/Collection/${idOrGid}`;
}

/** Admin REST 使用数字 ID；Storefront 返回 GID */
export function toAdminProductId(idOrGid: string): string {
  const match = idOrGid.match(/(\d+)$/);
  return match ? match[1] : idOrGid;
}

function parseLinkHeader(link: string | null): string | null {
  if (!link) return null;
  const next = link.split(",").find((p) => p.includes('rel="next"'));
  if (!next) return null;
  const match = next.match(/page_info=([^&>]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function storefrontGraphql<T>(
  cfg: ShoplineApiConfig,
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  if (!cfg.storefrontAccessToken) {
    throw new Error("SHOPLINE Storefront Access Token is required");
  }

  const res = await fetch(storefrontGraphqlUrl(cfg), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.storefrontAccessToken}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`SHOPLINE Storefront GraphQL ${res.status}: ${text}`);
  }

  const json = (await res.json()) as {
    data?: T;
    errors?: { message: string }[];
  };

  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join("; "));
  }

  return json.data as T;
}

type CollectionProductsPage = {
  collection: {
    products: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      edges: { node: { id: string; handle?: string } }[];
    };
  } | null;
};

async function fetchCollectionProductsStorefront(
  cfg: ShoplineApiConfig,
  collectionId: string,
  options: { limit?: number; sortKey?: string; paginateAll?: boolean }
): Promise<ProductRef[]> {
  const gid = toCollectionGid(collectionId);
  const products: ProductRef[] = [];
  let after: string | null = null;

  for (;;) {
    const first = Math.min(
      STOREFRONT_PAGE_SIZE,
      options.limit ? options.limit - products.length : STOREFRONT_PAGE_SIZE
    );
    if (first <= 0) break;

    const data: CollectionProductsPage = await storefrontGraphql(
      cfg,
      collectionProductsQuery(cfg),
      {
        id: gid,
        first,
        after,
        sortKey: options.sortKey ?? "BEST_SELLING",
      }
    );

    if (!data.collection) {
      throw new Error(`SHOPLINE collection not found: ${collectionId}`);
    }

    const { edges, pageInfo } = data.collection.products;
    for (const edge of edges) {
      products.push({
        id: edge.node.id,
        handle: edge.node.handle,
      });
    }

    if (options.limit && products.length >= options.limit) {
      return products.slice(0, options.limit);
    }

    if (!options.paginateAll || !pageInfo.hasNextPage) break;
    after = pageInfo.endCursor;
  }

  return products;
}

interface ShoplineProduct {
  id: string;
  handle?: string;
  sales?: number;
}

/** Admin 分页拉取（仅作 Storefront 不可用时的回退） */
async function fetchCollectionProductsAdmin(
  cfg: ShoplineApiConfig,
  collectionId: string,
  limit?: number
): Promise<ProductRef[]> {
  const products: ShoplineProduct[] = [];
  let pageInfo: string | null = null;

  for (;;) {
    const params = new URLSearchParams({ limit: "100" });
    if (pageInfo) params.set("page_info", pageInfo);

    const res = await fetch(
      `${adminBase(cfg)}/products/collections/${collectionId}/products.json?${params}`,
      {
        headers: { Authorization: `Bearer ${cfg.adminAccessToken}` },
      }
    );

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`SHOPLINE collection products ${res.status}: ${text}`);
    }

    const json = (await res.json()) as { products?: ShoplineProduct[] };
    const batch = json.products ?? [];
    products.push(...batch);

    if (limit && products.length >= limit) {
      return products.slice(0, limit).map((p) => ({
        id: String(p.id),
        handle: p.handle,
      }));
    }

    pageInfo = parseLinkHeader(res.headers.get("link"));
    if (!pageInfo || batch.length === 0) break;
  }

  return products.map((p) => ({
    id: String(p.id),
    handle: p.handle,
  }));
}

async function adminFetch<T>(
  cfg: ShoplineApiConfig,
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${adminBase(cfg)}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.adminAccessToken}`,
      ...init?.headers,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`SHOPLINE Admin API ${res.status}: ${text}`);
  }

  return res.json() as Promise<T>;
}

export const shoplineAdapter: PlatformAdapter = {
  async fetchSourceTopN(config) {
    const cfg = shoplineConfig(config);
    const id = config.sourceCollection;

    return withRetry(async () => {
      try {
        return await fetchCollectionProductsStorefront(cfg, id, {
          limit: config.topN,
          sortKey: "BEST_SELLING",
        });
      } catch (err) {
        console.warn(
          "[shopline] Storefront fetch source failed, falling back to Admin:",
          err
        );
        const all = await fetchCollectionProductsAdmin(cfg, id);
        return all.slice(0, config.topN);
      }
    });
  },

  async fetchTargetAll(config) {
    const cfg = shoplineConfig(config);
    const id = config.targetCollection;

    return withRetry(async () => {
      try {
        return await fetchCollectionProductsStorefront(cfg, id, {
          paginateAll: true,
          sortKey: "BEST_SELLING",
        });
      } catch (err) {
        console.warn(
          "[shopline] Storefront fetch target failed, falling back to Admin:",
          err
        );
        return fetchCollectionProductsAdmin(cfg, id);
      }
    });
  },

  async listCollections(config) {
    const cfg = shoplineConfig(config);

    try {
      const data = await storefrontGraphql<{
        collections: {
          edges: { node: { id: string; handle: string; title: string } }[];
        };
      }>(cfg, collectionsQuery(cfg), { first: 50 });

      return data.collections.edges.map((e) => ({
        id: toAdminProductId(e.node.id),
        handle: e.node.handle,
        title: e.node.title,
      }));
    } catch (err) {
      console.warn(
        "[shopline] Storefront list collections failed, falling back to Admin:",
        err
      );
      const json = await adminFetch<{
        smart_collections?: { id: string; handle: string; title: string }[];
      }>(cfg, "/products/smart_collections.json?limit=50");

      return (json.smart_collections ?? []).map((c) => ({
        id: String(c.id),
        handle: c.handle,
        title: c.title,
      }));
    }
  },

  async setMetafield(config, product, metafield) {
    const cfg = shoplineConfig(config);
    const ownerId = toAdminProductId(product.id);

    await withRetry(async () => {
      const existing = await adminFetch<{
        metafields?: { id: string; namespace: string; key: string }[];
      }>(
        cfg,
        `/products/${ownerId}/metafields.json?namespace=${encodeURIComponent(metafield.namespace)}&key=${encodeURIComponent(metafield.key)}`
      );

      const list = Array.isArray(existing.metafields) ? existing.metafields : [];
      const found = list.find(
        (m) => m.namespace === metafield.namespace && m.key === metafield.key
      );

      if (found) {
        await adminFetch(
          cfg,
          `/products/${ownerId}/metafields/${found.id}.json`,
          {
            method: "PUT",
            body: JSON.stringify({
              metafield: {
                id: found.id,
                namespace: metafield.namespace,
                key: metafield.key,
                value: metafield.value,
                type: "single_line_text_field",
              },
            }),
          }
        );
      } else {
        await adminFetch(cfg, `/products/${ownerId}/metafields.json`, {
          method: "POST",
          body: JSON.stringify({
            metafield: {
              namespace: metafield.namespace,
              key: metafield.key,
              value: metafield.value,
              type: "single_line_text_field",
            },
          }),
        });
      }
    });
  },

  async clearMetafield(config, product, namespace, key) {
    const cfg = shoplineConfig(config);
    const ownerId = toAdminProductId(product.id);

    await withRetry(async () => {
      const existing = await adminFetch<{
        metafields?: { id: string; namespace: string; key: string }[];
      }>(
        cfg,
        `/products/${ownerId}/metafields.json?namespace=${encodeURIComponent(namespace)}&key=${encodeURIComponent(key)}`
      );

      const list = Array.isArray(existing.metafields) ? existing.metafields : [];
      const found = list.find(
        (m) => m.namespace === namespace && m.key === key
      );

      if (!found) return;

      await adminFetch(cfg, `/products/${ownerId}/metafields/${found.id}.json`, {
        method: "PUT",
        body: JSON.stringify({
          metafield: {
            id: found.id,
            namespace,
            key,
            value: "",
            type: "single_line_text_field",
          },
        }),
      });
    });
  },
};
