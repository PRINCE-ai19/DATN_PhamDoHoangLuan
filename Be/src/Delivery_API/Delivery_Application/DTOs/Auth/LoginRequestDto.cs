using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Auth
{
    public class LoginRequestDto
    {
        public string? Username { get; set; } 
        public string? Password { get; set; } 
    }
}
