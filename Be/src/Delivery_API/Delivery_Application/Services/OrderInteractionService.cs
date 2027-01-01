using Delivery_Application.DTOs.Order;
using Delivery_Application.DTOs.Tracking;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Application.Services
{
    public class OrderInteractionService : IOrderInteractionService
    {
        private readonly IOrderRepository _orderRepository;
        private readonly IShipperRepository _shipperRepository;
        private readonly IUserRepository _userRepository;
        private readonly IOrderInteractionRepository _interactionRepository;
        private readonly IOrderNotificationService _notificationService;
        private readonly IShipperEarningService _shipperEarningService;
        private readonly IShipperFeatureService _shipperFeatureService;

        public OrderInteractionService(
            IOrderRepository orderRepository,
            IShipperRepository shipperRepository,
            IUserRepository userRepository,
            IOrderInteractionRepository interactionRepository,
            IOrderNotificationService notificationService,
            IShipperEarningService shipperEarningService,
            IShipperFeatureService shipperFeatureService)
        {
            _orderRepository = orderRepository;
            _shipperRepository = shipperRepository;
            _userRepository = userRepository;
            _interactionRepository = interactionRepository;
            _notificationService = notificationService;
            _shipperEarningService = shipperEarningService;
            _shipperFeatureService = shipperFeatureService;
        }

        public async Task<RequestShipperResultDto> RequestShipperAsync(int orderId, RequestShipperDto request)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            if (IsActiveOrderStatus(order.Status) || order.Status == "Delivered")
                throw new InvalidOperationException("Đơn hàng này đã có tài xế tiếp nhận xử lý.");

            var shipper = await _shipperRepository.GetByIdAsync(request.ShipperId);
            if (shipper == null)
                throw new KeyNotFoundException("Không tìm thấy tài xế được chọn.");

            int? previousOfferedShipperId = (order.Status == "Offered" && order.ShipperId.HasValue && order.ShipperId.Value != shipper.Id)
                ? order.ShipperId.Value
                : null;

            order.ShipperId = shipper.Id;
            order.Status = "Offered";
            await _orderRepository.SaveChangesAsync();

            var offer = new OrderOfferNotificationDto
            {
                OrderId = order.Id,
                OrderCode = order.OrderCode,
                CustomerId = order.CustomerId,
                SenderName = order.SenderName,
                SenderPhone = order.SenderPhone,
                PickupAddress = order.PickupAddress,
                PickupLat = order.PickupLat,
                PickupLng = order.PickupLng,
                ReceiverName = order.ReceiverName,
                ReceiverPhone = order.ReceiverPhone,
                DeliveryAddress = order.DeliveryAddress,
                DeliveryLat = order.DeliveryLat,
                DeliveryLng = order.DeliveryLng,
                PackageName = order.PackageName,
                CodAmount = order.CodAmount,
                ShippingFee = order.ShippingFee,
                EstimatedDistanceKm = order.EstimatedDistanceKm,
                CreatedAt = order.CreatedAt
            };

            string adminMsg = $"Đơn {order.OrderCode} đang chờ tài xế {shipper.User.FullName} xác nhận.";
            await _notificationService.NotifyOrderOfferedAsync(shipper.Id, offer, adminMsg, previousOfferedShipperId);

            try
            {
                await _shipperFeatureService.CreateNotificationAsync(
                    shipper.Id,
                    "Có đơn hàng mới",
                    $"Bạn có đơn hàng mới #{order.OrderCode} lấy tại {order.PickupAddress} giao đến {order.DeliveryAddress} (phí giao {order.ShippingFee:N0}đ).",
                    "OrderOffer",
                    order.Id);
            }
            catch { }

            return new RequestShipperResultDto
            {
                Message = $"Đã gửi yêu cầu đơn hàng tới tài xế {shipper.User.FullName}!",
                Offer = offer
            };
        }

        private static bool IsActiveOrderStatus(string? status) =>
            !string.IsNullOrWhiteSpace(status) &&
            (status.Equals("Assigned", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("Accepted", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("PickingUp", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("InTransit", StringComparison.OrdinalIgnoreCase));

        private static void RecalculateShipperActiveLoad(ShipperProfile shipper, int changedOrderId, bool changedOrderIsActiveForThisShipper)
        {
            if (shipper.Orders != null)
            {
                int otherActive = shipper.Orders.Count(o => o.Id != changedOrderId && IsActiveOrderStatus(o.Status));
                shipper.CurrentActiveOrders = otherActive + (changedOrderIsActiveForThisShipper ? 1 : 0);
            }
            int maxOrders = shipper.MaxActiveOrders > 0 ? shipper.MaxActiveOrders : 5;
            shipper.IsAvailable = shipper.CurrentActiveOrders < maxOrders;
        }

        public async Task<AcceptOrderResultDto> AcceptOrderAsync(int orderId, ShipperActionDto request)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            var shipper = await _shipperRepository.GetByIdAsync(request.ShipperId);
            if (shipper == null)
                throw new KeyNotFoundException("Không tìm thấy hồ sơ tài xế.");

            var previousShipperId = order.ShipperId;
            var previousStatus = order.Status;

            if (IsActiveOrderStatus(previousStatus) && previousShipperId.HasValue && previousShipperId.Value != shipper.Id)
                throw new InvalidOperationException("Đơn hàng này đã được tài xế khác tiếp nhận trước đó.");

            if (previousStatus == "Offered" && previousShipperId.HasValue && previousShipperId.Value != shipper.Id)
                throw new InvalidOperationException("Đơn hàng này đã được chuyển sang tài xế khác.");

            if (previousShipperId.HasValue && previousShipperId.Value != shipper.Id && IsActiveOrderStatus(previousStatus))
            {
                var prevShipper = await _shipperRepository.GetByIdAsync(previousShipperId.Value);
                if (prevShipper != null)
                {
                    RecalculateShipperActiveLoad(prevShipper, order.Id, false);
                }
            }

            order.ShipperId = shipper.Id;
            order.Status = "Accepted";
            order.AssignedAt = DateTime.UtcNow;

            RecalculateShipperActiveLoad(shipper, order.Id, true);

            await _orderRepository.AddLogAsync(new OrderLog
            {
                OrderId = order.Id,
                Status = "Accepted",
                UpdatedByUserId = shipper.UserId,
                Timestamp = DateTime.UtcNow,
                Notes = $"Tài xế {shipper.User.FullName} đã chấp nhận đơn hàng."
            });

            await _orderRepository.SaveChangesAsync();

            string msg = $"Tài xế {shipper.User.FullName} ({shipper.LicensePlate}) đã chấp nhận đơn hàng {order.OrderCode}!";
            await _notificationService.NotifyOrderAcceptedAsync(order.Id, order.CustomerId, msg);

            try
            {
                await _shipperFeatureService.CreateNotificationAsync(
                    shipper.Id,
                    "Đã chấp nhận đơn hàng",
                    $"Bạn đã chấp nhận đơn #{order.OrderCode}. Điểm lấy hàng: {order.PickupAddress}.",
                    "OrderAccepted",
                    order.Id);
            }
            catch { }

            return new AcceptOrderResultDto
            {
                Id = order.Id,
                OrderCode = order.OrderCode,
                Status = order.Status,
                ShipperId = shipper.Id
            };
        }

        public async Task RejectOrderAsync(int orderId, ShipperActionDto request)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            var shipperId = request.ShipperId > 0 ? request.ShipperId : (order.ShipperId ?? 0);
            var shipper = shipperId > 0 ? await _shipperRepository.GetByIdAsync(shipperId) : null;

            // Nếu đơn hàng đã chuyển sang tài xế khác rồi thì bỏ qua lệnh từ chối trễ của tài xế cũ
            if (order.ShipperId.HasValue && shipperId > 0 && order.ShipperId.Value != shipperId)
                return;

            order.ShipperId = null;
            order.Status = "Pending";

            if (shipper != null)
            {
                RecalculateShipperActiveLoad(shipper, order.Id, false);

                await _orderRepository.AddLogAsync(new OrderLog
                {
                    OrderId = order.Id,
                    Status = "Rejected",
                    UpdatedByUserId = shipper.UserId,
                    Timestamp = DateTime.UtcNow,
                    Notes = $"Tài xế {shipper.User?.FullName ?? "Shipper"} đã từ chối nhận đơn hàng."
                });
            }

            await _orderRepository.SaveChangesAsync();

            string msg = $"Tài xế hiện đang bận và đã từ chối đơn {order.OrderCode}. Vui lòng chọn tài xế khác!";
            await _notificationService.NotifyOrderRejectedAsync(order.Id, order.CustomerId, msg);
        }

        public async Task CustomerCancelOrderAsync(int orderId, CustomerCancelOrderDto request)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            if (order.Status == "Delivered")
                throw new InvalidOperationException("Đơn hàng đã giao thành công, không thể hủy.");

            if (order.Status == "Returned" || order.Status == "Cancelled")
                throw new InvalidOperationException("Đơn hàng đã được hủy và trả hàng trước đó.");

            var previousShipperId = order.ShipperId;

            if (previousShipperId.HasValue)
            {
                var shipper = await _shipperRepository.GetByIdAsync(previousShipperId.Value);
                if (shipper != null)
                {
                    RecalculateShipperActiveLoad(shipper, order.Id, false);
                }
            }

            var reasonText = string.IsNullOrWhiteSpace(request.Reason)
                ? "Khách hàng yêu cầu hủy đơn"
                : request.Reason.Trim();

            order.Status = "Returned";
            order.NeedsReassignment = false;

            await _orderRepository.AddLogAsync(new OrderLog
            {
                OrderId = order.Id,
                Status = "Returned",
                UpdatedByUserId = order.Customer?.UserId ?? 0,
                Timestamp = DateTime.UtcNow,
                Notes = $"Khách hàng hủy đơn - Đã trả hàng. Lý do: {reasonText}"
            });

            await _orderRepository.SaveChangesAsync();

            string msg = $"Khách hàng đã hủy đơn hàng #{order.OrderCode} (Lý do: {reasonText}). Đơn hàng đã chuyển sang trạng thái Đã trả hàng.";
            await _notificationService.NotifyOrderCancelledByCustomerAsync(order.Id, previousShipperId, order.CustomerId, msg);

            if (previousShipperId.HasValue && previousShipperId.Value > 0)
            {
                try
                {
                    await _shipperFeatureService.CreateNotificationAsync(
                        previousShipperId.Value,
                        "Khách hủy đơn - Đã trả hàng",
                        msg,
                        "OrderReturned",
                        order.Id);
                }
                catch { }
            }
        }

        public async Task ShipperCancelOrderAsync(int orderId, ShipperCancelOrderDto request)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            if (order.Status == "Delivered" || order.Status == "Returned" || order.Status == "Cancelled")
                throw new InvalidOperationException("Không thể hủy chuyến ở trạng thái hiện tại.");

            var shipperId = request.ShipperId > 0 ? request.ShipperId : (order.ShipperId ?? 0);
            var shipper = shipperId > 0 ? await _shipperRepository.GetByIdAsync(shipperId) : null;

            if (shipper != null)
            {
                RecalculateShipperActiveLoad(shipper, order.Id, false);
            }

            var reasonText = string.IsNullOrWhiteSpace(request.Reason)
                ? "Tài xế gặp sự cố đột xuất"
                : request.Reason.Trim();

            var shipperName = shipper?.User?.FullName ?? "Tài xế";

            // Trả đơn về trạng thái Pending để khách hàng chọn lại tài xế khác
            order.ShipperId = null;
            order.Status = "Pending";
            order.AssignedAt = null;
            order.NeedsReassignment = true;

            if (shipper != null)
            {
                await _orderRepository.AddLogAsync(new OrderLog
                {
                    OrderId = order.Id,
                    Status = "ShipperCancelled",
                    UpdatedByUserId = shipper.UserId,
                    Timestamp = DateTime.UtcNow,
                    Notes = $"Tài xế {shipperName} đã hủy chuyến. Lý do: {reasonText}"
                });
            }

            await _orderRepository.SaveChangesAsync();

            string msg = $"Tài xế {shipperName} đã hủy chuyến cho đơn #{order.OrderCode} ({reasonText}). Vui lòng chọn tài xế khác!";
            await _notificationService.NotifyOrderCancelledByShipperAsync(order.Id, order.CustomerId, msg);

            if (shipper != null)
            {
                try
                {
                    await _shipperFeatureService.CreateNotificationAsync(
                        shipper.Id,
                        "Đã hủy chuyến",
                        $"Bạn đã hủy chuyến cho đơn #{order.OrderCode}. Lý do: {reasonText}.",
                        "ShipperCancelled",
                        order.Id);
                }
                catch { }
            }
        }

        public async Task DeleteOrderAsync(int orderId, int? customerId)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            if (customerId.HasValue && customerId.Value > 0 && order.CustomerId != customerId.Value)
                throw new UnauthorizedAccessException("Bạn không có quyền xóa đơn hàng này.");

            if (order.Status == "Delivered")
                throw new InvalidOperationException("Đơn hàng đã giao thành công, không thể xóa.");

            // Chỉ cho phép xóa khi đơn đang chờ chọn tài xế (Pending, chưa có shipper) hoặc đã trả hàng / đã hủy
            bool canDelete = (order.Status == "Pending" && !order.ShipperId.HasValue)
                             || order.Status == "Returned"
                             || order.Status == "Cancelled";

            if (!canDelete)
                throw new InvalidOperationException("Đơn hàng đang có tài xế phụ trách. Vui lòng hủy đơn trước khi xóa!");

            await _orderRepository.DeleteOrderWithDependenciesAsync(orderId);
        }

        public async Task<OrderCompletedNotificationDto> CompleteOrderAsync(int orderId, ShipperActionDto request)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            var shipperId = order.ShipperId ?? request.ShipperId;
            var shipper = await _shipperRepository.GetByIdAsync(shipperId);

            order.Status = "Delivered";
            order.DeliveredAt = DateTime.UtcNow;

            if (shipper != null)
            {
                RecalculateShipperActiveLoad(shipper, order.Id, false);

                await _orderRepository.AddLogAsync(new OrderLog
                {
                    OrderId = order.Id,
                    Status = "Delivered",
                    UpdatedByUserId = shipper.UserId,
                    Timestamp = DateTime.UtcNow,
                    Notes = $"Tài xế {shipper.User.FullName} đã hoàn thành chuyến giao hàng."
                });
            }

            await _orderRepository.SaveChangesAsync();

            // Tự động ghi nhận thu nhập cho Shipper (chỉ ghi 1 lần duy nhất nhờ UNIQUE OrderId)
            await _shipperEarningService.RecordOrderEarningAsync(order);

            var completedInfo = new OrderCompletedNotificationDto
            {
                OrderId = order.Id,
                OrderCode = order.OrderCode,
                ShipperId = shipper?.Id ?? 0,
                ShipperName = shipper?.User.FullName ?? "Tài xế",
                DeliveredAt = order.DeliveredAt.Value
            };

            string msg = $"Đơn hàng {order.OrderCode} đã giao thành công! Hãy đánh giá tài xế nhé.";
            await _notificationService.NotifyOrderCompletedAsync(order.Id, order.CustomerId, completedInfo, msg);

            if (shipper != null)
            {
                try
                {
                    await _shipperFeatureService.CreateNotificationAsync(
                        shipper.Id,
                        "Hoàn thành đơn hàng",
                        $"Bạn đã giao thành công đơn #{order.OrderCode} (phí giao {order.ShippingFee:N0}đ).",
                        "OrderCompleted",
                        order.Id);
                }
                catch { }
            }

            return completedInfo;
        }

        public async Task<List<ChatMessageDto>> GetMessagesAsync(int orderId)
        {
            var messages = await _interactionRepository.GetMessagesByOrderIdAsync(orderId);
            return messages.Select(m => new ChatMessageDto
            {
                Id = m.Id,
                OrderId = m.OrderId,
                SenderUserId = m.SenderUserId,
                SenderName = m.SenderUser.FullName,
                ReceiverUserId = m.ReceiverUserId,
                Content = m.Content,
                SentAt = m.SentAt
            }).ToList();
        }

        public async Task<ChatMessageDto> SendMessageAsync(int orderId, SendChatMessageDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Content))
                throw new ArgumentException("Nội dung tin nhắn không được để trống.");

            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            var sender = await _userRepository.GetByIdAsync(request.SenderUserId);
            if (sender == null)
                throw new KeyNotFoundException("Không tìm thấy người gửi.");

            int receiverUserId = request.ReceiverUserId > 0
                ? request.ReceiverUserId
                : (request.SenderUserId == order.Customer.UserId
                    ? (order.Shipper?.UserId ?? order.Customer.UserId)
                    : order.Customer.UserId);

            var msgEntity = new OrderMessage
            {
                OrderId = orderId,
                SenderUserId = request.SenderUserId,
                ReceiverUserId = receiverUserId,
                Content = request.Content.Trim(),
                IsRead = false,
                SentAt = DateTime.UtcNow
            };

            await _interactionRepository.AddMessageAsync(msgEntity);
            await _interactionRepository.SaveChangesAsync();

            var dto = new ChatMessageDto
            {
                Id = msgEntity.Id,
                OrderId = msgEntity.OrderId,
                SenderUserId = msgEntity.SenderUserId,
                SenderName = sender.FullName,
                ReceiverUserId = msgEntity.ReceiverUserId,
                Content = msgEntity.Content,
                SentAt = msgEntity.SentAt
            };

            await _notificationService.NotifyChatMessageAsync(orderId, dto);

            return dto;
        }

        public async Task<CreateOrderReviewResultDto> CreateReviewAsync(int orderId, CreateOrderReviewDto request)
        {
            if (request.Rating < 1 || request.Rating > 5)
                throw new ArgumentException("Số sao đánh giá phải từ 1 đến 5.");

            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
                throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

            if (!order.ShipperId.HasValue)
                throw new InvalidOperationException("Đơn hàng chưa có tài xế để đánh giá.");

            var existing = await _interactionRepository.GetReviewByOrderIdAsync(orderId);
            if (existing != null)
            {
                existing.Rating = request.Rating;
                existing.Comment = request.Comment;
            }
            else
            {
                await _interactionRepository.AddReviewAsync(new OrderReview
                {
                    OrderId = orderId,
                    CustomerId = order.CustomerId,
                    ShipperId = order.ShipperId.Value,
                    Rating = request.Rating,
                    Comment = request.Comment,
                    CreatedAt = DateTime.UtcNow
                });
            }

            await _interactionRepository.SaveChangesAsync();

            // Tự động tính lại điểm Rating trung bình của Shipper (phục vụ lại Weighted Scoring)
            var avgRating = await _interactionRepository.GetAverageRatingByShipperIdAsync(order.ShipperId.Value);

            var shipper = await _shipperRepository.GetByIdAsync(order.ShipperId.Value);
            if (shipper != null)
            {
                shipper.Rating = Math.Round(avgRating, 2);
                await _shipperRepository.SaveChangesAsync();
            }

            return new CreateOrderReviewResultDto
            {
                OrderId = orderId,
                Rating = request.Rating,
                Comment = request.Comment,
                UpdatedShipperRating = shipper?.Rating
            };
        }

        public async Task<OrderReviewDto?> GetReviewByOrderAsync(int orderId)
        {
            var review = await _interactionRepository.GetReviewByOrderIdAsync(orderId);
            if (review == null)
                return null;

            return new OrderReviewDto
            {
                Id = review.Id,
                OrderId = review.OrderId,
                CustomerId = review.CustomerId,
                ShipperId = review.ShipperId,
                Rating = review.Rating,
                Comment = review.Comment,
                CreatedAt = review.CreatedAt
            };
        }

        public async Task<List<OrderReviewAdminDto>> GetAllReviewsAsync()
        {
            var reviews = await _interactionRepository.GetAllReviewsAsync();
            return reviews.Select(r => new OrderReviewAdminDto
            {
                Id = r.Id,
                OrderId = r.OrderId,
                OrderCode = r.Order.OrderCode,
                CustomerName = r.Customer.User.FullName,
                ShipperName = r.Shipper.User.FullName,
                Rating = r.Rating,
                Comment = r.Comment,
                CreatedAt = r.CreatedAt
            }).ToList();
        }
    }
}
