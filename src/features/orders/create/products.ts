import type { Setup } from './schemas';

/** Something the store sells, down to its size or colour. */
export type Product = {
  variantId: string;
  title: string;
  price: number;
  sku: string;
  stock: number | null;
  image?: string | null;
};
export type Line = { product: Product; quantity: number };

export const MOST_OF_ONE = 999;
/** What the server takes in one order. */
export const MOST_LINES = 50;
const SHOWN = 8;

export const productsOf = ({ products }: Setup): Product[] =>
  products.flatMap(({ title, image, variants }) =>
    variants.map((variant) => ({
      variantId: variant.id,
      title: variant.title ? `${title} (${variant.title})` : title,
      price: variant.price,
      sku: variant.sku ?? '',
      stock: variant.stock ?? null,
      image,
    })),
  );

/** The first products with every word typed in their name or SKU. */
export function findProducts(products: Product[], typed: string): Product[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const matches = ({ title, sku }: Product) => {
    const text = `${title} ${sku}`.toLowerCase();
    return words.every((word) => text.includes(word));
  };
  return products.filter(matches).slice(0, SHOWN);
}

/** Sets how many of a product are ordered; none takes it out. */
export function withQuantity(lines: Line[], product: Product, quantity: number): Line[] {
  const isThis = (line: Line) => line.product.variantId === product.variantId;
  if (quantity < 1) return lines.filter((line) => !isThis(line));
  const line = { product, quantity: Math.min(quantity, MOST_OF_ONE) };
  return lines.some(isThis) ? lines.map((one) => (isThis(one) ? line : one)) : [...lines, line];
}

export const isShort = ({ product, quantity }: Line) =>
  product.stock !== null && quantity > product.stock;
