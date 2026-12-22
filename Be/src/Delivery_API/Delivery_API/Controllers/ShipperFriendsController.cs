using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Delivery_API.Controllers;

[ApiController]
[Route("api/shipper-friends")]
[Authorize(Roles = "Shipper,Tài Xế,Nhân Viên")]
public class ShipperFriendsController : ControllerBase
{
    private readonly IShipperFriendService _friendService;
    private readonly IOrderShareService _orderShareService;

    public ShipperFriendsController(
        IShipperFriendService friendService,
        IOrderShareService orderShareService)
    {
        _friendService = friendService;
        _orderShareService = orderShareService;
    }

    [HttpGet]
    public async Task<IActionResult> GetFriends()
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _friendService.GetFriendsOverviewByUserIdAsync(userId);
            return Ok(new { success = true, message = "Lấy danh sách bạn bè thành công.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("online")]
    public async Task<IActionResult> GetOnlineAvailableFriends([FromQuery] int? orderId = null)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _friendService.GetOnlineAvailableFriendsByUserIdAsync(userId);
            if (orderId.HasValue && orderId.Value > 0)
            {
                var rejectedIds = await _orderShareService.GetRejectedShipperIdsForOrderAsync(orderId.Value);
                if (rejectedIds.Count > 0)
                {
                    var rejectedSet = new HashSet<int>(rejectedIds);
                    data = data.Where(f => !rejectedSet.Contains(f.ShipperId)).ToList();
                }
            }
            return Ok(new { success = true, message = "Lấy danh sách bạn bè đang sẵn sàng nhận đơn thành công.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
    }

    [HttpGet("search")]
    public async Task<IActionResult> SearchShippers([FromQuery] string? keyword)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _friendService.SearchShippersByUserIdAsync(userId, keyword);
            return Ok(new { success = true, message = "Tìm kiếm Shipper thành công.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
    }

    [HttpPost("request")]
    public async Task<IActionResult> SendFriendRequest([FromBody] SendFriendRequestDto dto)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        if (dto == null || dto.FriendShipperId <= 0)
            return BadRequest(new { success = false, message = "Vui lòng chọn Shipper hợp lệ." });

        try
        {
            var data = await _friendService.SendFriendRequestByUserIdAsync(userId, dto.FriendShipperId);
            return Ok(new { success = true, message = "Đã gửi lời mời kết bạn thành công.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
        catch (Exception ex) when (ex is ArgumentException || ex is InvalidOperationException)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    [HttpPut("{id:int}/accept")]
    public async Task<IActionResult> AcceptFriendRequest([FromRoute] int id)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            var data = await _friendService.AcceptFriendRequestByUserIdAsync(userId, id);
            return Ok(new { success = true, message = "Đã chấp nhận lời mời kết bạn.", data });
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
    public async Task<IActionResult> RejectFriendRequest([FromRoute] int id)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            await _friendService.RejectFriendRequestByUserIdAsync(userId, id);
            return Ok(new { success = true, message = "Đã từ chối lời mời kết bạn." });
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

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> RemoveFriendship([FromRoute] int id)
    {
        if (!TryGetCurrentUserId(out int userId))
            return Unauthorized(new { success = false, message = "Không xác định được tài khoản từ token." });

        try
        {
            await _friendService.RemoveFriendshipByUserIdAsync(userId, id);
            return Ok(new { success = true, message = "Đã hủy kết bạn thành công." });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { success = false, message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { success = false, message = ex.Message });
        }
    }

    private bool TryGetCurrentUserId(out int userId)
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(claim, out userId);
    }
}
