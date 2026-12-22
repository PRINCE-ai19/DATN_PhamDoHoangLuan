using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Algorithm
{
    public class AssignSuggestedShipperDto
    {
        public int? ShipperId { get; set; } /// ID của Shipper muốn gán. Nếu truyền null, thuật toán sẽ tự động chọn Shipper Top 1.
        public int? UpdatedByUserId { get; set; }    /// ID của Admin/User thực hiện thao tác phân công (để lưu vào OrderLogs)

    }
}
