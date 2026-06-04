import { z } from "zod";
import { DEFAULT_STOREFRONT_CONTEXT } from "../core/context.js";

const storefrontContextSchema = z.object({
  country: z.string().min(1).default(DEFAULT_STOREFRONT_CONTEXT.country),
  language: z.string().min(1).default(DEFAULT_STOREFRONT_CONTEXT.language),
  saleChannel: z.string().min(1).default(DEFAULT_STOREFRONT_CONTEXT.saleChannel),
});

const shoplineApiSchema = z.object({
  storeHandle: z.string().min(1),
  storefrontAccessToken: z.string().min(1),
  adminAccessToken: z.string().min(1),
  apiVersion: z.string().optional().default("v20260901"),
  storefrontContext: storefrontContextSchema.optional().default(
    DEFAULT_STOREFRONT_CONTEXT
  ),
});

export const taskBodySchema = z.object({
  taskName: z.string().min(1),
  enabled: z.boolean().default(true),
  sourceCollection: z.string().min(1),
  targetCollection: z.string().min(1),
  topN: z.number().int().positive().max(250),
  metafieldNamespace: z.string().min(1),
  metafieldKey: z.string().min(1),
  metafieldValue: z.string(),
  cron: z.string().min(1),
  apiConfig: shoplineApiSchema,
});

export type TaskBody = z.infer<typeof taskBodySchema>;
