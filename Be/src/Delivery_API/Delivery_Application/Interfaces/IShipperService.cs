using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Shipper;
using System.Threading.Tasks;

namespace Delivery_Application.Interfaces
{
    public interface IShipperService
    {
        Task<PagedResultDto<ShipperResponseDto>> GetShippersAsync(ShipperFilterDto filter);
        Task<ShipperResponseDto> GetShipperByIdAsync(int id);
        Task<ShipperResponseDto> CreateShipperByAdminAsync(CreateShipperAdminRequestDto request);
        Task<ShipperResponseDto> UpdateShipperByAdminAsync(int shipperId, UpdateShipperAdminRequestDto request);
        Task<ShipperResponseDto> ToggleActiveStatusAsync(int shipperId, bool isActive);
        Task<ShipperResponseDto> UpdateStatusAsync(int shipperId, UpdateShipperStatusDto request);
        Task<ShipperResponseDto> UpdateLocationAsync(int shipperId, UpdateShipperLocationDto request);
    }
}
