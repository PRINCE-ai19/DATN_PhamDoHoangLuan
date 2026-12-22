using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Order
{
    public class OrderFilterDto
    {
        public string? Status { get; set; } // Pending, Assigned, InTransit, Delivered...
        public int? CustomerId { get; set; } // Lọc theo Khách hàng
        public int? ShipperId { get; set; } // Lọc theo Shipper
        public string? SearchTerm { get; set; } // Tìm theo Mã đơn (OrderCode), Tên hàng, SĐT người nhận
        public int PageIndex { get; set; } = 1;
        public int PageSize { get; set; } = 10;
    }

}
