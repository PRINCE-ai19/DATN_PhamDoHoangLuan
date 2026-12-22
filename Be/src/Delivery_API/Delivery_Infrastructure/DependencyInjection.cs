using Delivery_Application.Algorithms;
using Delivery_Application.Algorithms.Interface;
using Delivery_Application.Interfaces;
using Delivery_Application.Services;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence;
using Delivery_Infrastructure.Repositories;
using Delivery_Infrastructure.Security;
using Delivery_Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Delivery_Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? "Server=DESKTOP-687T6QE;Database=Delivery_Dev;User Id=sa;Password=123;TrustServerCertificate=True;Encrypt=False;";

        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseSqlServer(connectionString));

        // Đăng ký Security Services
        services.AddScoped<IPasswordHasher, PasswordHasher>();
        services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();

        // Đăng ký Repositories & Application Services
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ICustomerRepository, CustomerRepository>();
        services.AddScoped<ICustomerService, CustomerService>();
        services.AddScoped<ICustomerNotificationService, CustomerNotificationService>();
        services.AddScoped<IShipperRepository, ShipperRepository>();
        services.AddScoped<IShipperService, ShipperService>();
        services.AddScoped<IShipperFeatureService, ShipperFeatureService>();
        services.AddScoped<IShipperFriendshipRepository, ShipperFriendshipRepository>();
        services.AddScoped<IShipperFriendService, ShipperFriendService>();
        services.AddScoped<IShipperRealtimeNotifier, SignalRShipperRealtimeNotifier>();
        services.AddScoped<IFallbackShipperSelector, RandomFallbackShipperSelector>();
        services.AddScoped<IOrderShareService, OrderShareService>();
        services.AddHostedService<OrderShareExpirationWorker>();
        services.AddScoped<IOrderRepository, OrderRepository>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IOrderInteractionRepository, OrderInteractionRepository>();
        services.AddScoped<IOrderNotificationService, SignalROrderNotificationService>();
        services.AddScoped<IOrderInteractionService, OrderInteractionService>();
        services.AddScoped<IDeliveryPricingRepository, DeliveryPricingRepository>();
        services.AddScoped<IShipperEarningRepository, ShipperEarningRepository>();
        services.AddHttpClient<IDistanceCalculationService, OsrmDistanceCalculationService>();
        services.AddScoped<IDeliveryPricingService, DeliveryPricingService>();
        services.AddScoped<IShipperEarningService, ShipperEarningService>();

        // Đăng ký các dịch vụ Thuật toán (Weighted Scoring & Greedy Routing)
        services.AddScoped<IWeightedScoringService, WeightedScoringService>();
        services.AddHttpClient<IGreedyRoutingService, GreedyRoutingService>();

        services.AddSignalR();

        return services;
    }
}
