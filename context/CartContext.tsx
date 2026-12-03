"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { supabase } from "@/lib/supabase";

export interface Product {
  id: string;
  name: string;
  description?: string;
  category: string;
  mrp: number;
  retail_price: number;
  images: string[];
  stock: number;
  originalRowIndex: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  priceType: "retail";
}

export interface WholesaleMembership {
  eligible: boolean;
  status: "requested" | "active" | "revoked" | null;
  validUntil: string | null;
  daysLeft: number | null;
  rules: {
    minOrderValue: number;
    membershipFee: number;
    membershipMonths: number;
  };
}

interface SavedCartItem {
  name: string;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, quantity: number) => void;
  removeFromCart: (productName: string) => void;
  updateQuantity: (productName: string, quantity: number) => void;
  clearCart: () => void;
  reconcileProducts: (products: Product[]) => void;
  cartNotice: string | null;
  dismissCartNotice: () => void;
  wholesaleMembership: WholesaleMembership | null;
  wholesaleStatusLoaded: boolean;
  wholesaleMode: boolean;
  wholesalePrices: Readonly<Record<string, number>>;
  wholesaleModeLoading: boolean;
  wholesaleModeError: string | null;
  enableWholesaleMode: () => Promise<boolean>;
  disableWholesaleMode: () => void;
  totalItems: number;
  totalAmount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "nh-cart-v1";
const CART_UPDATE_NOTICE =
  "Some items in your cart were updated because prices or stock changed.";
const PRICE_MODE_STORAGE_KEY = "nh-price-mode";

export function getDisplayedProductPrice(
  product: Product,
  wholesaleMode: boolean,
  wholesalePrices: Readonly<Record<string, number>>
): number {
  return wholesaleMode
    ? wholesalePrices[product.id] ?? product.retail_price
    : product.retail_price;
}

function isWholesaleMembership(value: unknown): value is WholesaleMembership {
  if (typeof value !== "object" || value === null) return false;
  const membership = value as Partial<WholesaleMembership>;
  const rules = membership.rules;
  return (
    typeof membership.eligible === "boolean" &&
    (membership.status === null ||
      membership.status === "requested" ||
      membership.status === "active" ||
      membership.status === "revoked") &&
    (membership.validUntil === null || typeof membership.validUntil === "string") &&
    (membership.daysLeft === null || typeof membership.daysLeft === "number") &&
    typeof rules === "object" &&
    rules !== null &&
    typeof rules.minOrderValue === "number" &&
    typeof rules.membershipFee === "number" &&
    typeof rules.membershipMonths === "number"
  );
}

export function getAvailableStock(stock: unknown): number {
  const parsedStock =
    typeof stock === "number"
      ? stock
      : typeof stock === "string" && stock.trim() !== ""
        ? Number(stock)
        : 0;

  return Number.isFinite(parsedStock) ? Math.max(0, Math.floor(parsedStock)) : 0;
}

function clampQuantity(quantity: number, stock: number): number {
  if (stock < 1) return 0;

  const parsedQuantity = Number.isFinite(quantity) ? Math.floor(quantity) : 1;
  return Math.min(Math.max(parsedQuantity, 1), stock);
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [productsReconciled, setProductsReconciled] = useState(false);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [authUserId, setAuthUserId] = useState<string | null | undefined>(
    undefined
  );
  const [wholesaleMembership, setWholesaleMembership] =
    useState<WholesaleMembership | null>(null);
  const [wholesaleStatusLoaded, setWholesaleStatusLoaded] = useState(false);
  const [wholesaleMode, setWholesaleMode] = useState(false);
  const [wholesalePrices, setWholesalePrices] = useState<
    Readonly<Record<string, number>>
  >({});
  const [wholesaleModeLoading, setWholesaleModeLoading] = useState(false);
  const [wholesaleModeError, setWholesaleModeError] = useState<string | null>(
    null
  );
  const savedItemsRef = useRef<SavedCartItem[]>([]);
  const productsRef = useRef<Product[] | null>(null);
  const isHydratedRef = useRef(false);
  const currentUserIdRef = useRef<string | null>(null);
  const statusRequestRef = useRef(0);
  const pricesUserIdRef = useRef<string | null>(null);
  const pricesLoadedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const updateUserId = (userId: string | null) => {
      if (currentUserIdRef.current !== userId) {
        setWholesaleMode(false);
        setWholesaleMembership(null);
        setWholesaleStatusLoaded(userId === null);
        setWholesalePrices({});
        setWholesaleModeError(null);
        pricesLoadedRef.current = false;
        pricesUserIdRef.current = null;
      }
      currentUserIdRef.current = userId;
      setAuthUserId(userId);
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const userId = session?.user.id ?? null;
      updateUserId(userId);
    });

    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!active) return;
        const userId = error ? null : data.user?.id ?? null;
        updateUserId(userId);
      })
      .catch(() => {
        if (!active) return;
        updateUserId(null);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadWholesalePricesForUser = useCallback(
    async (userId: string): Promise<boolean> => {
      if (pricesLoadedRef.current && pricesUserIdRef.current === userId) {
        return true;
      }

      setWholesaleModeError(null);
      setWholesaleModeLoading(true);
      try {
        const response = await fetch("/api/wholesale/prices", {
          cache: "no-store",
        });
        const result: unknown = await response.json();
        if (!response.ok || typeof result !== "object" || result === null) {
          throw new Error("Unable to load wholesale prices.");
        }

        const prices = (result as { prices?: unknown }).prices;
        if (
          typeof prices !== "object" ||
          prices === null ||
          Array.isArray(prices)
        ) {
          throw new Error("Wholesale prices response is invalid.");
        }
        const safePrices: Record<string, number> = {};
        for (const [id, price] of Object.entries(prices)) {
          if (typeof price === "number" && Number.isFinite(price) && price > 0) {
            safePrices[id] = price;
          }
        }
        if (currentUserIdRef.current !== userId) return false;
        setWholesalePrices(safePrices);
        pricesUserIdRef.current = userId;
        pricesLoadedRef.current = true;
        return true;
      } catch {
        setWholesaleModeError(
          "Wholesale prices couldn't be loaded. Please try again."
        );
        return false;
      } finally {
        setWholesaleModeLoading(false);
      }
    },
    []
  );

  const enableWholesaleMode = useCallback(async (): Promise<boolean> => {
    if (!wholesaleMembership?.eligible || !authUserId) return false;

    setWholesaleModeError(null);
    setWholesaleModeLoading(true);
    try {
      const pricesLoaded = await loadWholesalePricesForUser(authUserId);
      if (!pricesLoaded) return false;
      if (currentUserIdRef.current !== authUserId) return false;
      setWholesaleMode(true);
      try {
        window.localStorage.setItem(PRICE_MODE_STORAGE_KEY, "wholesale");
      } catch {
        // Keep the selected mode for this session if storage is unavailable.
      }
      return true;
    } catch {
      setWholesaleModeError("Wholesale prices couldn't be loaded. Please try again.");
      return false;
    } finally {
      setWholesaleModeLoading(false);
    }
  }, [authUserId, loadWholesalePricesForUser, wholesaleMembership]);

  const disableWholesaleMode = useCallback(() => {
    setWholesaleMode(false);
    setWholesaleModeError(null);
    try {
      window.localStorage.setItem(PRICE_MODE_STORAGE_KEY, "retail");
    } catch {
      // The retail selection still applies for this session.
    }
  }, []);

  useEffect(() => {
    const requestId = ++statusRequestRef.current;
    setWholesaleMode(false);
    setWholesaleModeError(null);
    setWholesaleMembership(null);
    setWholesaleStatusLoaded(!authUserId);
    setWholesalePrices({});
    pricesLoadedRef.current = false;
    pricesUserIdRef.current = null;

    if (!authUserId) {
      return;
    }

    void (async () => {
      try {
        const response = await fetch("/api/wholesale/status", {
          cache: "no-store",
        });
        const result: unknown = await response.json();
        if (!response.ok || !isWholesaleMembership(result)) {
          throw new Error("Unable to load wholesale membership.");
        }
        if (
          statusRequestRef.current !== requestId ||
          currentUserIdRef.current !== authUserId
        ) {
          return;
        }

        setWholesaleMembership(result);
        setWholesaleStatusLoaded(true);
        if (result.eligible) {
          let savedMode = "";
          try {
            savedMode = window.localStorage.getItem(PRICE_MODE_STORAGE_KEY) ?? "";
          } catch {
            savedMode = "";
          }
          if (savedMode === "wholesale") {
            if (await loadWholesalePricesForUser(authUserId)) {
              if (currentUserIdRef.current === authUserId) {
                setWholesaleMode(true);
              }
            }
          }
        }
      } catch {
        if (statusRequestRef.current === requestId) {
          setWholesaleMembership(null);
          setWholesaleStatusLoaded(true);
        }
      }
    })();
  }, [authUserId, loadWholesalePricesForUser]);

  const reconcileSavedItems = useCallback((products: Product[]) => {
    const productsByName = new Map(
      products.map((product) => [product.name.trim().toLowerCase(), product])
    );
    let itemsWereUpdated = false;
    const reconciledItems: CartItem[] = [];

    for (const savedItem of savedItemsRef.current) {
      const product = productsByName.get(savedItem.name.trim().toLowerCase());
      const availableStock = product ? getAvailableStock(product.stock) : 0;
      if (!product || availableStock === 0) {
        itemsWereUpdated = true;
        continue;
      }

      const quantity = clampQuantity(savedItem.quantity, availableStock);
      if (quantity !== savedItem.quantity) {
        itemsWereUpdated = true;
      }
      reconciledItems.push({
        product,
        quantity,
        priceType: "retail",
      });
    }

    savedItemsRef.current = reconciledItems.map((item) => ({
      name: item.product.name.trim(),
      quantity: item.quantity,
    }));
    setItems(reconciledItems);
    if (itemsWereUpdated) {
      setCartNotice(CART_UPDATE_NOTICE);
    }
  }, []);

  const reconcileProducts = useCallback(
    (products: Product[]) => {
      productsRef.current = products;
      setProductsReconciled(true);
      if (isHydratedRef.current) {
        reconcileSavedItems(products);
      }
    },
    [reconcileSavedItems]
  );

  useEffect(() => {
    let savedItems: SavedCartItem[] = [];
    try {
      const storedCart = window.localStorage.getItem(CART_STORAGE_KEY);
      if (storedCart !== null) {
        const parsed: unknown = JSON.parse(storedCart);
        if (Array.isArray(parsed)) {
          savedItems = parsed.filter(
            (item): item is SavedCartItem =>
              typeof item === "object" &&
              item !== null &&
              "name" in item &&
              typeof item.name === "string" &&
              item.name.trim() !== "" &&
              "quantity" in item &&
              typeof item.quantity === "number" &&
              Number.isFinite(item.quantity) &&
              item.quantity > 0
          );
        }
      }
    } catch {
      savedItems = [];
    }

    savedItemsRef.current = savedItems.map((item) => ({
      name: item.name.trim(),
      quantity: Math.floor(item.quantity),
    }));
    isHydratedRef.current = true;
    setIsHydrated(true);

    if (productsRef.current) {
      reconcileSavedItems(productsRef.current);
    }
  }, [reconcileSavedItems]);

  useEffect(() => {
    if (!isHydrated || !productsReconciled) return;

    try {
      if (items.length === 0) {
        savedItemsRef.current = [];
        window.localStorage.removeItem(CART_STORAGE_KEY);
        return;
      }

      const minimalCart = items.map((item) => ({
        name: item.product.name.trim(),
        quantity: item.quantity,
      }));
      savedItemsRef.current = minimalCart;
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(minimalCart));
    } catch {
      // Storage may be unavailable in private browsing; keep the in-memory cart.
    }
  }, [items, isHydrated, productsReconciled]);

  const addToCart = useCallback(
    (product: Product, quantity: number) => {
      const availableStock = getAvailableStock(product.stock);
      if (availableStock === 0) return;

      setItems((prev) => {
        const existing = prev.find((item) => item.product.name === product.name);
        if (existing) {
          return prev.map((item) =>
            item.product.name === product.name
              ? {
                  ...item,
                  product,
                  quantity: clampQuantity(item.quantity + quantity, availableStock),
                }
              : item
          );
        }
        return [
          ...prev,
          {
            product,
            quantity: clampQuantity(quantity, availableStock),
            priceType: "retail",
          },
        ];
      });
    },
    []
  );

  const removeFromCart = useCallback((productName: string) => {
    setItems((prev) => prev.filter((item) => item.product.name !== productName));
  }, []);

  const updateQuantity = useCallback((productName: string, quantity: number) => {
    setItems((prev) =>
      prev.flatMap((item) => {
        if (item.product.name !== productName) return [item];

        const availableStock = getAvailableStock(item.product.stock);
        if (availableStock === 0) return [];

        return [{ ...item, quantity: clampQuantity(quantity, availableStock) }];
      })
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    savedItemsRef.current = [];
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Storage may be unavailable in private browsing; the in-memory cart is still cleared.
    }
  }, []);

  const dismissCartNotice = useCallback(() => {
    setCartNotice(null);
  }, []);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  const totalAmount = items.reduce(
    (sum, item) =>
      sum +
      getDisplayedProductPrice(
        item.product,
        wholesaleMode,
        wholesalePrices
      ) *
        item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        reconcileProducts,
        cartNotice,
        dismissCartNotice,
        wholesaleMembership,
        wholesaleStatusLoaded,
        wholesaleMode,
        wholesalePrices,
        wholesaleModeLoading,
        wholesaleModeError,
        enableWholesaleMode,
        disableWholesaleMode,
        totalItems,
        totalAmount,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
