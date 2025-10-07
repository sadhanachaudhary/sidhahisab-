import api from "./api";

class tenantService {

    getTenantDetails(tenantId: string) {
        return api.get(`/tenant-service/api/Tenant/${tenantId}`);
    }


    updateTenantDetails(tenantId: string, data: any) {
        return api.put(`/tenant-service/api/Tenant/${tenantId}`, data, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "multipart/form-data",
                Accept: "application/json",
            }
        });
    }
}
export default new tenantService();


