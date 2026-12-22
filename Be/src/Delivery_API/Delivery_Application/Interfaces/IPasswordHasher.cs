using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Interfaces
{
    public interface IPasswordHasher
    {
        // Băm mật khẩu thô thành chuỗi mã hóa an toàn (BCrypt)
        string HashPassword(string password);
        // Kiểm tra mật khẩu thô có khớp với chuỗi đã băm không
        bool VerifyPassword(string password, string hashedPassword);
    }
}
