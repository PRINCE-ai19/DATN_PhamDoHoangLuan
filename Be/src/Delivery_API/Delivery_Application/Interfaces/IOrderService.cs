using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Order;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Interfaces
{
    public interface IOrderService
    {
        Task<OrderResponseDto> CreateOrderAsync(CreateOrderRequestDto request);
        Task<PagedResultDto<OrderResponseDto>> GetOrdersAsync(OrderFilterDto filter);
        Task<OrderResponseDto> GetOrderByIdAsync(int id);
        Task<OrderResponseDto> UpdateOrderStatusAsync(int id, UpdateOrderStatusDto request);

    }
}
