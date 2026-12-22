using System;
using System.Collections.Generic;
using Delivery_Application.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Infrastructure.Services;

public class RandomFallbackShipperSelector : IFallbackShipperSelector
{
    public ShipperProfile? SelectCandidate(IReadOnlyList<ShipperProfile> eligibleShippers, Order order)
    {
        if (eligibleShippers == null || eligibleShippers.Count == 0)
            return null;

        int index = Random.Shared.Next(eligibleShippers.Count);
        return eligibleShippers[index];
    }
}
