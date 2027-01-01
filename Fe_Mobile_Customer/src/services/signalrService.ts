import * as signalR from '@microsoft/signalr';
import { HUB_URL } from './apiClient';
import {
  ChatMessage,
  CustomerNotification,
  GpsLocation,
  OrderCompletedNotification,
} from '../types';

class CustomerSignalRService {
  private connection: signalR.HubConnection | null = null;
    private connectingPromise: Promise<boolean> | null = null;
  private statusListeners: Array<(orderId: number, status: string, msg: string) => void> = [];
  private gpsListeners: Array<(loc: GpsLocation) => void> = [];
  private chatListeners: Array<(msg: ChatMessage) => void> = [];
  private completedListeners: Array<(info: OrderCompletedNotification) => void> = [];
  private notificationListeners: Array<(n: CustomerNotification) => void> = [];

  public async connect(): Promise<boolean> {
    if (
      this.connection &&
      this.connection.state === signalR.HubConnectionState.Connected
    ) {
      return true;
    }

    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    this.connectingPromise = this.initConnection();
    try {
      return await this.connectingPromise;
    } finally {
      this.connectingPromise = null;
    }
  }

  private async initConnection(): Promise<boolean> {
    if (this.connection) {
      try {
        await this.connection.stop();
      } catch {}
      this.connection = null;
    }

    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, {
        skipNegotiation: false,
        transport:
          signalR.HttpTransportType.WebSockets |
          signalR.HttpTransportType.LongPolling,
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    this.connection.on('ReceiveOrderStatusChanged', (orderId: number, newStatus: string, message: string) => {
      this.statusListeners.forEach((cb) => cb(orderId, newStatus, message));
    });

    this.connection.on('ReceiveGpsLocation', (loc: GpsLocation) => {
      this.gpsListeners.forEach((cb) => cb(loc));
    });

    this.connection.on('ReceiveChatMessage', (msg: ChatMessage) => {
      this.chatListeners.forEach((cb) => cb(msg));
    });

    this.connection.on('ReceiveOrderCompleted', (info: OrderCompletedNotification) => {
      this.completedListeners.forEach((cb) => cb(info));
    });

    this.connection.on('ReceiveCustomerNotification', (notification: CustomerNotification) => {
      this.notificationListeners.forEach((cb) => cb(notification));
    });

    try {
      await this.connection.start();
      console.log('✅ [SignalR Customer] Kết nối TrackingHub thành công!');
      return true;
    } catch (err) {
      console.warn('⚠️ [SignalR Customer] Lỗi kết nối:', err);
      return false;
    }
  }

  public async joinCustomerGroup(customerId: number): Promise<void> {
    if (await this.connect()) {
      await this.connection?.invoke('JoinCustomerGroup', customerId);
    }
  }

  public async joinOrderTrackingGroup(orderId: number): Promise<void> {
    if (await this.connect()) {
      await this.connection?.invoke('JoinOrderTrackingGroup', orderId);
    }
  }

  public async joinShipperTrackingGroup(shipperId: number): Promise<void> {
    if (await this.connect()) {
      await this.connection?.invoke('JoinShipperTrackingGroup', shipperId);
    }
  }

  public onStatusChanged(cb: (orderId: number, status: string, msg: string) => void) {
    this.statusListeners.push(cb);
    return () => {
      this.statusListeners = this.statusListeners.filter((l) => l !== cb);
    };
  }

  public onGpsLocation(cb: (loc: GpsLocation) => void) {
    this.gpsListeners.push(cb);
    return () => {
      this.gpsListeners = this.gpsListeners.filter((l) => l !== cb);
    };
  }

  public onChatMessage(cb: (msg: ChatMessage) => void) {
    this.chatListeners.push(cb);
    return () => {
      this.chatListeners = this.chatListeners.filter((l) => l !== cb);
    };
  }

  public onOrderCompleted(cb: (info: OrderCompletedNotification) => void) {
    this.completedListeners.push(cb);
    return () => {
      this.completedListeners = this.completedListeners.filter((l) => l !== cb);
    };
  }

  public onCustomerNotification(cb: (notification: CustomerNotification) => void) {
    this.notificationListeners.push(cb);
    return () => {
      this.notificationListeners = this.notificationListeners.filter((l) => l !== cb);
    };
  }

  public async disconnect() {
    if (this.connection) {
      await this.connection.stop();
      this.connection = null;
    }
  }
}

export const customerSignalR = new CustomerSignalRService();
