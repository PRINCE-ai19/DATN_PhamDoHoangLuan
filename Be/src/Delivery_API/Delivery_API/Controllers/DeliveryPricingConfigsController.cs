using Delivery_Application.DTOs.Pricing;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Delivery_API.Controllers
{
    [Route("api/pricing-configs")]
    [ApiController]
    public class DeliveryPricingConfigsController : ControllerBase
    {
        private readonly IDeliveryPricingService _pricingService;

        public DeliveryPricingConfigsController(IDeliveryPricingService pricingService)
        {
            _pricingService = pricingService;
        }

        [HttpGet("active")]
        public async Task<IActionResult> GetActiveConfig()
        {
            try
            {
                var config = await _pricingService.GetActiveConfigAsync();
                return Ok(new
                {
                    success = true,
                    message = "Lấy cấu hình phí giao hàng thành công!",
                    data = config
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        [HttpPut]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdatePricingConfig([FromBody] UpdateDeliveryPricingConfigDto request)
        {
            if (!ModelState.IsValid)
                return BadRequest(new { success = false, message = "Dữ liệu cấu hình không hợp lệ.", errors = ModelState });

            try
            {
                var updated = await _pricingService.UpdatePricingConfigAsync(request);
                return Ok(new
                {
                    success = true,
                    message = "Cập nhật cấu hình phí giao hàng thành công!",
                    data = updated
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
        }
    }
}
