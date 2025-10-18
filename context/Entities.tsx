// src/context/Entities.tsx
import { getSelectedTenant } from "@/services/TenantService";
import { default as inventoryService, default as partnerService } from "@/services/inventoryService";
import orderService from "@/services/orderService";
import tenentService from "@/services/tenentService";
import { createEntityContext } from "./createEntityContext";

/* ---------- PRODUCTS ---------- */
async function loadProducts() {
  const tenant = await getSelectedTenant();
  const filter = {
    columns: "*",
    pageNumber: 1,
    pageSize: 1000,
    sortData: "CreatedDate desc",
    additionalWhere: "(Isdeleted LIKE '0')",
    qID: 0,
    searchParams: "[]",
    tableName: "",
    sortBy: "DESC",
  };
  const res = await inventoryService.getProducts(filter, tenant.TenantID);
  return res?.data?.results ?? [];
}
export const Products = createEntityContext<any>(loadProducts);

/* ---------- PARTNERS (CUSTOMERS) ---------- */
async function loadPartners() {
  const tenant = await getSelectedTenant();
  const filter = {
    columns: "*",
    pageNumber: 1,
    pageSize: 1000,
    sortData: "",
    additionalWhere: `(IsDeleted LIKE '0')`,
    searchParams: "[]",
    tableName: "",
    sortBy: "DESC",
    qID: 0,
  };
  // if you have a separate partnerService, import and use it here
  const res = await partnerService.getCustomers?.(filter, tenant.TenantID) ?? [];
  return res?.data?.results ?? res?.data ?? [];
}
export const Partners = createEntityContext<any>(loadPartners);

/* ---------- ORDERS ---------- */
async function loadOrders() {
  const tenant = await getSelectedTenant();
  const filter = {
    columns: "*",
    pageNumber: 1,
    pageSize: 1000,
    sortData: "",
    additionalWhere: "",
    searchParams: "[]",
    tableName: "",
    sortBy: "DESC",
    qID: 0,
  };
  const res = await orderService.getOrdersInfo(filter, tenant.TenantID);
  return res?.data?.results ?? [];
}
export const Orders = createEntityContext<any>(loadOrders);

/* ---------- PROFILE (tenant details) ---------- */
async function loadProfile() {
  const sel = await getSelectedTenant();
  const tenantRef = sel?.TenantID;
  if (!tenantRef) return [];
  const res = await tenentService.getTenantDetails(tenantRef);
  const payload = res?.data ?? {};
  const tenant = payload?.tenant ?? payload;
  return tenant ? [tenant] : [];
}
export const Profile = createEntityContext<any>(loadProfile);
