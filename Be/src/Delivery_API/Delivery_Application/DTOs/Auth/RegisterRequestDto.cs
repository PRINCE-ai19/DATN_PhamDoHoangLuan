using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Auth
{
    public class RegisterRequestDto
    {
        public string? Username { get; set; } 
        public string? Password { get; set; } 
        public string? FullName { get; set; } 
        public string? Email { get; set; } 
        public string? Phone { get; set; } 
        public string RoleName { get; set; } = "Khách Hàng";
    }
}
