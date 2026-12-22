using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Infrastructure.Repositories
{
    public class CustomerRepository : ICustomerRepository
    {
        private readonly ApplicationDbContext _context;

        public CustomerRepository(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<Customer>> GetAllAsync(string? search, int pageIndex, int pageSize)
        {
            var query = _context.Customers
                .Include(c => c.User)
                .Include(c => c.Orders)
                .AsNoTracking();

            // Xử lý Lọc / Tìm kiếm
            if (!string.IsNullOrWhiteSpace(search))
            {
                var keyword = search.Trim().ToLower();
                query = query.Where(c =>
                    c.User.FullName.ToLower().Contains(keyword) ||
                    c.User.PhoneNumber.Contains(keyword) ||
                    (c.User.Email != null && c.User.Email.ToLower().Contains(keyword)) ||
                    (c.DefaultAddress != null && c.DefaultAddress.ToLower().Contains(keyword)));
            }
            return await query
           .OrderByDescending(c => c.Id)
           .Skip((pageIndex - 1) * pageSize)
           .Take(pageSize)
           .ToListAsync();
        }

        public async Task<int> GetTotalCountAsync(string? search)
        {
            var query = _context.Customers.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var keyword = search.Trim().ToLower();
                query = query.Where(c =>
                    c.User.FullName.ToLower().Contains(keyword) ||
                    c.User.PhoneNumber.Contains(keyword) ||
                    (c.User.Email != null && c.User.Email.ToLower().Contains(keyword)) ||
                    (c.DefaultAddress != null && c.DefaultAddress.ToLower().Contains(keyword)));
            }
            return await query.CountAsync();
        }

        public async Task<Customer?> GetByIdAsync(int id)
        {
            return await _context.Customers
                .Include(c => c.User)
                .Include(c => c.Orders)
                .FirstOrDefaultAsync(c => c.Id == id);
        }

        public async Task<Customer?> GetByUserIdAsync(int userId)
        {
            return await _context.Customers
                .Include(c => c.User)
                .Include(c => c.Orders)
                .FirstOrDefaultAsync(c => c.UserId == userId);
        }
        public async Task AddAsync(Customer customer)
        {
            await _context.Customers.AddAsync(customer);
        }

        public Task UpdateAsync(Customer customer)
        {
            _context.Customers.Update(customer);
            return Task.CompletedTask;
        }

        public async Task<bool> IsPhoneNumberExistsAsync(string phoneNumber, int currentUserId)
        {
            return await _context.Users
                .AnyAsync(u => u.PhoneNumber == phoneNumber && u.Id != currentUserId);
        }
        public async Task<bool> IsEmailExistsAsync(string email, int currentUserId)
        {
            return await _context.Users
                .AnyAsync(u => u.Email == email && u.Id != currentUserId);
        }
        public async Task SaveChangesAsync()
        {
            await _context.SaveChangesAsync();
        }

    }
}
