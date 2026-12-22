using System;
using System.Threading;
using System.Threading.Tasks;
using Delivery_Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Delivery_Infrastructure.Services;

/// <summary>
/// BackgroundService chạy độc lập ở Backend để xử lý hết hạn lời mời chia sẻ đơn hàng (mặc định 30s)
/// và tự động kích hoạt cơ chế tìm Shipper Online khác mà không phụ thuộc vào ứng dụng Mobile.
/// </summary>
public class OrderShareExpirationWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<OrderShareExpirationWorker> _logger;

    public OrderShareExpirationWorker(
        IServiceScopeFactory scopeFactory,
        ILogger<OrderShareExpirationWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("OrderShareExpirationWorker đã khởi động.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var orderShareService = scope.ServiceProvider.GetRequiredService<IOrderShareService>();
                int processed = await orderShareService.ProcessExpiredSharesAsync();

                if (processed > 0)
                {
                    _logger.LogInformation("OrderShareExpirationWorker đã xử lý {Count} lời mời chia sẻ hết hạn.", processed);
                }
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "Lỗi trong vòng lặp kiểm tra hết hạn chia sẻ đơn hàng.");
            }

            try
            {
                await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
