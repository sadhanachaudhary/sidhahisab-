import api from "./api";
class orderService {
    requestOrder(payload: any) {
        return api.post("/order-service/api/Order/RequestOrder", payload, {
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
            },
        });
    }

    getOrdersInfo() {
        return api.get("/order-service/api/Order");
    }
    getAllOrders() {
        return api.get("/order-service/api/Order/GetAllAsync");
    }

    getAllOrdersDetails() {
        return api.get("/order-service/api/Order/GetAllOrdersDetails");
    }

    getOrderDetails(orderId: number) {
        return api.get(`/order-service/api/Order/${orderId}`);
    }

    deleteOrder(orderId: number) {
        return api.delete(`/order-service/api/Order/${orderId}`);
    }
}

export default new orderService();
