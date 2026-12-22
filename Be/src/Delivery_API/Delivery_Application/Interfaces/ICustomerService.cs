using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Customer;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Interfaces
{
    public interface ICustomerService
    {
        // Lấy danh sách khách hàng có phân trang & tìm kiếm
        Task<PagedResultDto<CustomerResponseDto>> GetCustomersAsync(CustomerFilterDto filter);
        Task<CustomerResponseDto?> GetCustomerByIdAsync(int id);
        Task<CustomerResponseDto> RegisterCustomerAsync(RegisterCustomerRequestDto request);
        Task<CustomerResponseDto> UpdateCustomerAsync(int id, UpdateCustomerRequestDto request);
        Task<CustomerResponseDto> ToggleActiveStatusAsync(int id, bool isActive);
        Task<string?> UpdateAvatarAsync(int id, string avatarUrl);
        Task<bool> ChangePasswordAsync(int id, string oldPassword, string newPassword);
    }
}
