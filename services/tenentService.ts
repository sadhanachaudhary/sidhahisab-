import api from "./api";

class tenantService {
    getTenantDetails(tenantId: string) {
        return api.get(`/tenant-service/api/Tenant/${tenantId}`);
    }
}
export default new tenantService();


