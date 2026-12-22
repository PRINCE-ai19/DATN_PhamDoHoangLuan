using System.Collections.Generic;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Application.Interfaces;

/// <summary>
/// Strategy interface cho cơ chế chọn Shipper dự phòng khi bạn bè từ chối hoặc hết hạn.
/// Phiên bản 1 dùng RandomSelection; có thể dễ dàng thay bằng WeightedScoring mà không sửa luồng chia sẻ.
/// </summary>
public interface IFallbackShipperSelector
{
    ShipperProfile? SelectCandidate(IReadOnlyList<ShipperProfile> eligibleShippers, Order order);
}
