using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Customer
{
    public class CustomerResponseDto
    {
        public int Id { get; set; } 
        public int UserId { get; set; }

        // Thông tin lấy từ bảng User
        public string? Username { get; set; } 
        public string? FullName { get; set; } 
        public string? PhoneNumber { get; set; } 
        public string? Email { get; set; }
        public string? AvatarUrl { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }

        // Thông tin riêng từ bảng Customer
        public string? DefaultAddress { get; set; }
        public double? DefaultLatitude { get; set; }
        public double? DefaultLongitude { get; set; }
        public int TotalOrdersPlaced { get; set; }
    }
}
