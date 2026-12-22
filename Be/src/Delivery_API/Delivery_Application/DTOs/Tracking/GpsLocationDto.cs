using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Tracking
{
    public class GpsLocationDto
    {
        public int ShipperId { get; set; }
        public double Latitude { get; set; }      // Vĩ độ (ví dụ: 10.7769)
        public double Longitude { get; set; }     // Kinh độ (ví dụ: 106.7009)
        public double? Speed { get; set; }        // Tốc độ di chuyển (km/h)
        public double? Heading { get; set; }      // Hướng di chuyển (góc 0 - 360 độ)
        public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    }
}
