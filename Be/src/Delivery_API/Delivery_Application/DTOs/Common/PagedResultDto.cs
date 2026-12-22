using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Common
{
    public class PagedResultDto<T>
    {
        // Danh sách bản ghi của trang hiện tại
        public IEnumerable<T> Items { get; set; } = new List<T>();

        // Tổng số lượng bản ghi thỏa mãn điều kiện lọc trong CSDL
        public int TotalCount { get; set; }

        // Trang hiện tại (bắt đầu từ 1)
        public int PageIndex { get; set; }

        // Kích thước trang (số bản ghi / trang)
        public int PageSize { get; set; }

        // Tổng số trang tính toán tự động
        public int TotalPages => (int)Math.Ceiling((double)TotalCount / PageSize);

        // Kiểm tra có trang trước hay không
        public bool HasPreviousPage => PageIndex > 1;
        // Kiểm tra có trang tiếp theo hay không
        public bool HasNextPage => PageIndex < TotalPages;

    }
}
