// src/services/inventoryService.ts
import api from "./api";
class inventoryService {

    createCustomer(fd: FormData, tenantId: string,) {
        let res;
        try {
            res = api.post("/inventory-service/api/Customer/Create", fd, {
                headers: {
                    "Content-Type": "multipart/form-data",
                    Accept: "application/json",
                    "X-Tenant-ID": tenantId
                },
            });
        } catch (e) {
            console.log("log error here :", e);
            throw new Error();

        }


        return res;
    }

    getCustomers(data: any, tenantId: string) {
        return api.post("/inventory-service/api/Inventory/global/Customer-info", data, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json"
            },
        });
    }

    getCustomerById(customerId: string, tenantId: string) {
        return api.get(`/inventory-service/api/Customer/GetById?id=${customerId}`, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            }
        });
    }

    // services/inventoryService.ts  (add this next to your other calls)
getTransactions(filter: any, tenantId: string) {
  return api.post(
    "/inventory-service/api/Inventory/global/Transactions-info",
    filter,
    {
      headers: {
        "X-Tenant-ID": tenantId,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    }
  );
}

    updateCustomer(customerId: string, data: any, tenantId: string) {
        return api.put(`/inventory-service/api/Customer/Updatedby/${customerId}`, data, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "multipart/form-data",
                Accept: "application/json",
            }
        });
    }

    deleteCustomer(customerId: string, tenantId: string) {
        return api.delete(`/inventory-service/api/Customer?customerId=${customerId}`, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            }
        });
    }

    getProducts(data: any, tenantId: string) {
        return api.post("/inventory-service/api/Inventory/global/Products-info", data, {
            headers: {
                Accept: "*",
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
            },
        });
    }

    getProductById(tenantId: string, filterData: any) {
        return api.post(`/inventory-service/api/Inventory/global/GetProductDetails-info`, filterData, {
            headers: {
                "Content-Type": "application/json"
                , "Accept": "application/json",
                "X-Tenant-ID": tenantId
            },
        });
    }

    // Product APIs
    createProduct(tenantId: string, data: FormData) {
        return api.post("/inventory-service/api/Product/Create", data, {
            headers: {
                "Content-Type": "multipart/form-data",
                Accept: "application/json",
                "X-Tenant-ID": tenantId
            }
        });
    }

    updateProduct(tenantId: string, productId: string, data: any) {
        return api.put(`/inventory-service/api/Product/Updatedby/${productId}`, data, {
            headers: {
                "Content-Type": "multipart/form-data",
                "Accept": "application/json",
                "X-Tenant-ID": tenantId
            },
        });
    }


    deleteProduct(productId: string, tenantId: string) {
        console.log(productId);
        return api.delete(`/inventory-service/api/Product?productId=${productId}`, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            }
        });
    }
    // Inventory APIs
    getAllUnits(tenantId: any) {
        return api.get("/inventory-service/api/Unit/GetAll", {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            }
        });
    }

    getCategoriesInfo(tenantId: string) {
        return api.get("/inventory-service/api/Inventory/global/Categories-info", {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            }
        });
    }

    getParentCategories(tenantId: string) {
        return api.get("/inventory-service/api/Category/GetParentCategoryIDAll", {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            }
        });
    }
    getUserTenants(tenantId: string) {
        return api.get("/tenant-service/api/Tenant/user-tenants", {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            }
        });
    }

    getTenantById(tenantId: string) {
        return api.get(`/tenant-service/api/Tenant/${tenantId}`);
    }

    getDashboardKPI(tenantId: string, filterData: any) {
        return api.post("/inventory-service/api/Inventory/global/Dashboard_KAPI", filterData, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json",
                Accept: "application/json",
            },
        });
    }
}

export default new inventoryService();
