// // src/context/ProductsContext.tsx
// import { getSelectedTenant } from "@/services/TenantService";
// import inventoryService from "@/services/inventoryService";
// import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// export type APIProduct = {
//   Product_Id: number;
//   Product_Name: string;
//   Product_Price?: number | null;
//   Product_Description?: string | null;
//   Product_IsActive?: boolean | null;
//   HSNCode?: string | null;
//   UnitName?: string | null;
//   Inventory_Quantity?: number | null;
//   ImagePath?: string | null;
//   Category_Name?: string | null;
// };

// type PagedResponse<T> = {
//   results: T[];
//   currentPage: number;
//   pageCount: number;
//   pageSize: number;
//   rowCount: number;
// };

// type ProductsContextValue = {
//   products: APIProduct[];
//   setProducts: (p: APIProduct[]) => void;
//   pushProduct: (p: APIProduct) => void;
//   updateProduct: (id: number, patch: Partial<APIProduct>) => void;
//   removeProduct: (id: number) => void;
//   updateProductInList: (updatedProduct: APIProduct) => void;  

//   loadingInitial: boolean; // initial preload
//   loading: boolean;        // network fetch in progress

//   // server-driven pagination state
//   page: number;
//   pageCount: number;
//   rowCount: number;
//   pageSize: number;

//   // search state (optional)
//   search: string;
//   setSearch: (s: string) => void;

//   // actions
//   fetchProducts: (page?: number, q?: string) => Promise<void>;
//   deleteProduct: (productId: number) => Promise<void>;

//   refreshIfEmpty: () => Promise<void>;
//   forceRefresh: () => Promise<void>;
// };

// const ProductsContext = createContext<ProductsContextValue | null>(null);

// export const ProductsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
//   const [products, setProducts] = useState<APIProduct[]>([]);
//   const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
//   const [loading, setLoading] = useState<boolean>(false);
//   const [error, setError] = useState<string>("");

//   const [page, setPage] = useState<number>(1);
//   const [pageCount, setPageCount] = useState<number>(1);
//   const [rowCount, setRowCount] = useState<number>(0);
//   const [pageSize] = useState<number>(10);

//   const [search, setSearch] = useState<string>("");
//   // const [localSearch, setLocalSearch] = useState(contextSearch || "");
// const [searching, setSearching] = useState(false); // shows small loading spinner
// const debounceTimer = useRef<NodeJS.Timeout | null>(null);


// const fetchProducts = useCallback(
//   async (pageNumber = 1, q = "") => {
//     if (loading) return; // ⛔ prevent duplicate triggers

//     try {
//       setLoading(true);
//       const tenant = await getSelectedTenant();
//       if (!tenant?.TenantID) throw new Error("Missing tenant");

//       const safeQ = q ? q.replace(/'/g, "''").trim() : "";
//       const additionalWhere =
//         safeQ.length > 0
//           ? `(Product_Name LIKE '%${safeQ}%' OR Category_Name LIKE '%${safeQ}%')`
//           : `(Isdeleted LIKE '0')`;

//       const filterData = {
//         columns: "*",
//         pageNumber,
//         pageSize,
//         sortData: "CreatedDate desc",
//         additionalWhere,
//         searchParams: "[]",
//         tableName: "",
//         sortBy: "DESC",
//         qID: 0,
//       };

//       const res = await inventoryService.getProducts(filterData, tenant.TenantID);
//       const data: PagedResponse<APIProduct> =
//         res?.data ?? {
//           results: [],
//           currentPage: pageNumber,
//           pageCount: 1,
//           pageSize,
//           rowCount: 0,
//         };

//       setPage(Number(data.currentPage ?? pageNumber));
//       setPageCount(Number(data.pageCount ?? 1));
//       setRowCount(Number(data.rowCount ?? (data.results?.length ?? 0)));

//       setProducts((prev) => {
//         if (pageNumber === 1) return data.results ?? [];
//         const existingIds = new Set(prev.map((p) => p.Product_Id));
//         const newItems = (data.results ?? []).filter(
//           (p) => !existingIds.has(p.Product_Id)
//         );
//         return [...prev, ...newItems];
//       });
//     } catch (err) {
//       console.error("ProductsProvider.fetchProducts failed", err);
//       setLoading(false)
//       setError(String(err));
//     } finally {
//       setLoading(false);
//       setLoadingInitial(false);
//     }
//   },
//   [pageSize, loading]
// );

// const updateProductInList = (updatedProduct: APIProduct) => {
//   setProducts((prevProducts) =>
//     prevProducts.map((p) =>
//       p.Product_Id === updatedProduct.Product_Id ? updatedProduct : p
//     )
//   );
// };



//   // const fetchProducts = useCallback(async (pageNumber = 1, q = "") => {
//   //   try {
//   //     setLoading(true);
//   //     const tenant = await getSelectedTenant();
//   //     if (!tenant?.TenantID) throw new Error("Missing tenant");

//   //     const safeQ = q ? q.replace(/'/g, "''").trim() : "";
//   //     const additionalWhere = safeQ.length > 0
//   //       ? `(Product_Name LIKE '%${safeQ}%' OR Category_Name LIKE '%${safeQ}%')`
//   //       : `(Isdeleted LIKE '0')`;

//   //     const filterData = {
//   //       columns: "*",
//   //       pageNumber,
//   //       pageSize,
//   //       sortData: "CreatedDate desc",
//   //       additionalWhere,
//   //       searchParams: "[]",
//   //       tableName: "",
//   //       sortBy: "DESC",
//   //       qID: 0,
//   //     };

//   //     const res = await inventoryService.getProducts(filterData, tenant.TenantID);
//   //     const data: PagedResponse<APIProduct> = res?.data ?? {
//   //       results: [],
//   //       currentPage: pageNumber,
//   //       pageCount: 1,
//   //       pageSize,
//   //       rowCount: 0,
//   //     };

//   //     setProducts(data.results ?? []);
//   //     setPage(Number(data.currentPage ?? pageNumber));
//   //     setPageCount(Number(data.pageCount ?? 1));
//   //     setRowCount(Number(data.rowCount ?? (data.results?.length ?? 0)));
//   //   } catch (err) {
//   //     console.error("ProductsProvider.fetchProducts failed", err);
//   //     // don't throw; keep previous state
//   //   } finally {
//   //     setLoading(false);
//   //     setLoadingInitial(false);
//   //   }
//   // }, [pageSize]);

//   const forceRefresh = useCallback(async () => {
//     await fetchProducts(1, search);
//   }, [fetchProducts, search]);

//   const refreshIfEmpty = useCallback(async () => {
//     if (products.length === 0) {
//       await fetchProducts(1, search);
//     } else {
//       setLoadingInitial(false);
//     }
//   }, [products.length, fetchProducts, search]);

//   const pushProduct = useCallback((p: APIProduct) => {
//     setProducts(prev => {
//       if (prev.find(x => x.Product_Id === p.Product_Id)) return prev;
//       return [p, ...prev];
//     });
//   }, []);

//   const updateProduct = useCallback((id: number, patch: Partial<APIProduct>) => {
//     setProducts(prev => prev.map(x => x.Product_Id === id ? { ...x, ...patch } : x));
//   }, []);

//   const removeProduct = useCallback((id: number) => {
//     setProducts(prev => prev.filter(x => x.Product_Id !== id));
//   }, []);

//   const deleteProduct = useCallback(async (productId: number) => {
//     try {
//       const tenant = await getSelectedTenant();
//       if (!tenant?.TenantID) throw new Error("Missing tenant");
//       await inventoryService.deleteProduct(String(productId), tenant.TenantID);
//       // update cache locally and refetch current page
//       removeProduct(productId);
//       // refetch current page to keep counts in sync with server
//       await fetchProducts(page, search);
//     } catch (err) {
//       console.error("deleteProduct failed", err);
//       throw err;
//     }
//   }, [page, search, fetchProducts, removeProduct]);

//   useEffect(() => {
//     // initial load once
//     fetchProducts(1, search);
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, []); // intentionally empty to run on mount

//   return (
//    <ProductsContext.Provider value={{
//   products,
//   setProducts,
//   pushProduct,
//   updateProduct,
//   removeProduct,
//   loadingInitial,
//   loading,
//   page,
//   pageCount,
//   rowCount,
//   pageSize,
//   search,
//   setSearch,
//   fetchProducts,
//   deleteProduct,
//   refreshIfEmpty,
//   forceRefresh,
//   updateProductInList, // ✅ included here
// }}>

//       {children}
//     </ProductsContext.Provider>
//   );
// };

// export const useProducts = (): ProductsContextValue => {
//   const ctx = useContext(ProductsContext);
//   if (!ctx) throw new Error("useProducts must be used inside ProductsProvider");
//   return ctx;
// };
