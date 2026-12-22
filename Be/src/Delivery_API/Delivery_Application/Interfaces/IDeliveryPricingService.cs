using Delivery_Application.DTOs.Pricing;

namespace Delivery_Application.Interfaces
{
    public interface IDeliveryPricingService
    {
        Task<CalculateDeliveryFeeResponseDto> CalculateDeliveryFeeAsync(CalculateDeliveryFeeRequestDto request);
        Task<DeliveryPricingConfigDto> GetActiveConfigAsync();
        Task<DeliveryPricingConfigDto> UpdatePricingConfigAsync(UpdateDeliveryPricingConfigDto request);
    }
}
