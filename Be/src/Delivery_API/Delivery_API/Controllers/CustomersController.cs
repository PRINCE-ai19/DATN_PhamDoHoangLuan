using Delivery_Application.DTOs.Customer;
using Delivery_Application.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.IO;
using System.Linq;

namespace Delivery_API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class CustomersController : ControllerBase
    {
        private readonly ICustomerService _customerService;
        private readonly ICustomerNotificationService _notificationService;
        private readonly IWebHostEnvironment _env;

        public CustomersController(
            ICustomerService customerService,
            ICustomerNotificationService notificationService,
            IWebHostEnvironment env)
        {
            _customerService = customerService;
            _notificationService = notificationService;
            _env = env;
        }
        [HttpPost("register")]
        public async Task<IActionResult> RegisterCustomer([FromBody] RegisterCustomerRequestDto request)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Thông tin đăng ký không hợp lệ.",
                    errors = ModelState
                });
            }

            try
            {
                var created = await _customerService.RegisterCustomerAsync(request);
                return CreatedAtAction(nameof(GetCustomerById), new { id = created.Id }, new
                {
                    success = true,
                    message = "Đăng ký tài khoản khách hàng thành công!",
                    data = created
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
                    message = "Có lỗi xảy ra khi đăng ký tài khoản khách hàng!",
                    error = ex.Message
                });
            }
        }

        [HttpGet]
        public async Task<IActionResult> GetCustomers([FromQuery] CustomerFilterDto filter)
        {
            try
            {
                var result = await _customerService.GetCustomersAsync(filter);
                return Ok(new
                {
                    success = true,
                    message = "Lấy danh sách khách hàng thành công!",
                    data = result
                });
            }
            catch (Exception ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
        }
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetCustomerById([FromRoute] int id)
        {
            try
            {
                var customer = await _customerService.GetCustomerByIdAsync(id);
                if (customer == null)
                {
                    return NotFound(new
                    {
                        success = false,
                        message = $"Không tìm thấy khách hàng với ID = {id}"
                    });
                }

                return Ok(new
                {
                    success = true,
                    message = "Lấy thông tin chi tiết khách hàng thành công!",
                    data = customer
                });
            }
            catch (Exception ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
        }
        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateCustomer([FromRoute] int id, [FromBody] UpdateCustomerRequestDto request)
        {
            try
            {
                var updatedCustomer = await _customerService.UpdateCustomerAsync(id, request);
                return Ok(new
                {
                    success = true,
                    message = "Cập nhật thông tin khách hàng thành công!",
                    data = updatedCustomer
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
                    message = "Có lỗi xảy ra trong quá trình xử lý!",
                    error = ex.Message
                });
            }
        }

        [HttpPost("{id:int}/avatar")]
        [RequestSizeLimit(5 * 1024 * 1024)]
        public async Task<IActionResult> UploadAvatar([FromRoute] int id, IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest(new { success = false, message = "Vui lòng chọn tệp ảnh hợp lệ!" });

            if (file.Length > 5 * 1024 * 1024)
                return BadRequest(new { success = false, message = "Ảnh đại diện không được vượt quá 5MB!" });

            var allowedExts = new[] { ".jpg", ".jpeg", ".png", ".webp" };
            var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant();
            if (string.IsNullOrEmpty(ext) || !allowedExts.Contains(ext))
                ext = ".jpg";

            var webRoot = _env.WebRootPath;
            if (string.IsNullOrWhiteSpace(webRoot))
                webRoot = Path.Combine(_env.ContentRootPath, "wwwroot");

            var avatarsDir = Path.Combine(webRoot, "uploads", "avatars");
            Directory.CreateDirectory(avatarsDir);

            var fileName = $"customer_{id}_{Guid.NewGuid():N}{ext}";
            var fullPath = Path.Combine(avatarsDir, fileName);

            await using (var stream = new FileStream(fullPath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var relativeUrl = $"/uploads/avatars/{fileName}";
            var updatedUrl = await _customerService.UpdateAvatarAsync(id, relativeUrl);
            if (updatedUrl == null)
            {
                if (System.IO.File.Exists(fullPath)) System.IO.File.Delete(fullPath);
                return NotFound(new { success = false, message = "Không tìm thấy thông tin khách hàng!" });
            }

            return Ok(new
            {
                success = true,
                message = "Cập nhật ảnh đại diện thành công!",
                avatarUrl = updatedUrl,
                data = new { avatarUrl = updatedUrl }
            });
        }

        [HttpPut("{id:int}/change-password")]
        public async Task<IActionResult> ChangePassword([FromRoute] int id, [FromBody] ChangeCustomerPasswordDto request)
        {
            try
            {
                await _customerService.ChangePasswordAsync(id, request.OldPassword, request.NewPassword);
                return Ok(new { success = true, message = "Đổi mật khẩu thành công!" });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (Exception ex) when (ex is ArgumentException || ex is InvalidOperationException)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "Đổi mật khẩu thất bại!", error = ex.Message });
            }
        }

        [HttpGet("{id:int}/notifications")]
        public async Task<IActionResult> GetNotifications([FromRoute] int id, [FromQuery] int limit = 50)
        {
            var items = await _notificationService.GetNotificationsAsync(id, limit);
            var unreadCount = await _notificationService.GetUnreadCountAsync(id);
            return Ok(new
            {
                success = true,
                unreadCount,
                data = items
            });
        }

        [HttpGet("{id:int}/notifications/unread-count")]
        public async Task<IActionResult> GetUnreadNotificationCount([FromRoute] int id)
        {
            var unreadCount = await _notificationService.GetUnreadCountAsync(id);
            return Ok(new
            {
                success = true,
                unreadCount
            });
        }

        [HttpPut("{id:int}/notifications/{notificationId:int}/read")]
        public async Task<IActionResult> MarkNotificationAsRead([FromRoute] int id, [FromRoute] int notificationId)
        {
            var ok = await _notificationService.MarkAsReadAsync(notificationId, id);
            if (!ok)
            {
                return NotFound(new { success = false, message = "Không tìm thấy thông báo." });
            }
            return Ok(new { success = true });
        }

        [HttpPut("{id:int}/notifications/read-all")]
        public async Task<IActionResult> MarkAllNotificationsAsRead([FromRoute] int id)
        {
            var updated = await _notificationService.MarkAllAsReadAsync(id);
            return Ok(new { success = true, updatedCount = updated });
        }

        [HttpPut("{id:int}/active")]
        public async Task<IActionResult> ToggleCustomerActive([FromRoute] int id, [FromBody] ToggleCustomerActiveDto request)
        {
            try
            {
                var updated = await _customerService.ToggleActiveStatusAsync(id, request.IsActive);
                return Ok(new
                {
                    success = true,
                    message = request.IsActive
                        ? "Đã mở khóa tài khoản khách hàng thành công!"
                        : "Đã tạm khóa tài khoản khách hàng thành công!",
                    data = updated
                });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = "Lỗi khi cập nhật trạng thái tài khoản!", error = ex.Message });
            }
        }
    }

    public class ToggleCustomerActiveDto
    {
        public bool IsActive { get; set; }
    }

    public class ChangeCustomerPasswordDto
    {
        public string OldPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }
}
