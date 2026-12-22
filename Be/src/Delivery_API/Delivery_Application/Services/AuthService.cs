using Delivery_Application.DTOs.Auth;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Services
{
    public class AuthService : IAuthService
    {
        private readonly IUserRepository _userRepository;
        private readonly IPasswordHasher _passwordHasher;
        private readonly IJwtTokenGenerator _jwtTokenGenerator;
        public AuthService(IUserRepository userRepository, IPasswordHasher passwordHasher, IJwtTokenGenerator jwtTokenGenerator) 
        {
            _userRepository = userRepository;
            _passwordHasher = passwordHasher;
            _jwtTokenGenerator = jwtTokenGenerator;
        }

        public async Task<AuthResponseDto> RegisterAsync(RegisterRequestDto request)
        {
           
            var existingUser = await _userRepository.GetByUsernameAsync(request.Username!);
            if (existingUser != null)
            {
                throw new Exception("Tên tài khoản đã tồn tại.");
            }
            var existingEmail = await _userRepository.GetByEmailAsync(request.Email!);
            if (existingEmail != null)
            {
                throw new Exception("Email này đã được sử dụng!");
            }

            var passwordHash = _passwordHasher.HashPassword(request.Password!);

            var newUser = new User
            {
                Username = request.Username!,
                PasswordHash = passwordHash,
                FullName = request.FullName ?? string.Empty,
                Email = request.Email,
                PhoneNumber = request.Phone ?? string.Empty,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            string roleName = string.IsNullOrWhiteSpace(request.RoleName)
            ? "Khách Hàng" : request.RoleName.Trim();
            var role = await _userRepository.GetRoleByNameAsync(roleName); 
            if (role != null)
            {
                newUser.Roles.Add(role);
            }
            await _userRepository.AddAsync(newUser);
            var token = _jwtTokenGenerator.GenerateToken(newUser, roleName); 
            return new AuthResponseDto
            {
                UserId = newUser.Id,
                Username = newUser.Username,
                FullName = newUser.FullName,
                Email = newUser.Email,
                Role = roleName, 
                Token = token
            };

        }

        public async Task<AuthResponseDto> LoginAsync(LoginRequestDto request)
        {
            var user = await _userRepository.GetByUsernameAsync(request.Username!);
            if (user == null)
            {
                throw new Exception("Tên đăng nhập hoặc mật khẩu không chính xác.");
            }
            var isValidPassword = _passwordHasher.VerifyPassword(request.Password!, user.PasswordHash);
            if (!isValidPassword)
            {
                throw new Exception("Tên đăng nhập hoặc mật khẩu không chính xác.");
            }
            if (!user.IsActive)
            {
                throw new Exception("Tài khoản của bạn đã bị tạm khóa bởi Quản trị viên.");
            }
            //  Lấy tên Role chính (mặc định lấy role đầu tiên nếu có)
            string userRole = "Khách Hàng";
            foreach (var r in user.Roles)
            {
                userRole = r.RoleName;
                break;
            }
            //  Sinh Token JWT
            var token = _jwtTokenGenerator.GenerateToken(user, userRole);
            return new AuthResponseDto
            {
                UserId = user.Id,
                Username = user.Username,
                FullName = user.FullName,
                Email = user.Email,
                Role = userRole,
                Token = token
            };
        }
    }
}
