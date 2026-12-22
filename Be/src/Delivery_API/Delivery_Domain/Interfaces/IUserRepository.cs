using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Domain.Interfaces
{
    public interface IUserRepository
    {
        Task<User?> GetByIdAsync(int id);
        Task<User?> GetByUsernameAsync(string username);
       
        Task<User?> GetByEmailAsync(string email);
       
        Task<Role?> GetRoleByNameAsync(string roleName);
      
        Task AddAsync(User user);

    }
}
