using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Customer
{
    public class CustomerFilterDto
    {
        // Từ khóa tìm kiếm (tìm theo Họ tên, SĐT, Email hoặc Địa chỉ)
        public string? Search { get; set; }

        // Số trang (mặc định = 1)
        public int PageIndex { get; set; } = 1;

        // Số lượng dòng trên 1 trang (mặc định = 10)
        public int PageSize { get; set; } = 10;

    }
}
