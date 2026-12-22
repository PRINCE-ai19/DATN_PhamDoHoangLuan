using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Shipper
{
    public class UpdateShipperStatusDto
    {
        public bool IsOnline { get; set; }
        public bool IsAvailable { get; set; }
    }
}
