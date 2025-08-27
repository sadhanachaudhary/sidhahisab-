// services/NotificationService.ts
import api from "./api";

export type NotificationItem = {
  id: number | string;
  title: string;
  message?: string;
  createdAt: string; // ISO date string
  read: boolean;
  // you can add: type, orderId, deepLink, etc.
};

class NotificationService {
  /** List notifications (optionally pass page/limit if your API supports it) */
  getNotifications() {
    return api.get<NotificationItem[]>("/notification-service/api/notifications");
  }

  /** Mark a single notification as read */
  markRead(id: number | string) {
    return api.post(`/notification-service/api/notifications/${id}/read`, {});
  }

  /** Mark all as read */
  markAllRead() {
    return api.post("/notification-service/api/notifications/mark-all-read", {});
  }

  /** Count unread (or derive on client if API not available) */
  getUnreadCount() {
    return api.get<number>("/notification-service/api/notifications/unread-count");
  }
}

export default new NotificationService();
