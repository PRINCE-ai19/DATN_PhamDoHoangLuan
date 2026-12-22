using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Customer;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Services
{
    public class CustomerService : ICustomerService
    {
        private readonly ICustomerRepository _customerRepository;
        private readonly IUserRepository _userRepository;
        private readonly IPasswordHasher _passwordHasher;

        public CustomerService(
            ICustomerRepository customerRepository,
            IUserRepository userRepository,
            IPasswordHasher passwordHasher)
        {
            _customerRepository = customerRepository;
            _userRepository = userRepository;
            _passwordHasher = passwordHasher;
        }
        public async Task<PagedResultDto<CustomerResponseDto>> GetCustomersAsync(CustomerFilterDto filter)
        {
            // Chuẩn hóa tham số phân trang đầu vào
            int pageIndex = filter.PageIndex < 1 ? 1 : filter.PageIndex;
            int pageSize = filter.PageSize < 1 ? 10 : filter.PageSize;

            var customers = await _customerRepository.GetAllAsync(filter.Search, pageIndex, pageSize);
            var totalCount = await _customerRepository.GetTotalCountAsync(filter.Search);

            // Ánh xạ (Mapping) từ Entity sang Response DTO
            var dtos = customers.Select(c => MapToResponseDto(c)).ToList();

            return new PagedResultDto<CustomerResponseDto>
            {
                Items = dtos,
                TotalCount = totalCount,
                PageIndex = pageIndex,
                PageSize = pageSize
            };
        }
        public async Task<CustomerResponseDto?> GetCustomerByIdAsync(int id)
        {
            var customer = await _customerRepository.GetByIdAsync(id);
            if (customer == null) return null;

            return MapToResponseDto(customer);
        }

        public async Task<CustomerResponseDto> RegisterCustomerAsync(RegisterCustomerRequestDto request)
        {
            var username = request.Username.Trim();
            var fullName = request.FullName.Trim();
            var phone = request.PhoneNumber.Trim();
            var email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim();

            var existingUser = await _userRepository.GetByUsernameAsync(username);
            if (existingUser != null)
            {
                throw new InvalidOperationException("Tên đăng nhập đã tồn tại trong hệ thống.");
            }

            bool isPhoneTaken = await _customerRepository.IsPhoneNumberExistsAsync(phone, 0);
            if (isPhoneTaken)
            {
                throw new InvalidOperationException("Số điện thoại này đã được đăng ký bởi tài khoản khác.");
            }

            if (!string.IsNullOrWhiteSpace(email))
            {
                bool isEmailTaken = await _customerRepository.IsEmailExistsAsync(email, 0);
                if (isEmailTaken)
                {
                    throw new InvalidOperationException("Email này đã được sử dụng bởi tài khoản khác.");
                }
            }

            var newUser = new User
            {
                Username = username,
                PasswordHash = _passwordHasher.HashPassword(request.Password),
                FullName = fullName,
                PhoneNumber = phone,
                Email = email,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };

            var customerRole = await _userRepository.GetRoleByNameAsync("Khách Hàng")
                ?? await _userRepository.GetRoleByNameAsync("Customer");
            if (customerRole != null)
            {
                newUser.Roles.Add(customerRole);
            }

            await _userRepository.AddAsync(newUser);

            var customer = new Customer
            {
                UserId = newUser.Id,
                DefaultAddress = string.IsNullOrWhiteSpace(request.DefaultAddress)
                    ? null
                    : request.DefaultAddress.Trim(),
                TotalOrdersPlaced = 0,
                User = newUser
            };

            await _customerRepository.AddAsync(customer);
            await _customerRepository.SaveChangesAsync();

            return MapToResponseDto(customer);
        }

        public async Task<CustomerResponseDto> UpdateCustomerAsync(int id, UpdateCustomerRequestDto request)
        {
     
            var customer = await _customerRepository.GetByIdAsync(id);
            if (customer == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy khách hàng với ID = {id}");
            }

        
            bool isPhoneTaken = await _customerRepository.IsPhoneNumberExistsAsync(request.PhoneNumber, customer.UserId);
            if (isPhoneTaken)
            {
                throw new InvalidOperationException("Số điện thoại này đã được sử dụng bởi một tài khoản khác.");
            }

        
            if (!string.IsNullOrWhiteSpace(request.Email))
            {
                bool isEmailTaken = await _customerRepository.IsEmailExistsAsync(request.Email, customer.UserId);
                if (isEmailTaken)
                {
                    throw new InvalidOperationException("Email này đã được sử dụng bởi một tài khoản khác.");
                }
            }

            //  Cập nhật thông tin vào bảng User
            customer.User.FullName = request.FullName.Trim();
            customer.User.PhoneNumber = request.PhoneNumber.Trim();
            customer.User.Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim();
            customer.User.UpdatedAt = DateTime.UtcNow;

            //  Cập nhật thông tin vào bảng Customer
            customer.DefaultAddress = request.DefaultAddress?.Trim();
            customer.DefaultLatitude = request.DefaultLatitude;
            customer.DefaultLongitude = request.DefaultLongitude;

       
            await _customerRepository.UpdateAsync(customer);
            await _customerRepository.SaveChangesAsync();

          
            return MapToResponseDto(customer);
        }

        public async Task<CustomerResponseDto> ToggleActiveStatusAsync(int id, bool isActive)
        {
            var customer = await _customerRepository.GetByIdAsync(id);
            if (customer == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy khách hàng với ID = {id}");
            }

            customer.User.IsActive = isActive;
            customer.User.UpdatedAt = DateTime.UtcNow;

            await _customerRepository.UpdateAsync(customer);
            await _customerRepository.SaveChangesAsync();

            return MapToResponseDto(customer);
        }

        public async Task<string?> UpdateAvatarAsync(int id, string avatarUrl)
        {
            var customer = await _customerRepository.GetByIdAsync(id);
            if (customer == null) return null;

            customer.User.AvatarUrl = avatarUrl;
            customer.User.UpdatedAt = DateTime.UtcNow;

            await _customerRepository.UpdateAsync(customer);
            await _customerRepository.SaveChangesAsync();

            return customer.User.AvatarUrl;
        }

        public async Task<bool> ChangePasswordAsync(int id, string oldPassword, string newPassword)
        {
            if (string.IsNullOrWhiteSpace(oldPassword) || string.IsNullOrWhiteSpace(newPassword))
                throw new ArgumentException("Vui lòng nhập đầy đủ mật khẩu cũ và mật khẩu mới.");

            if (newPassword.Length < 6)
                throw new ArgumentException("Mật khẩu mới phải có ít nhất 6 ký tự.");

            var customer = await _customerRepository.GetByIdAsync(id);
            if (customer == null)
                throw new KeyNotFoundException($"Không tìm thấy khách hàng với ID = {id}");

            if (!_passwordHasher.VerifyPassword(oldPassword, customer.User.PasswordHash))
                throw new InvalidOperationException("Mật khẩu hiện tại không chính xác!");

            customer.User.PasswordHash = _passwordHasher.HashPassword(newPassword);
            customer.User.UpdatedAt = DateTime.UtcNow;

            await _customerRepository.UpdateAsync(customer);
            await _customerRepository.SaveChangesAsync();

            return true;
        }

        private static CustomerResponseDto MapToResponseDto(Customer customer)
        {
            return new CustomerResponseDto
            {
                Id = customer.Id,
                UserId = customer.UserId,
                Username = customer.User?.Username ?? string.Empty,
                FullName = customer.User?.FullName ?? string.Empty,
                PhoneNumber = customer.User?.PhoneNumber ?? string.Empty,
                Email = customer.User?.Email,
                AvatarUrl = customer.User?.AvatarUrl,
                IsActive = customer.User?.IsActive ?? true,
                CreatedAt = customer.User?.CreatedAt ?? DateTime.MinValue,
                DefaultAddress = customer.DefaultAddress,
                DefaultLatitude = customer.DefaultLatitude,
                DefaultLongitude = customer.DefaultLongitude,
                TotalOrdersPlaced = customer.Orders != null && customer.Orders.Count > 0
                    ? customer.Orders.Count
                    : customer.TotalOrdersPlaced
            };
        }

    }
}
