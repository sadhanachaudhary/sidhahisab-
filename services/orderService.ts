import AsyncStorage, { useAsyncStorage } from "@react-native-async-storage/async-storage";
import api from "./api";
class orderService {
    requestOrder(tenantId: string, payload: any) {
        return api.post("/order-service/api/Order/RequestOrder", payload, {

            headers: {

                Accept: "application/json",
                "Content-Type": "application/json",
                "X-Tenant-ID": tenantId,
            },
        });
    }
    updateOrder(tenantId: string, orderId: string, payload: any) {
        return api.put(`/order-service/api/Order/${orderId}`, payload, {
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                "X-Tenant-ID": tenantId,
            },
        });
    }

    getOrdersInfo(data: any, tenantId: string) {
        return api.post("/inventory-service/api/Inventory/global/Orders-info", data, {
            headers: {
                "X-Tenant-ID": tenantId,
                "Content-Type": "application/json"
            },
        });
    }

    getAllOrders() {
        return api.get("/order-service/api/Order/GetAllAsync");
    }

    getAllOrdersDetails() {
        return api.get("/order-service/api/Order/GetAllOrdersDetails");
    }

    invoiceHtml(tenantId: string, orderId: number) {
        return api.get(`/nventory-service/api/Invoicehtml/${orderId}`, {
            headers: {
                Accept: "text/plain",
                'X-Tenant-ID': tenantId,
            },
            responseType: "text",
        });

    }
    async iinvoiceHtml(tenantId: string, orderId: number) {
          const token = await AsyncStorage.getItem('token');
        return api.get(`/inventory-service/api/Invoicehtml/${orderId}`, {
            headers: {
                Accept: "text/plain",
                "X-Tenant-ID": tenantId,
                Authorization: `Bearer ${token}`,
            },
            responseType: "text",
            transformResponse: (v) => v,
        });
    }


    getOrderDetails(tenantId: string, orderId: number) {
        return api.get(`/order-service/api/Order/${orderId}`, {
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-Tenant-ID': tenantId,
            },
        });

    }

    deleteOrder(orderId: number) {
        return api.delete(`/order-service/api/Order/${orderId}`);
    }

    updateOrderStatus(tenantId: string, orderId: string, status: string) {
        return api.put(`/order-service/api/Order/${orderId}/status`, { status }, {
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                "X-Tenant-ID": tenantId,
            },
        });
    }
}

export default new orderService();
