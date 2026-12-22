using Delivery_Application.Algorithms.Interface;
using Delivery_Application.DTOs.Algorithm;
using Delivery_Application.DTOs.Order;
using Delivery_Application.DTOs.Pricing;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Delivery_API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class OrdersController : ControllerBase
    {
        private readonly IOrderService _orderService;
        private readonly IWeightedScoringService _weightedScoringService;
        private readonly IDeliveryPricingService _deliveryPricingService;

        public OrdersController(
            IOrderService orderService,
            IWeightedScoringService weightedScoringService,
            IDeliveryPricingService deliveryPricingService)
        {
            _orderService = orderService;
            _weightedScoringService = weightedScoringService;
            _deliveryPricingService = deliveryPricingService;
        }

        [HttpPost("calculate-delivery-fee")]
        public async Task<IActionResult> CalculateDeliveryFee([FromBody] CalculateDeliveryFeeRequestDto request)
        {
            if (!ModelState.IsValid)
                return BadRequest(new { success = false, message = "Tọa độ không hợp lệ.", errors = ModelState });

            try
            {
                var result = await _deliveryPricingService.CalculateDeliveryFeeAsync(request);
                return Ok(new
                {
                    success = true,
                    message = "Tính phí giao hàng thành công!",
                    data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return StatusCode(500, new { success = false, message = ex.Message });
            }
        }
        [HttpPost]
        public async Task<IActionResult> CreateOrder([FromBody] CreateOrderRequestDto request)
        {
            try
            {
                var result = await _orderService.CreateOrderAsync(request);
                return CreatedAtAction(nameof(GetOrderById), new { id = result.Id }, new
                {
                    success = true,
                    message = "Tạo đơn hàng mới thành công!",
                    data = result
                });
            }
            catch (Exception ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi tạo đơn hàng!",
                    error = ex.Message
                });
            }
        }
        [HttpGet]
        public async Task<IActionResult> GetOrders([FromQuery] OrderFilterDto filter)
        {
            try
            {
                var result = await _orderService.GetOrdersAsync(filter);
                return Ok(new
                {
                    success = true,
                    message = "Lấy danh sách đơn hàng thành công!",
                    data = result
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi lấy danh sách đơn hàng!",
                    error = ex.Message
                });
            }
        }
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetOrderById([FromRoute] int id)
        {
            try
            {
                var result = await _orderService.GetOrderByIdAsync(id);
                return Ok(new
                {
                    success = true,
                    message = "Lấy thông tin đơn hàng thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra trong quá trình xử lý!",
                    error = ex.Message
                });
            }
        }
        [HttpPut("{id:int}/status")]
        public async Task<IActionResult> UpdateOrderStatus([FromRoute] int id, [FromBody] UpdateOrderStatusDto request)
        {
            try
            {
                var result = await _orderService.UpdateOrderStatusAsync(id, request);
                return Ok(new
                {
                    success = true,
                    message = "Cập nhật trạng thái đơn hàng thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi cập nhật trạng thái đơn hàng!",
                    error = ex.Message
                });
            }
        }

        [HttpPost("{id:int}/suggest-shippers")]
        public async Task<IActionResult> SuggestShippers([FromRoute] int id)
        {
            try
            {
                var result = await _weightedScoringService.SuggestShippersForOrderAsync(id);
                if (result.RecommendedShipper == null)
                {
                    return Ok(new
                    {
                        success = true,
                        message = "Hiện tại không có Shipper nào khả dụng thỏa mãn điều kiện nhận đơn.",
                        data = result
                    });
                }
                return Ok(new
                {
                    success = true,
                    message = $"Đã chấm điểm {result.TotalCandidates} Shipper. Đề xuất tốt nhất: {result.RecommendedShipper.FullName} ({result.RecommendedShipper.TotalScore} điểm).",
                    data = result

                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
        }
        [HttpPost("{id:int}/assign-suggested")]

        public async Task<IActionResult> AssignSuggestedShipper([FromRoute] int id, [FromBody] AssignSuggestedShipperDto? request = null)
        {
            try
            {
                var scoringResult = await _weightedScoringService.AssignSuggestedShipperAsync(id, request?.ShipperId,request?.UpdatedByUserId);
                var updatedOrder = await _orderService.GetOrderByIdAsync(id);
                return Ok(new
                {
                    success = true,
                    message = $"Phân công đơn hàng thành công cho Shipper {updatedOrder.ShipperName}!",
                    data = new
                    {
                        order = updatedOrder,
                        scoringSummary = scoringResult
                    }

                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi phân công đơn hàng tự động!",
                    error = ex.Message
                });
            }
        }
    }
}
