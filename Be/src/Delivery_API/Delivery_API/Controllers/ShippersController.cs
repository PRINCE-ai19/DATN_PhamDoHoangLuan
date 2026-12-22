using Delivery_Application.Algorithms.Interface;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Delivery_API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ShippersController : ControllerBase
    {
        private readonly IShipperService _shipperService;
        private readonly IGreedyRoutingService _greedyRoutingService;

        public ShippersController(IShipperService shipperService, IGreedyRoutingService greedyRoutingService)
        {
            _shipperService = shipperService;
            _greedyRoutingService = greedyRoutingService;
        }

        [HttpGet]
        public async Task<IActionResult> GetShippers([FromQuery] ShipperFilterDto filter)
        {
            try
            {
                var result = await _shipperService.GetShippersAsync(filter);
                return Ok(new
                {
                    success = true,
                    message = "Lấy danh sách Shipper thành công!",
                    data = result
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi lấy danh sách Shipper!",
                    error = ex.Message
                });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetShipperById([FromRoute] int id)
        {
            try
            {
                var result = await _shipperService.GetShipperByIdAsync(id);
                return Ok(new
                {
                    success = true,
                    message = "Lấy thông tin chi tiết Shipper thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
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

        [HttpPost]
        public async Task<IActionResult> CreateShipper([FromBody] CreateShipperAdminRequestDto request)
        {
            try
            {
                var created = await _shipperService.CreateShipperByAdminAsync(request);
                return CreatedAtAction(nameof(GetShipperById), new { id = created.Id }, new
                {
                    success = true,
                    message = "Thêm mới hồ sơ tài xế thành công!",
                    data = created
                });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi tạo tài khoản tài xế!",
                    error = ex.Message
                });
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateShipper([FromRoute] int id, [FromBody] UpdateShipperAdminRequestDto request)
        {
            try
            {
                var updated = await _shipperService.UpdateShipperByAdminAsync(id, request);
                return Ok(new
                {
                    success = true,
                    message = "Cập nhật thông tin tài xế thành công!",
                    data = updated
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi cập nhật thông tin tài xế!",
                    error = ex.Message
                });
            }
        }

        [HttpPut("{id:int}/active")]
        public async Task<IActionResult> ToggleShipperActive([FromRoute] int id, [FromBody] ToggleShipperActiveRequestDto request)
        {
            try
            {
                var updated = await _shipperService.ToggleActiveStatusAsync(id, request.IsActive);
                return Ok(new
                {
                    success = true,
                    message = request.IsActive
                        ? "Đã mở khóa tài khoản tài xế thành công!"
                        : "Đã tạm khóa tài khoản tài xế thành công!",
                    data = updated
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi cập nhật trạng thái tài khoản!",
                    error = ex.Message
                });
            }
        }

        [HttpPut("{id:int}/status")]
        public async Task<IActionResult> UpdateStatus([FromRoute] int id, [FromBody] UpdateShipperStatusDto request)
        {
            try
            {
                var result = await _shipperService.UpdateStatusAsync(id, request);
                return Ok(new
                {
                    success = true,
                    message = "Cập nhật trạng thái làm việc thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi cập nhật trạng thái làm việc!",
                    error = ex.Message
                });
            }
        }

        [HttpGet("{id:int}/location")]
        public async Task<IActionResult> GetLocation([FromRoute] int id)
        {
            try
            {
                var shipper = await _shipperService.GetShipperByIdAsync(id);
                return Ok(new
                {
                    success = true,
                    message = "Lấy vị trí GPS của Shipper thành công!",
                    data = new
                    {
                        shipperId = shipper.Id,
                        fullName = shipper.FullName,
                        phoneNumber = shipper.PhoneNumber,
                        latitude = shipper.CurrentLatitude,
                        longitude = shipper.CurrentLongitude,
                        lastLocationUpdate = shipper.LastLocationUpdate
                    }
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi lấy vị trí GPS!",
                    error = ex.Message
                });
            }
        }

        [HttpPut("{id:int}/location")]
        public async Task<IActionResult> UpdateLocation([FromRoute] int id, [FromBody] UpdateShipperLocationDto request)
        {
            try
            {
                var result = await _shipperService.UpdateLocationAsync(id, request);
                return Ok(new
                {
                    success = true,
                    message = "Cập nhật vị trí GPS thành công!",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi cập nhật vị trí GPS!",
                    error = ex.Message
                });
            }
        }

        [HttpPost("{shipperId:int}/optimize-route")]
        public async Task<IActionResult> OptimizeRoute([FromRoute] int shipperId)
        {
            try
            {
                var result = await _greedyRoutingService.OptimizeRouteForShipperAsync(shipperId);
                if (result.TotalOrders == 0)
                {
                    return Ok(new
                    {
                        success = true,
                        message = "Shipper hiện không có đơn hàng nào đang trong tiến trình giao để tối ưu lộ trình.",
                        data = result
                    });
                }
                return Ok(new
                {
                    success = true,
                    message = $"Đã tối ưu lộ trình giao {result.TotalOrders} đơn hàng bằng thuật toán Greedy! " +
                              $"Tổng quãng đường: {result.TotalDistanceKm} km, Tổng thời gian dự kiến: {result.TotalDurationMinutes} phút.",
                    data = result
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Có lỗi xảy ra khi tối ưu hóa lộ trình giao hàng!",
                    error = ex.Message
                });
            }
        }
    }
}
