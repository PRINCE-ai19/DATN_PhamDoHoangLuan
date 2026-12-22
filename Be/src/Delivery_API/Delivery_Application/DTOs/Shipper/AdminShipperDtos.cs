namespace Delivery_Application.DTOs.Shipper
{
    public class CreateShipperAdminRequestDto
    {
        public string Username { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string PhoneNumber { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string VehicleType { get; set; } = "Xe máy";
        public string LicensePlate { get; set; } = string.Empty;
        public int MaxActiveOrders { get; set; } = 5;
    }

    public class UpdateShipperAdminRequestDto
    {
        public string FullName { get; set; } = string.Empty;
        public string PhoneNumber { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string VehicleType { get; set; } = "Xe máy";
        public string LicensePlate { get; set; } = string.Empty;
        public int MaxActiveOrders { get; set; } = 5;
    }

    public class ToggleShipperActiveRequestDto
    {
        public bool IsActive { get; set; }
    }
}
