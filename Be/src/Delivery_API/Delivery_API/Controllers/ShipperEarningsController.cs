using System.Security.Claims;
using Delivery_Application.DTOs.Earning;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Delivery_API.Controllers
{
    [Route("api/shipper-earnings")]
    [ApiController]
    [Authorize(Roles = "Shipper,Tài Xế,Nhân Viên")]
    public class ShipperEarningsController : ControllerBase
    {
        private readonly IShipperEarningService _earningService;

        public ShipperEarningsController(IShipperEarningService earningService)
        {
            _earningService = earningService;
        }

        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary()
        {
            if (!TryGetCurrentUserId(out int userId))
                return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

            try
            {
                var result = await _earningService.GetSummaryByUserIdAsync(userId);
                return Ok(new
                {
                    success = true,
                    message = "Lấy tổng quan doanh thu thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        [HttpGet("history")]
        public async Task<IActionResult> GetHistory([FromQuery] ShipperEarningHistoryQueryDto query)
        {
            if (!TryGetCurrentUserId(out int userId))
                return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

            if (query.StartDate.HasValue && query.EndDate.HasValue && query.StartDate.Value.Date > query.EndDate.Value.Date)
                return BadRequest(new { success = false, message = "Ngày bắt đầu không được lớn hơn ngày kết thúc." });

            try
            {
                var result = await _earningService.GetHistoryByUserIdAsync(userId, query);
                return Ok(new
                {
                    success = true,
                    message = "Lấy lịch sử thu nhập thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetDetail([FromRoute] int id)
        {
            if (!TryGetCurrentUserId(out int userId))
                return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

            try
            {
                var result = await _earningService.GetDetailByUserIdAsync(userId, id);
                return Ok(new
                {
                    success = true,
                    message = "Lấy chi tiết thu nhập đơn hàng thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
        }

        private bool TryGetCurrentUserId(out int userId)
        {
            var claim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(claim, out userId);
        }
    }
}
