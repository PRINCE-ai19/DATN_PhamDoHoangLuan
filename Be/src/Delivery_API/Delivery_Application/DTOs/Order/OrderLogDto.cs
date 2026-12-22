using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Order
{
    public class OrderLogDto
    {
        public int Id { get; set; }
        public int OrderId { get; set; }
        public string Status { get; set; } = string.Empty;
        public int UpdatedByUserId { get; set; }
        public DateTime Timestamp { get; set; }
        public string? Notes { get; set; }
        public string? ProofImageUrl { get; set; }
        public double? CurrentLat { get; set; }
        public double? CurrentLng { get; set; }

    }
}
