using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Text;

namespace Delivery_Application.DTOs.Customer
{
    public class UpdateCustomerRequestDto
    {
        [Required(ErrorMessage = "Họ và tên không được để trống")]
        [StringLength(100, ErrorMessage = "Họ tên không được vượt quá 100 ký tự")]
        public string? FullName { get; set; } 

        [Required(ErrorMessage = "Số điện thoại không được để trống")]
        [Phone(ErrorMessage = "Số điện thoại không đúng định dạng")]
        [StringLength(15, ErrorMessage = "Số điện thoại không quá 15 ký tự")]
        public string? PhoneNumber { get; set; }

        [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
        public string? Email { get; set; }

        public string? DefaultAddress { get; set; }

        [Range(-90.0, 90.0, ErrorMessage = "Vĩ độ (Latitude) phải từ -90 đến 90")]
        public double? DefaultLatitude { get; set; }

        [Range(-180.0, 180.0, ErrorMessage = "Kinh độ (Longitude) phải từ -180 đến 180")]
        public double? DefaultLongitude { get; set; }

    }
}
