using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Order;
using Delivery_Application.DTOs.Pricing;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Services
{
    public class OrderService : IOrderService
    {
        private readonly IOrderRepository _orderRepository;
        private readonly IShipperRepository _shipperRepository;
        private readonly ICustomerRepository _customerRepository;
        private readonly IDeliveryPricingService _deliveryPricingService;
        private readonly IShipperEarningService _shipperEarningService;
        private readonly IOrderNotificationService _orderNotificationService;

        public OrderService(
            IOrderRepository orderRepository,
            IShipperRepository shipperRepository,
            ICustomerRepository customerRepository,
            IDeliveryPricingService deliveryPricingService,
            IShipperEarningService shipperEarningService,
            IOrderNotificationService orderNotificationService)
        {
            _orderRepository = orderRepository;
            _shipperRepository = shipperRepository;
            _customerRepository = customerRepository;
            _deliveryPricingService = deliveryPricingService;
            _shipperEarningService = shipperEarningService;
            _orderNotificationService = orderNotificationService;
        }
        public async Task<OrderResponseDto> CreateOrderAsync(CreateOrderRequestDto request)
        {
            var customer = await _customerRepository.GetByIdAsync(request.CustomerId);
            if (customer == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy khách hàng với CustomerId = {request.CustomerId}");
            }

            // Backend tự động tính khoảng cách và phí giao hàng từ cấu hình Database (không tin giá từ Client)
            var feeResult = await _deliveryPricingService.CalculateDeliveryFeeAsync(new CalculateDeliveryFeeRequestDto
            {
                PickupLatitude = request.PickupLat,
                PickupLongitude = request.PickupLng,
                DeliveryLatitude = request.DeliveryLat,
                DeliveryLongitude = request.DeliveryLng
            });

            //  Tự động sinh mã đơn hàng duy nhất (ví dụ: ORD-20261009-A8F2)
            string orderCode = $"ORD-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..4].ToUpper()}";
            var order = new Order
            {
                OrderCode = orderCode,
                CustomerId = request.CustomerId,
                SenderName = request.SenderName,
                SenderPhone = request.SenderPhone,
                PickupAddress = request.PickupAddress,
                PickupLat = request.PickupLat,
                PickupLng = request.PickupLng,
                ReceiverName = request.ReceiverName,
                ReceiverPhone = request.ReceiverPhone,
                DeliveryAddress = request.DeliveryAddress,
                DeliveryLat = request.DeliveryLat,
                DeliveryLng = request.DeliveryLng,
                PackageName = request.PackageName,
                WeightKg = request.WeightKg,
                CodAmount = request.CodAmount,
                ShippingFee = feeResult.DeliveryFee,
                Status = "Pending", // Mặc định đơn vừa tạo là Pending
                EstimatedDistanceKm = feeResult.DistanceKm,
                CreatedAt = DateTime.UtcNow
            };
            await _orderRepository.AddAsync(order);
            await _orderRepository.SaveChangesAsync();
            //  Tạo OrderLog đầu tiên ghi vết khởi tạo đơn hàng
            var initialLog = new OrderLog
            {
                OrderId = order.Id,
                Status = "Pending",
                UpdatedByUserId = customer.UserId, // Lấy đúng UserId của khách hàng (FK_OrderLogs_Users)
                Timestamp = DateTime.UtcNow,
                Notes = "Đơn hàng đã được khởi tạo thành công trên hệ thống."
            };
            await _orderRepository.AddLogAsync(initialLog);
            await _orderRepository.SaveChangesAsync();

            await _orderNotificationService.NotifyOrderStatusChangedAsync(
                order.Id,
                order.CustomerId,
                "Pending",
                "Đặt đơn hàng thành công",
                $"Đơn hàng #{order.OrderCode} đã được tạo thành công. Vui lòng chọn tài xế để bắt đầu giao hàng.");

            var createdOrder = await _orderRepository.GetByIdAsync(order.Id);
            return MapToResponseDto(createdOrder!);
        }
        public async Task<PagedResultDto<OrderResponseDto>> GetOrdersAsync(OrderFilterDto filter)
        {
            var (items, totalCount) = await _orderRepository.GetFilteredAsync( filter.Status, filter.CustomerId,filter.ShipperId,filter.SearchTerm, filter.PageIndex, filter.PageSize);

            var dtos = items.Select(MapToResponseDto);
            return new PagedResultDto<OrderResponseDto>
            {
                Items = dtos,
                TotalCount = totalCount,
                PageIndex = filter.PageIndex,
                PageSize = filter.PageSize
            };
        }
        public async Task<OrderResponseDto> GetOrderByIdAsync(int id)
        {
            var order = await _orderRepository.GetByIdAsync(id);
            if (order == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy đơn hàng với ID = {id}");
            }
            return MapToResponseDto(order);
        }
        private static bool IsActiveStatus(string? status) =>
            !string.IsNullOrWhiteSpace(status) &&
            (status.Equals("Assigned", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("Accepted", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("PickingUp", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("InTransit", StringComparison.OrdinalIgnoreCase));

        public async Task<OrderResponseDto> UpdateOrderStatusAsync(int id, UpdateOrderStatusDto request)
        {
            var order = await _orderRepository.GetByIdAsync(id);
            if (order == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy đơn hàng với ID = {id}");
            }
            string oldStatus = order.Status;
            string newStatus = request.Status.Equals("Cancelled", StringComparison.OrdinalIgnoreCase)
                ? "Returned"
                : request.Status;
            int? oldShipperId = order.ShipperId;
            if (request.ShipperId.HasValue)
            {
                order.ShipperId = request.ShipperId.Value;
            }
            // Cập nhật các mốc thời gian tùy theo trạng thái mới
            order.Status = newStatus;
            if (newStatus.Equals("Assigned", StringComparison.OrdinalIgnoreCase) && !order.AssignedAt.HasValue)
            {
                order.AssignedAt = DateTime.UtcNow;
            }
            else if (newStatus.Equals("PickingUp", StringComparison.OrdinalIgnoreCase) || newStatus.Equals("InTransit", StringComparison.OrdinalIgnoreCase))
            {
                if (!order.PickedUpAt.HasValue) order.PickedUpAt = DateTime.UtcNow;
            }
            else if (newStatus.Equals("Delivered", StringComparison.OrdinalIgnoreCase))
            {
                order.DeliveredAt = DateTime.UtcNow;
            }

            // Đồng bộ chính xác CurrentActiveOrders dựa trên danh sách đơn thực tế đang giao
            if (oldShipperId.HasValue && oldShipperId != order.ShipperId)
            {
                var prevShipper = await _shipperRepository.GetByIdAsync(oldShipperId.Value);
                if (prevShipper != null && prevShipper.Orders != null)
                {
                    prevShipper.CurrentActiveOrders = prevShipper.Orders.Count(o => o.Id != order.Id && IsActiveStatus(o.Status));
                    int maxPrev = prevShipper.MaxActiveOrders > 0 ? prevShipper.MaxActiveOrders : 5;
                    prevShipper.IsAvailable = prevShipper.CurrentActiveOrders < maxPrev;
                }
            }
            if (order.ShipperId.HasValue)
            {
                var shipper = await _shipperRepository.GetByIdAsync(order.ShipperId.Value);
                if (shipper != null && shipper.Orders != null)
                {
                    int otherActive = shipper.Orders.Count(o => o.Id != order.Id && IsActiveStatus(o.Status));
                    shipper.CurrentActiveOrders = otherActive + (IsActiveStatus(newStatus) ? 1 : 0);
                    int maxCur = shipper.MaxActiveOrders > 0 ? shipper.MaxActiveOrders : 5;
                    shipper.IsAvailable = shipper.CurrentActiveOrders < maxCur;
                }
            }
            // Tự động lưu nhật ký thay đổi trạng thái vào OrderLog
            int actorUserId = request.UpdatedByUserId > 0
                ? request.UpdatedByUserId
                : (order.Shipper?.UserId ?? order.Customer?.UserId ?? 1);
            var log = new OrderLog
            {
                OrderId = order.Id,
                Status = newStatus,
                UpdatedByUserId = actorUserId,
                Timestamp = DateTime.UtcNow,
                Notes = request.Notes ?? $"Chuyển trạng thái đơn hàng từ '{oldStatus}' sang '{newStatus}'",
                ProofImageUrl = request.ProofImageUrl,
                CurrentLat = request.CurrentLat,
                CurrentLng = request.CurrentLng
            };
            await _orderRepository.AddLogAsync(log);
            await _orderRepository.SaveChangesAsync();

            if (newStatus.Equals("Delivered", StringComparison.OrdinalIgnoreCase))
            {
                // Khi đơn giao thành công -> Ghi nhận doanh thu Shipper (idempotent, chống trùng)
                await _shipperEarningService.RecordOrderEarningAsync(order);
            }

            var updatedOrder = await _orderRepository.GetByIdAsync(id);
            if (!oldStatus.Equals(newStatus, StringComparison.OrdinalIgnoreCase))
            {
                var (title, content) = BuildOrderStatusNotification(order.OrderCode, newStatus, request.Notes);
                await _orderNotificationService.NotifyOrderStatusChangedAsync(
                    order.Id,
                    order.CustomerId,
                    newStatus,
                    title,
                    content);
            }
            return MapToResponseDto(updatedOrder!);
        }

        private static (string Title, string Content) BuildOrderStatusNotification(string orderCode, string status, string? notes)
        {
            return status switch
            {
                "Assigned" => ("Đã phân công tài xế", $"Đơn hàng #{orderCode} đã được phân công tài xế phụ trách."),
                "Accepted" => ("Tài xế đã nhận đơn", $"Tài xế đã xác nhận nhận đơn hàng #{orderCode}."),
                "PickingUp" => ("Đã lấy hàng", $"Tài xế đã lấy hàng cho đơn #{orderCode} và đang giao đến người nhận."),
                "InTransit" => ("Đơn hàng đang được giao", $"Tài xế đã lấy hàng và đang giao đơn #{orderCode} đến người nhận."),
                "Delivered" => ("Giao hàng thành công", $"Đơn hàng #{orderCode} đã được giao thành công. Bạn có thể đánh giá tài xế ngay!"),
                "Failed" => ("Giao hàng thất bại", string.IsNullOrWhiteSpace(notes) ? $"Đơn hàng #{orderCode} giao không thành công." : $"Đơn hàng #{orderCode} giao không thành công: {notes}"),
                "Returned" => ("Đơn hàng đã trả hàng", string.IsNullOrWhiteSpace(notes) ? $"Đơn hàng #{orderCode} đã chuyển sang trạng thái Đã trả hàng." : $"Đơn hàng #{orderCode} đã trả hàng: {notes}"),
                "Cancelled" => ("Đơn hàng đã trả hàng", string.IsNullOrWhiteSpace(notes) ? $"Đơn hàng #{orderCode} đã chuyển sang trạng thái Đã trả hàng." : $"Đơn hàng #{orderCode} đã trả hàng: {notes}"),
                _ => ("Cập nhật trạng thái đơn hàng", $"Đơn hàng #{orderCode} đã chuyển sang trạng thái: {status}.")
            };
        }
        // Helper map từ Entity Order sang OrderResponseDto
        private static OrderResponseDto MapToResponseDto(Order order)
        {
            return new OrderResponseDto
            {
                Id = order.Id,
                OrderCode = order.OrderCode,
                CustomerId = order.CustomerId,
                CustomerName = order.Customer?.User?.FullName ?? string.Empty,
                ShipperId = order.ShipperId,
                ShipperName = order.Shipper?.User?.FullName,
                ShipperPhone = order.Shipper?.User?.PhoneNumber,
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
                WeightKg = order.WeightKg,
                CodAmount = order.CodAmount,
                ShippingFee = order.ShippingFee,
                Status = order.Status,
                EstimatedDistanceKm = order.EstimatedDistanceKm,
                EstimatedEtaMinutes = order.EstimatedEtaMinutes,
                CreatedAt = order.CreatedAt,
                AssignedAt = order.AssignedAt,
                PickedUpAt = order.PickedUpAt,
                DeliveredAt = order.DeliveredAt,
                OrderLogs = order.OrderLogs.Select(l => new OrderLogDto
                {
                    Id = l.Id,
                    OrderId = l.OrderId,
                    Status = l.Status,
                    UpdatedByUserId = l.UpdatedByUserId,
                    Timestamp = l.Timestamp,
                    Notes = l.Notes,
                    ProofImageUrl = l.ProofImageUrl,
                    CurrentLat = l.CurrentLat,
                    CurrentLng = l.CurrentLng
                }).OrderByDescending(l => l.Timestamp).ToList()
            };
        }
    }
}
