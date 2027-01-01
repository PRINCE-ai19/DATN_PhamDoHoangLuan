import * as signalR from '@microsoft/signalr';
import { HUB_URL } from './apiClient';
import { GpsLocationDto } from '../types';
import {
  OrderAssignmentFailedNotificationDto,
  OrderShareItemDto,
  OrderTransferredNotificationDto,
} from './orderShareApi';
import { ShipperFriendDto, ShipperFriendRequestDto } from './shipperFriendApi';

export interface OrderOfferNotificationDto {
  orderId: number;
  orderCode: string;
  customerId: number;
  senderName: string;
  senderPhone: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  receiverName: string;
  receiverPhone: string;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  packageName: string;
  codAmount: number;
  shippingFee: number;
  estimatedDistanceKm?: number;
  createdAt: string;
}

export interface ChatMessageDto {
  id: number;
  orderId: number;
  senderUserId: number;
  senderName: string;
  receiverUserId: number;
  content: string;
  sentAt: string;
}

class SignalRService {
  private connection: signalR.HubConnection | null = null;
  private connectingPromise: Promise<boolean> | null = null;
  private currentShipperId: number | null = null;

  private offerListeners: Array<(offer: OrderOfferNotificationDto) => void> = [];
  private statusChangedListeners: Array<(orderId: number, newStatus: string, message: string) => void> = [];
  private chatListeners: Array<(msg: ChatMessageDto) => void> = [];
  private friendRequestListeners: Array<(req: ShipperFriendRequestDto) => void> = [];
  private friendAcceptedListeners: Array<(friend: ShipperFriendDto) => void> = [];
  private orderShareReceivedListeners: Array<(share: OrderShareItemDto) => void> = [];
  private orderShareAcceptedListeners: Array<(share: OrderShareItemDto) => void> = [];
  private orderShareRejectedListeners: Array<(share: OrderShareItemDto) => void> = [];
  private orderShareExpiredListeners: Array<(share: OrderShareItemDto) => void> = [];
  private orderTransferredListeners: Array<(transfer: OrderTransferredNotificationDto) => void> = [];
  private orderAssignmentFailedListeners: Array<(failure: OrderAssignmentFailedNotificationDto) => void> = [];
  private reconnectedListeners: Array<() => void> = [];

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

    this.connection.onreconnected(async (connectionId) => {
      console.log('🔄 [SignalR Shipper] Đã kết nối lại TrackingHub!', connectionId);
      if (this.currentShipperId) {
        try {
          await this.connection?.invoke('JoinShipperGroup', this.currentShipperId);
          console.log(`✅ [SignalR Shipper] Đã tái gia nhập phòng Shipper_${this.currentShipperId}`);
        } catch (err) {
          console.warn('Lỗi tái gia nhập phòng:', err);
        }
      }
      this.reconnectedListeners.forEach((cb) => cb());
    });

    this.connection.on('ReceiveNewOrderOffer', (offer: OrderOfferNotificationDto) => {
      this.offerListeners.forEach((cb) => cb(offer));
    });

    this.connection.on('ReceiveOrderStatusChanged', (orderId: number, newStatus: string, message: string) => {
      this.statusChangedListeners.forEach((cb) => cb(orderId, newStatus, message));
    });

    this.connection.on('ReceiveChatMessage', (msg: ChatMessageDto) => {
      this.chatListeners.forEach((cb) => cb(msg));
    });

    // === Sự kiện Kết bạn ===
    this.connection.on('ReceiveFriendRequest', (req: ShipperFriendRequestDto) => {
      this.friendRequestListeners.forEach((cb) => cb(req));
    });

    this.connection.on('FriendRequestAccepted', (friend: ShipperFriendDto) => {
      this.friendAcceptedListeners.forEach((cb) => cb(friend));
    });

    // === Sự kiện Chia sẻ & Chuyển giao đơn hàng ===
    this.connection.on('ReceiveOrderShare', (share: OrderShareItemDto) => {
      this.orderShareReceivedListeners.forEach((cb) => cb(share));
    });

    this.connection.on('OrderShareAccepted', (share: OrderShareItemDto) => {
      this.orderShareAcceptedListeners.forEach((cb) => cb(share));
    });

    this.connection.on('OrderShareRejected', (share: OrderShareItemDto) => {
      this.orderShareRejectedListeners.forEach((cb) => cb(share));
    });

    this.connection.on('OrderShareExpired', (share: OrderShareItemDto) => {
      this.orderShareExpiredListeners.forEach((cb) => cb(share));
    });

    this.connection.on('OrderTransferred', (transfer: OrderTransferredNotificationDto) => {
      this.orderTransferredListeners.forEach((cb) => cb(transfer));
    });

    this.connection.on('OrderAssignmentFailed', (failure: OrderAssignmentFailedNotificationDto) => {
      this.orderAssignmentFailedListeners.forEach((cb) => cb(failure));
    });

    try {
      await this.connection.start();
      console.log('✅ [SignalR Shipper] Đã kết nối TrackingHub!');
      return true;
    } catch (error) {
      console.warn('⚠️ [SignalR Shipper] Không thể kết nối TrackingHub:', error);
      return false;
    }
  }

  public async joinShipperGroup(shipperId: number): Promise<void> {
    const previousId = this.currentShipperId;
    this.currentShipperId = shipperId;
    const ok = await this.connect();
    if (ok && this.connection) {
      try {
        if (previousId && previousId !== shipperId) {
          await this.connection.invoke('LeaveShipperGroup', previousId);
        }
        await this.connection.invoke('JoinShipperGroup', shipperId);
        console.log(`✅ [SignalR Shipper] Đã tham gia nhóm Shipper_${shipperId}`);
      } catch (err) {
        console.warn('Lỗi invoke JoinShipperGroup:', err);
      }
    }
  }

  public async joinOrderTrackingGroup(orderId: number): Promise<void> {
    const ok = await this.connect();
    if (ok && this.connection) {
      await this.connection.invoke('JoinOrderTrackingGroup', orderId);
    }
  }

  public onNewOrderOffer(cb: (offer: OrderOfferNotificationDto) => void): () => void {
    this.offerListeners.push(cb);
    return () => {
      this.offerListeners = this.offerListeners.filter((l) => l !== cb);
    };
  }

  public onOrderStatusChanged(
    cb: (orderId: number, newStatus: string, message: string) => void
  ): () => void {
    this.statusChangedListeners.push(cb);
    return () => {
      this.statusChangedListeners = this.statusChangedListeners.filter((l) => l !== cb);
    };
  }

  public onChatMessage(cb: (msg: ChatMessageDto) => void): () => void {
    this.chatListeners.push(cb);
    return () => {
      this.chatListeners = this.chatListeners.filter((l) => l !== cb);
    };
  }

  public onFriendRequest(cb: (req: ShipperFriendRequestDto) => void): () => void {
    this.friendRequestListeners.push(cb);
    return () => {
      this.friendRequestListeners = this.friendRequestListeners.filter((l) => l !== cb);
    };
  }

  public onFriendRequestAccepted(cb: (friend: ShipperFriendDto) => void): () => void {
    this.friendAcceptedListeners.push(cb);
    return () => {
      this.friendAcceptedListeners = this.friendAcceptedListeners.filter((l) => l !== cb);
    };
  }

  public onReceiveOrderShare(cb: (share: OrderShareItemDto) => void): () => void {
    this.orderShareReceivedListeners.push(cb);
    return () => {
      this.orderShareReceivedListeners = this.orderShareReceivedListeners.filter((l) => l !== cb);
    };
  }

  public onOrderShareAccepted(cb: (share: OrderShareItemDto) => void): () => void {
    this.orderShareAcceptedListeners.push(cb);
    return () => {
      this.orderShareAcceptedListeners = this.orderShareAcceptedListeners.filter((l) => l !== cb);
    };
  }

  public onOrderShareRejected(cb: (share: OrderShareItemDto) => void): () => void {
    this.orderShareRejectedListeners.push(cb);
    return () => {
      this.orderShareRejectedListeners = this.orderShareRejectedListeners.filter((l) => l !== cb);
    };
  }

  public onOrderShareExpired(cb: (share: OrderShareItemDto) => void): () => void {
    this.orderShareExpiredListeners.push(cb);
    return () => {
      this.orderShareExpiredListeners = this.orderShareExpiredListeners.filter((l) => l !== cb);
    };
  }

  public onOrderTransferred(cb: (transfer: OrderTransferredNotificationDto) => void): () => void {
    this.orderTransferredListeners.push(cb);
    return () => {
      this.orderTransferredListeners = this.orderTransferredListeners.filter((l) => l !== cb);
    };
  }

  public onOrderAssignmentFailed(cb: (failure: OrderAssignmentFailedNotificationDto) => void): () => void {
    this.orderAssignmentFailedListeners.push(cb);
    return () => {
      this.orderAssignmentFailedListeners = this.orderAssignmentFailedListeners.filter((l) => l !== cb);
    };
  }

  public onReconnected(cb: () => void): () => void {
    this.reconnectedListeners.push(cb);
    return () => {
      this.reconnectedListeners = this.reconnectedListeners.filter((l) => l !== cb);
    };
  }

  public async sendGpsLocation(location: GpsLocationDto): Promise<void> {
    const ok = await this.connect();
    if (ok && this.connection) {
      await this.connection.invoke('SendGpsLocation', location);
    }
  }

  public async notifyOrderStatusChanged(
    orderId: number,
    newStatus: string
  ): Promise<void> {
    if (
      this.connection &&
      this.connection.state === signalR.HubConnectionState.Connected
    ) {
      try {
        await this.connection.invoke('NotifyOrderStatusChanged', orderId, newStatus);
      } catch (error) {
        console.warn('Lỗi gửi trạng thái SignalR:', error);
      }
    }
  }

  public async disconnect(): Promise<void> {
    if (this.connection) {
      await this.connection.stop();
      this.connection = null;
    }
  }

  public isConnected(): boolean {
    return (
      this.connection !== null &&
      this.connection.state === signalR.HubConnectionState.Connected
    );
  }
}

export const signalrService = new SignalRService();
