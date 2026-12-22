using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Domain.Interfaces
{
    public interface ICustomerRepository
    {
        Task<IEnumerable<Customer>> GetAllAsync(string? search, int pageIndex, int pageSize);
        Task<int> GetTotalCountAsync(string? search);
        Task<Customer?> GetByIdAsync(int id);
        Task<Customer?> GetByUserIdAsync(int userId);
        Task AddAsync(Customer customer);
        Task UpdateAsync(Customer customer);
        Task<bool> IsPhoneNumberExistsAsync(string phoneNumber, int currentUserId);
        Task<bool> IsEmailExistsAsync(string email, int currentUserId);
        Task SaveChangesAsync();
    }
}
