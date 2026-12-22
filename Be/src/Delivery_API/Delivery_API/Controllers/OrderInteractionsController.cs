using Delivery_Application.DTOs.Order;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Delivery_API.Controllers
{
    [Route("api/orders")]
    [ApiController]
    public class OrderInteractionsController : ControllerBase
    {
        private readonly IOrderInteractionService _orderInteractionService;

        public OrderInteractionsController(IOrderInteractionService orderInteractionService)
        {
            _orderInteractionService = orderInteractionService;
        }

        // KHÁCH HÀNG CHỌN SHIPPER TỪ DANH SÁCH GỢI Ý -> BẮN POPUP REAL-TIME TỚI APP SHIPPER
        [HttpPost("{id:int}/request-shipper")]
        public async Task<IActionResult> RequestShipper([FromRoute] int id, [FromBody] RequestShipperDto body)
        {
            try
            {
                var result = await _orderInteractionService.RequestShipperAsync(id, body);
                return Ok(new
                {
                    success = true,
                    message = result.Message,
                    data = result.Offer
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        // SHIPPER BẤM "NHẬN ĐƠN" -> BẮN REAL-TIME SANG APP KHÁCH HÀNG & ADMIN
        [HttpPost("{id:int}/accept")]
        public async Task<IActionResult> AcceptOrder([FromRoute] int id, [FromBody] ShipperActionDto body)
        {
            try
            {
                var result = await _orderInteractionService.AcceptOrderAsync(id, body);
                return Ok(new
                {
                    success = true,
                    message = "Nhận đơn hàng thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        // SHIPPER BẤM "TỪ CHỐI" -> TRẢ ĐƠN VỀ PENDING & BÁO KHÁCH CHỌN SHIPPER KHÁC
        [HttpPost("{id:int}/reject")]
        public async Task<IActionResult> RejectOrder([FromRoute] int id, [FromBody] ShipperActionDto body)
        {
            try
            {
                await _orderInteractionService.RejectOrderAsync(id, body);
                return Ok(new { success = true, message = "Đã từ chối đơn hàng." });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        // KHÁCH HÀNG BẤM "HỦY ĐƠN" -> CHUYỂN SANG RETURNED (ĐÃ TRẢ HÀNG) & BẮN THÔNG BÁO REAL-TIME CHO SHIPPER
        [HttpPost("{id:int}/customer-cancel")]
        public async Task<IActionResult> CustomerCancelOrder([FromRoute] int id, [FromBody] CustomerCancelOrderDto body)
        {
            try
            {
                await _orderInteractionService.CustomerCancelOrderAsync(id, body);
                return Ok(new { success = true, message = "Đã hủy đơn và chuyển sang trạng thái Đã trả hàng!" });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
        }

        // SHIPPER BẤM "HỦY CHUYẾN" SAU KHI ĐÃ NHẬN -> TRẢ ĐƠN VỀ PENDING, LOẠI SHIPPER KHỎI GỢI Ý LẠI & BÁO KHÁCH HÀNG
        [HttpPost("{id:int}/shipper-cancel")]
        public async Task<IActionResult> ShipperCancelOrder([FromRoute] int id, [FromBody] ShipperCancelOrderDto body)
        {
            try
            {
                await _orderInteractionService.ShipperCancelOrderAsync(id, body);
                return Ok(new { success = true, message = "Đã hủy chuyến và thông báo cho khách hàng." });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
        }

        // KHÁCH HÀNG XÓA ĐƠN HÀNG (CHỈ ĐƯỢC XÓA KHI CHƯA CÓ TÀI XẾ HOẶC ĐÃ HỦY)
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteOrder([FromRoute] int id, [FromQuery] int? customerId)
        {
            try
            {
                await _orderInteractionService.DeleteOrderAsync(id, customerId);
                return Ok(new { success = true, message = "Đã xóa đơn hàng thành công!" });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
        }

        // SHIPPER BẤM "KẾT THÚC CHUYẾN" -> HOÀN THÀNH ĐƠN, TÍNH MAE/RMSE & BẮN THÔNG BÁO ĐÁNH GIÁ SAO SANG KHÁCH
        [HttpPost("{id:int}/complete")]
        public async Task<IActionResult> CompleteOrder([FromRoute] int id, [FromBody] ShipperActionDto body)
        {
            try
            {
                var completedInfo = await _orderInteractionService.CompleteOrderAsync(id, body);
                return Ok(new
                {
                    success = true,
                    message = "Đã kết thúc chuyến và hoàn thành đơn hàng!",
                    data = completedInfo
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        // LẤY LỊCH SỬ TIN NHẮN CHAT CỦA 1 ĐƠN HÀNG
        [HttpGet("{id:int}/messages")]
        public async Task<IActionResult> GetMessages([FromRoute] int id)
        {
            var messages = await _orderInteractionService.GetMessagesAsync(id);
            return Ok(new { success = true, data = messages });
        }

        // GỬI TIN NHẮN CHAT REAL-TIME GIỮA KHÁCH HÀNG & TÀI XẾ
        [HttpPost("{id:int}/messages")]
        public async Task<IActionResult> SendMessage([FromRoute] int id, [FromBody] SendChatMessageDto body)
        {
            try
            {
                var dto = await _orderInteractionService.SendMessageAsync(id, body);
                return Ok(new { success = true, data = dto });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        // KHÁCH HÀNG ĐÁNH GIÁ ĐƠN HÀNG (1 - 5 SAO) & TỰ CẬP NHẬT RATING TRUNG BÌNH CỦA SHIPPER
        [HttpPost("{id:int}/review")]
        public async Task<IActionResult> CreateReview([FromRoute] int id, [FromBody] CreateOrderReviewDto body)
        {
            try
            {
                var result = await _orderInteractionService.CreateReviewAsync(id, body);
                return Ok(new
                {
                    success = true,
                    message = "Cảm ơn bạn đã đánh giá đơn hàng!",
                    data = result
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        // LẤY ĐÁNH GIÁ CỦA 1 ĐƠN HÀNG
        [HttpGet("{id:int}/review")]
        public async Task<IActionResult> GetReviewByOrder([FromRoute] int id)
        {
            var review = await _orderInteractionService.GetReviewByOrderAsync(id);
            return Ok(new { success = true, data = review });
        }

        // LẤY DANH SÁCH ĐÁNH GIÁ CHO WEB ADMIN
        [HttpGet("reviews")]
        public async Task<IActionResult> GetAllReviews()
        {
            var reviews = await _orderInteractionService.GetAllReviewsAsync();
            return Ok(new { success = true, data = reviews });
        }
    }
}
