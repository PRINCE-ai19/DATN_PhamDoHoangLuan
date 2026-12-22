using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Order
{
    public class UpdateOrderStatusDto
    {
        public string Status { get; set; } = string.Empty; // Pending, Assigned, Accepted, PickingUp, InTransit, Delivered, Failed, Returned
        public int UpdatedByUserId { get; set; } // ID người thực hiện cập nhật
        public int? ShipperId { get; set; } // ID Shipper (nếu gán đơn)
        public string? Notes { get; set; } // Ghi chú (ví dụ: Khách không nghe máy, Khách hẹn giao lại...)
        public string? ProofImageUrl { get; set; } // Ảnh chụp chứng minh đã giao hàng thành công/thất bại
        public double? CurrentLat { get; set; } // Tọa độ vị trí hiện tại khi cập nhật
        public double? CurrentLng { get; set; }

    }
}
