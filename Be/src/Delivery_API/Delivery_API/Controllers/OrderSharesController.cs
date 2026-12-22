using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using Delivery_Application.DTOs.OrderShare;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Delivery_API.Controllers;

[ApiController]
[Route("api/order-shares")]
[Authorize(Roles = "Shipper,Tài Xế,Nhân Viên")]
public class OrderSharesController : ControllerBase
{
    private readonly IOrderShareService _orderShareService;

    public OrderSharesController(IOrderShareService orderShareService)
    {
        _orderShareService = orderShareService;
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrderShare([FromBody] CreateOrderShareRequestDto dto)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _orderShareService.CreateOrderShareByUserIdAsync(userId, dto);
            return Ok(new { success = true, message = "Đã gửi lời mời chia sẻ đơn hàng thành công.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { success = false, message = ex.Message });
        }
        catch (Exception ex) when (ex is ArgumentException || ex is InvalidOperationException)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("received")]
    public async Task<IActionResult> GetReceivedShares()
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _orderShareService.GetReceivedSharesByUserIdAsync(userId);
            return Ok(new { success = true, message = "Lấy danh sách đơn hàng được chia sẻ cho bạn thành công.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("sent")]
    public async Task<IActionResult> GetSentShares()
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _orderShareService.GetSentSharesByUserIdAsync(userId);
            return Ok(new { success = true, message = "Lấy lịch sử chia sẻ đơn hàng thành công.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
    }

    [HttpPut("{id:int}/accept")]
    public async Task<IActionResult> AcceptOrderShare([FromRoute] int id)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _orderShareService.AcceptOrderShareByUserIdAsync(userId, id);
            return Ok(new { success = true, message = data.Message, data });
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

    [HttpPut("{id:int}/reject")]
    public async Task<IActionResult> RejectOrderShare([FromRoute] int id)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _orderShareService.RejectOrderShareByUserIdAsync(userId, id);
            return Ok(new { success = true, message = data.Message, data });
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

    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> CancelOrderShare([FromRoute] int id)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _orderShareService.CancelOrderShareByUserIdAsync(userId, id);
            return Ok(new { success = true, message = data.Message, data });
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

    private bool TryGetCurrentUserId(out int userId)
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(claim, out userId);
    }
}
