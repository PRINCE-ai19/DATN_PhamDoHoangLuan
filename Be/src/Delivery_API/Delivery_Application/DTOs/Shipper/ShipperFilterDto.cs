namespace Delivery_Application.DTOs.Shipper
{
    public class ShipperFilterDto
    {
        public bool? IsOnline { get; set; }
        public bool? IsAvailable { get; set; }
        public bool? IsActive { get; set; }
        public string? VehicleType { get; set; }
        public string? SearchTerm { get; set; }
        public int PageIndex { get; set; } = 1;
        public int PageSize { get; set; } = 10;
    }
}
