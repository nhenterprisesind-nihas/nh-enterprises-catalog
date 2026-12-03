"use client";

import Link from "next/link";
import ProductImage from "@/components/ProductImage";
import {
  getDisplayedProductPrice,
  Product,
  useCart,
} from "@/context/CartContext";

export default function ProductRecommendationCard({
  product,
}: {
  product: Product;
}) {
  const { wholesaleMode, wholesalePrices } = useCart();
  const displayedPrice = getDisplayedProductPrice(
    product,
    wholesaleMode,
    wholesalePrices
  );
  const hasWholesalePrice =
    wholesaleMode && typeof wholesalePrices[product.id] === "number";

  return (
    <Link
      href={`/product/${product.id}`}
      prefetch={false}
      className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="aspect-square bg-gray-100">
        {product.images[0] && (
          <ProductImage
            key={product.images[0]}
            src={product.images[0]}
            alt={product.name}
            width={320}
            height={320}
            loading="lazy"
            className="h-full w-full object-cover"
            placeholderClassName="flex h-full w-full items-center justify-center bg-gray-100 px-2 text-center text-xs text-gray-500"
          />
        )}
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 text-sm font-medium text-gray-900">
          {product.name}
        </h3>
        {Number.isFinite(displayedPrice) && displayedPrice > 0 && (
          <div className="mt-1">
            {wholesaleMode && (
              <span className="block text-xs font-medium text-brand-dark">
                {hasWholesalePrice ? "Wholesale" : "Standard price"}
              </span>
            )}
            <span className="text-sm font-semibold text-brand-dark">
              ₹{displayedPrice.toLocaleString("en-IN")}
            </span>
            <span className="ml-2 text-xs text-gray-400 line-through">
              ₹{product.mrp.toLocaleString("en-IN")}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
