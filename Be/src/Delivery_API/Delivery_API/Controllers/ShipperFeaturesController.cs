using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Delivery_API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ShipperFeaturesController : ControllerBase
{
    private readonly IShipperFeatureService _service;
    private readonly IWebHostEnvironment _env;

    public ShipperFeaturesController(IShipperFeatureService service, IWebHostEnvironment env)
    {
        _service = service;
        _env = env;
    }


    [HttpPost("register")]
    public async Task<IActionResult> RegisterShipper([FromBody] RegisterShipperDto dto)
    {
        try
        {
            var res = await _service.RegisterShipperAsync(dto);
            return Ok(res);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("{id}/profile")]
    public async Task<IActionResult> GetProfile(int id)
    {
        try
        {
            var profile = await _service.GetProfileAsync(id);
            return Ok(profile);
        }
        catch (Exception ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPut("{id}/profile")]
    public async Task<IActionResult> UpdateProfile(int id, [FromBody] ShipperProfileUpdateDto dto)
    {
        var ok = await _service.UpdateProfileAsync(id, dto);
        if (!ok) return BadRequest(new { message = "Không thể cập nhật hồ sơ!" });
        return Ok(new { message = "Cập nhật hồ sơ thành công!" });
    }

    [HttpPost("{id}/avatar")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<IActionResult> UploadAvatar(int id, IFormFile file)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "Vui lòng chọn tệp ảnh hợp lệ!" });

        if (file.Length > 5 * 1024 * 1024)
            return BadRequest(new { message = "Ảnh đại diện không được vượt quá 5MB!" });

        var allowedExts = new[] { ".jpg", ".jpeg", ".png", ".webp" };
        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant();
        if (string.IsNullOrEmpty(ext) || !allowedExts.Contains(ext))
            ext = ".jpg";

        var webRoot = _env.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
            webRoot = Path.Combine(_env.ContentRootPath, "wwwroot");

        var avatarsDir = Path.Combine(webRoot, "uploads", "avatars");
        Directory.CreateDirectory(avatarsDir);

        var fileName = $"shipper_{id}_{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(avatarsDir, fileName);

        await using (var stream = new FileStream(fullPath, FileMode.Create))
        {
            await file.CopyToAsync(stream);
        }

        var relativeUrl = $"/uploads/avatars/{fileName}";
        var updatedUrl = await _service.UpdateAvatarAsync(id, relativeUrl);
        if (updatedUrl == null)
        {
            if (System.IO.File.Exists(fullPath)) System.IO.File.Delete(fullPath);
            return NotFound(new { message = "Không tìm thấy thông tin tài xế!" });
        }

        return Ok(new
        {
            message = "Cập nhật ảnh đại diện thành công!",
            avatarUrl = updatedUrl
        });
    }

    [HttpPut("{id}/change-password")]
    public async Task<IActionResult> ChangePassword(int id, [FromBody] ChangePasswordDto dto)
    {
        try
        {
            var ok = await _service.ChangePasswordAsync(id, dto);
            if (!ok) return BadRequest(new { message = "Đổi mật khẩu thất bại!" });
            return Ok(new { message = "Đổi mật khẩu thành công!" });
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("{id}/notifications")]
    public async Task<IActionResult> GetNotifications(int id)
    {
        var list = await _service.GetNotificationsAsync(id);
        return Ok(list);
    }

    [HttpPut("notifications/{notificationId}/read")]
    public async Task<IActionResult> MarkNotificationRead(int notificationId)
    {
        var ok = await _service.MarkNotificationAsReadAsync(notificationId);
        return Ok(new { success = ok });
    }
}
