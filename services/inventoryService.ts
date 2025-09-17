// src/services/inventoryService.ts
import api from "./api";
class inventoryService {

    createCustomer(id: string, tenantId: string, fd: FormData) {
        let res;
        try {
            res = api.post("/inventory-service/api/Customer/Create", fd, {
                headers: {
                    "Content-Type": "multipart/form-data",
                    Accept: "application/json",
                    id: id,
                    "X-Tenant-ID": tenantId
                },
            });
        } catch (e) {
            console.log("log error here :", e);
            throw new Error();

        }


        return res;
    }

    getCustomers(data: any, id: string, tenantId: string) {
        return api.post("/inventory-service/api/Inventory/global/Customer-info", data, {
            headers: {
                id: id,
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json"
            },
        });
    }

    getCustomerById(customerId: string) {
        return api.get(`/inventory-service/api/Customer/GetById?id=${customerId}`);
    }

    updateCustomer(customerId: string, data: any) {
        return api.put(`/inventory-service/api/Customer/Updatedby/${customerId}`, data);
    }

    deleteCustomer(customerId: string) {
        return api.delete(`/inventory-service/api/Customer?customerId=${customerId}`);
    }

    getProducts(data: any, id: string, tenantId: string) {
        return api.post("/inventory-service/api/Inventory/global/Products-info", data, {
            headers: {
                id: id,
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json"
            },
        });
    }

    getProductById(id: string, tenantId: string, filterData: any) {
        return api.post(`/inventory-service/api/Inventory/global/GetProductDetails-info`, filterData, {
            headers: {
                "Content-Type": "application/json"
                , "Accept": "application/json",
                "id": id,
                "X-Tenant-ID": tenantId
            },
        });
    }

    // Product APIs
    createProduct(id: string, tenantId: string, data: FormData) {
        return api.post("/inventory-service/api/Product/Create", data, {
            headers: {
                "Content-Type": "multipart/form-data",
                Accept: "application/json",
                id: id,
                "X-Tenant-ID": tenantId
            }
        });
    }

    updateProduct(id: string, tenantId: string, productId: string, data: any) {
        return api.put(`/inventory-service/api/Product/Updatedby/${productId}`, data, {
            headers: {
                "Content-Type": "multipart/form-data",
                "Accept": "application/json",
                "id": id,
                "X-Tenant-ID": tenantId
            },
        });
    }


    deleteProduct(productId: string) {
        console.log(productId);
        return api.delete(`/inventory-service/api/Product?productId=${productId}`);
    }
    // Inventory APIs
    getAllUnits() {
        return api.get("/inventory-service/api/Unit/GetAll");
    }

    getCategoriesInfo() {
        return api.get("/inventory-service/api/Inventory/global/Categories-info");
    }

    getParentCategories() {
        return api.get("/inventory-service/api/Category/GetParentCategoryIDAll");
    }
    getUserTenants() {
        return api.get("/tenant-service/api/Tenant/user-tenants");
    }

    getTenantById(tenantId: string) {
        return api.get(`/tenant-service/api/Tenant/${tenantId}`);
    }
}

export default new inventoryService();
