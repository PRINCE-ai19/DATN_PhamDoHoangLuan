using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Interfaces
{
    public interface IJwtTokenGenerator
    {
        string GenerateToken(User user, string roleName);

    }
}
