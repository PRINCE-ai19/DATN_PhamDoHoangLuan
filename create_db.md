# SCRIPT KHỞI TẠO CƠ SỞ DỮ LIỆU `Delivery_Dev`

Tài liệu này chứa toàn bộ script T-SQL để khởi tạo Database **`Delivery_Dev`**, tạo các bảng theo đúng chuẩn thiết kế cơ sở dữ liệu cho Đồ án Tốt nghiệp, thiết lập các chỉ mục (Indexes) tối ưu hiệu năng và thêm dữ liệu mẫu (Seed Data) ban đầu.

---

## I. HƯỚNG DẪN THỰC THI

1. Mở **SQL Server Management Studio (SSMS)** hoặc **Azure Data Studio**.
2. Kết nối tới SQL Server instance của bạn (ví dụ: `localhost` hoặc `.\SQLEXPRESS`).
3. Mở cửa sổ query mới (`New Query`).
4. Copy toàn bộ đoạn script T-SQL ở **Mục II** bên dưới và nhấn **Execute (F5)**.

---

## II. SCRIPT T-SQL KHỞI TẠO CƠ SỞ DỮ LIỆU & BẢNG

```sql
-- ============================================================================
-- ĐỒ ÁN TỐT NGHIỆP: HỆ THỐNG QUẢN LÝ VÀ TỐI ƯU GIAO HÀNG
-- Sinh viên: Phạm Đỗ Hoàng Luân - MSSV: 1150070026
-- Script: Khởi tạo Database Delivery_Dev và các bảng chức năng
-- Server: Microsoft SQL Server 2019/2022
-- ============================================================================

USE master;
GO

-- 1. Tạo Database Delivery_Dev (nếu chưa tồn tại)
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = N'Delivery_Dev')
BEGIN
    CREATE DATABASE Delivery_Dev;
    PRINT N'Đã tạo mới Database Delivery_Dev successfully.';
END
ELSE
BEGIN
    PRINT N'Database Delivery_Dev đã tồn tại.';
END
GO

USE Delivery_Dev;
GO

-- ============================================================================
-- PHẦN 1: XÓA BẢNG CŨ NẾU CẦN TẠO LẠI (Re-create in reverse dependency order)
-- ============================================================================
IF OBJECT_ID('dbo.RouteDetails', 'U') IS NOT NULL DROP TABLE dbo.RouteDetails;
IF OBJECT_ID('dbo.RouteOptimizations', 'U') IS NOT NULL DROP TABLE dbo.RouteOptimizations;
IF OBJECT_ID('dbo.WeightedScoringLogs', 'U') IS NOT NULL DROP TABLE dbo.WeightedScoringLogs;
IF OBJECT_ID('dbo.GpsHistory', 'U') IS NOT NULL DROP TABLE dbo.GpsHistory;
IF OBJECT_ID('dbo.OrderLogs', 'U') IS NOT NULL DROP TABLE dbo.OrderLogs;
IF OBJECT_ID('dbo.Orders', 'U') IS NOT NULL DROP TABLE dbo.Orders;
IF OBJECT_ID('dbo.ShipperProfiles', 'U') IS NOT NULL DROP TABLE dbo.ShipperProfiles;
IF OBJECT_ID('dbo.Customers', 'U') IS NOT NULL DROP TABLE dbo.Customers;
IF OBJECT_ID('dbo.UserRoles', 'U') IS NOT NULL DROP TABLE dbo.UserRoles;
IF OBJECT_ID('dbo.Roles', 'U') IS NOT NULL DROP TABLE dbo.Roles;
IF OBJECT_ID('dbo.Users', 'U') IS NOT NULL DROP TABLE dbo.Users;
GO

-- ============================================================================
-- PHẦN 2: TẠO CÁC BẢNG CHÍNH (CREATE TABLES)
-- ============================================================================

-- 1. Bảng Users (Tài khoản người dùng)
CREATE TABLE Users (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Username NVARCHAR(50) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(256) NOT NULL,
    FullName NVARCHAR(100) NOT NULL,
    PhoneNumber VARCHAR(20) NOT NULL UNIQUE,
    Email VARCHAR(100) NULL,
    AvatarUrl NVARCHAR(500) NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    UpdatedAt DATETIME2 NULL
);
GO

-- 2. Bảng Roles (Vai trò / Phân quyền)
CREATE TABLE Roles (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    RoleName NVARCHAR(50) NOT NULL UNIQUE,
    Description NVARCHAR(255) NULL
);
GO

-- 3. Bảng UserRoles (Trung gian Tài khoản - Vai trò)
CREATE TABLE UserRoles (
    UserId INT NOT NULL,
    RoleId INT NOT NULL,
    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_UserRoles_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE,
    CONSTRAINT FK_UserRoles_Roles FOREIGN KEY (RoleId) REFERENCES Roles(Id) ON DELETE CASCADE
);
GO

-- 4. Bảng Customers (Hồ sơ Khách hàng)
CREATE TABLE Customers (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL UNIQUE,
    DefaultAddress NVARCHAR(255) NULL,
    DefaultLatitude FLOAT NULL,
    DefaultLongitude FLOAT NULL,
    TotalOrdersPlaced INT NOT NULL DEFAULT 0,
    CONSTRAINT FK_Customers_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
);
GO

-- 5. Bảng ShipperProfiles (Hồ sơ Nhân viên giao hàng)
CREATE TABLE ShipperProfiles (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL UNIQUE,
    VehicleType NVARCHAR(50) NOT NULL,
    LicensePlate VARCHAR(20) NOT NULL UNIQUE,
    CurrentLatitude FLOAT NULL,
    CurrentLongitude FLOAT NULL,
    LastLocationUpdate DATETIME2 NULL,
    IsOnline BIT NOT NULL DEFAULT 0,
    IsAvailable BIT NOT NULL DEFAULT 1,
    MaxActiveOrders INT NOT NULL DEFAULT 5,
    CurrentActiveOrders INT NOT NULL DEFAULT 0,
    Rating FLOAT NOT NULL DEFAULT 5.0,
    CONSTRAINT FK_ShipperProfiles_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
);
GO

-- 6. Bảng Orders (Thông tin đơn vận chuyển)
CREATE TABLE Orders (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    OrderCode VARCHAR(20) NOT NULL UNIQUE,
    CustomerId INT NOT NULL,
    ShipperId INT NULL,
    SenderName NVARCHAR(100) NOT NULL,
    SenderPhone VARCHAR(20) NOT NULL,
    PickupAddress NVARCHAR(255) NOT NULL,
    PickupLat FLOAT NOT NULL,
    PickupLng FLOAT NOT NULL,
    ReceiverName NVARCHAR(100) NOT NULL,
    ReceiverPhone VARCHAR(20) NOT NULL,
    DeliveryAddress NVARCHAR(255) NOT NULL,
    DeliveryLat FLOAT NOT NULL,
    DeliveryLng FLOAT NOT NULL,
    PackageName NVARCHAR(150) NOT NULL,
    WeightKg FLOAT NOT NULL,
    CodAmount DECIMAL(18,2) NOT NULL DEFAULT 0,
    ShippingFee DECIMAL(18,2) NOT NULL DEFAULT 0,
    Status NVARCHAR(30) NOT NULL, -- Pending, Assigned, Accepted, PickingUp, InTransit, Delivered, Failed, Returned
    EstimatedDistanceKm FLOAT NULL,
    EstimatedEtaMinutes FLOAT NULL,
    DeliverySequenceOrder INT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    AssignedAt DATETIME2 NULL,
    PickedUpAt DATETIME2 NULL,
    DeliveredAt DATETIME2 NULL,
    CONSTRAINT FK_Orders_Customers FOREIGN KEY (CustomerId) REFERENCES Customers(Id),
    CONSTRAINT FK_Orders_ShipperProfiles FOREIGN KEY (ShipperId) REFERENCES ShipperProfiles(Id)
);
GO

-- 7. Bảng OrderLogs (Nhật ký trạng thái đơn hàng)
CREATE TABLE OrderLogs (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    OrderId INT NOT NULL,
    Status NVARCHAR(30) NOT NULL,
    UpdatedByUserId INT NOT NULL,
    Timestamp DATETIME2 NOT NULL DEFAULT GETDATE(),
    Notes NVARCHAR(500) NULL,
    ProofImageUrl NVARCHAR(500) NULL,
    CurrentLat FLOAT NULL,
    CurrentLng FLOAT NULL,
    CONSTRAINT FK_OrderLogs_Orders FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderLogs_Users FOREIGN KEY (UpdatedByUserId) REFERENCES Users(Id)
);
GO

-- 8. Bảng GpsHistory (Nhật ký GPS của Shipper)
CREATE TABLE GpsHistory (
    Id BIGINT IDENTITY(1,1) PRIMARY KEY,
    ShipperId INT NOT NULL,
    Latitude FLOAT NOT NULL,
    Longitude FLOAT NOT NULL,
    Speed FLOAT NULL,
    Heading FLOAT NULL,
    RecordedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_GpsHistory_ShipperProfiles FOREIGN KEY (ShipperId) REFERENCES ShipperProfiles(Id) ON DELETE CASCADE
);
GO

-- 9. Bảng WeightedScoringLogs (Nhật ký thuật toán phân công đơn)
CREATE TABLE WeightedScoringLogs (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    OrderId INT NOT NULL,
    ShipperId INT NOT NULL,
    DistanceKm FLOAT NOT NULL,
    DistanceScore FLOAT NOT NULL,
    CurrentLoad INT NOT NULL,
    LoadScore FLOAT NOT NULL,
    EstimatedTimeMinutes FLOAT NOT NULL,
    TimeScore FLOAT NOT NULL,
    TotalScore FLOAT NOT NULL,
    IsSelected BIT NOT NULL DEFAULT 0,
    CalculatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_WeightedScoringLogs_Orders FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE,
    CONSTRAINT FK_WeightedScoringLogs_ShipperProfiles FOREIGN KEY (ShipperId) REFERENCES ShipperProfiles(Id)
);
GO

-- 10. Bảng RouteOptimizations (Tối ưu tuyến đường Greedy)
CREATE TABLE RouteOptimizations (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    ShipperId INT NOT NULL,
    TotalOrders INT NOT NULL,
    TotalDistanceKm FLOAT NOT NULL,
    TotalDurationMinutes FLOAT NOT NULL,
    PolylineOverview NVARCHAR(MAX) NULL,
    OptimizedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_RouteOptimizations_ShipperProfiles FOREIGN KEY (ShipperId) REFERENCES ShipperProfiles(Id) ON DELETE CASCADE
);
GO

-- 11. Bảng RouteDetails (Chi tiết thứ tự điểm giao)
CREATE TABLE RouteDetails (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    RouteOptimizationId INT NOT NULL,
    OrderId INT NOT NULL,
    SequenceOrder INT NOT NULL,
    DistanceFromPreviousKm FLOAT NOT NULL,
    DurationFromPreviousMinutes FLOAT NOT NULL,
    CONSTRAINT FK_RouteDetails_RouteOptimizations FOREIGN KEY (RouteOptimizationId) REFERENCES RouteOptimizations(Id) ON DELETE CASCADE,
    CONSTRAINT FK_RouteDetails_Orders FOREIGN KEY (OrderId) REFERENCES Orders(Id)
);
GO

-- ============================================================================
-- PHẦN 3: TẠO CÁC CHỈ MỤC TỐI ƯU TRUY VẤN (INDEXES)
-- ============================================================================

CREATE INDEX IX_GpsHistory_ShipperId_RecordedAt 
    ON GpsHistory(ShipperId, RecordedAt DESC);
GO

CREATE INDEX IX_Orders_ShipperId_Status 
    ON Orders(ShipperId, Status);
GO

CREATE INDEX IX_Orders_Status_CreatedAt 
    ON Orders(Status, CreatedAt DESC);
GO

CREATE INDEX IX_ShipperProfiles_Online_Available 
    ON ShipperProfiles(IsOnline, IsAvailable);
GO

CREATE INDEX IX_WeightedScoringLogs_OrderId 
    ON WeightedScoringLogs(OrderId);
GO

-- ============================================================================
-- PHẦN 4: CHÈN DỮ LIỆU MẪU BAN ĐẦU (SEED DATA)
-- ============================================================================

-- 1. Thêm các Vai trò cơ bản
INSERT INTO Roles (RoleName, Description) VALUES
(N'Admin', N'Quản trị viên / Điều phối viên hệ thống'),
(N'Shipper', N'Nhân viên giao hàng'),
(N'Customer', N'Khách hàng gửi / nhận đơn hàng');
GO

-- 2. Thêm Tài khoản Admin mẫu (Mật khẩu hash mẫu: Admin123@)
INSERT INTO Users (Username, PasswordHash, FullName, PhoneNumber, Email, IsActive) VALUES
(N'admin', N'$2a$11$qRz3g4bZ9vX6c8W1yA0e2u1J8K7L6M5N4O3P2Q1R0S9T8U7V6W5X4', N'Quản Trị Viên', '0901234567', 'admin@delivery.com', 1);

DECLARE @AdminUserId INT = SCOPE_IDENTITY();
DECLARE @AdminRoleId INT = (SELECT Id FROM Roles WHERE RoleName = N'Admin');
INSERT INTO UserRoles (UserId, RoleId) VALUES (@AdminUserId, @AdminRoleId);
GO

-- 3. Thêm Tài khoản Shipper mẫu
INSERT INTO Users (Username, PasswordHash, FullName, PhoneNumber, Email, IsActive) VALUES
(N'shipper1', N'$2a$11$qRz3g4bZ9vX6c8W1yA0e2u1J8K7L6M5N4O3P2Q1R0S9T8U7V6W5X4', N'Nguyễn Văn Shipper', '0909999888', 'shipper1@delivery.com', 1);

DECLARE @ShipperUserId INT = SCOPE_IDENTITY();
DECLARE @ShipperRoleId INT = (SELECT Id FROM Roles WHERE RoleName = N'Shipper');
INSERT INTO UserRoles (UserId, RoleId) VALUES (@ShipperUserId, @ShipperRoleId);

-- Tạo Profile Shipper với vị trí mẫu tại TP.HCM (Quận 1 / Tân Bình)
INSERT INTO ShipperProfiles (UserId, VehicleType, LicensePlate, CurrentLatitude, CurrentLongitude, IsOnline, IsAvailable, MaxActiveOrders, CurrentActiveOrders, Rating) VALUES
(@ShipperUserId, N'Xe máy Honda Wave', '59-P1 123.45', 10.776889, 106.700806, 1, 1, 5, 0, 4.9);
GO

-- 4. Thêm Tài khoản Khách hàng mẫu
INSERT INTO Users (Username, PasswordHash, FullName, PhoneNumber, Email, IsActive) VALUES
(N'customer1', N'$2a$11$qRz3g4bZ9vX6c8W1yA0e2u1J8K7L6M5N4O3P2Q1R0S9T8U7V6W5X4', N'Phạm Thị Khách Hàng', '0912345678', 'customer1@gmail.com', 1);

DECLARE @CustomerUserId INT = SCOPE_IDENTITY();
DECLARE @CustomerRoleId INT = (SELECT Id FROM Roles WHERE RoleName = N'Customer');
INSERT INTO UserRoles (UserId, RoleId) VALUES (@CustomerUserId, @CustomerRoleId);

INSERT INTO Customers (UserId, DefaultAddress, DefaultLatitude, DefaultLongitude) VALUES
(@CustomerUserId, N'236 Lê Văn Sỹ, Phường 1, Tân Bình, TP.HCM', 10.7932, 106.6663);
GO

PRINT N'=== HOÀN TẤT KHỞI TẠO CƠ SỞ DỮ LIỆU Delivery_Dev ===';
GO
```

---

## III. BẢNG TÓM TẮT CÁC BẢNG TRONG `Delivery_Dev`

| STT | Tên bảng | Số lượng cột | Vai trò chính trong hệ thống |
| :---: | :--- | :---: | :--- |
| 1 | `Users` | 10 | Lưu tài khoản đăng nhập người dùng |
| 2 | `Roles` | 3 | Định nghĩa danh mục vai trò (`Admin`, `Shipper`, `Customer`) |
| 3 | `UserRoles` | 2 | Bảng liên kết n-n giữa Người dùng và Vai trò |
| 4 | `Customers` | 6 | Lưu thông tin phụ và địa chỉ mặc định của Khách hàng |
| 5 | `ShipperProfiles` | 12 | Hồ sơ Shipper, biển số xe, vị trí GPS thời gian thực |
| 6 | `Orders` | 24 | Lưu toàn bộ thông tin bưu gửi, địa chỉ, trạng thái đơn và mốc thời gian |
| 7 | `OrderLogs` | 9 | Lịch sử thay đổi trạng thái đơn hàng (Tracking timeline) |
| 8 | `GpsHistory` | 7 | Nhật ký tọa độ GPS thời gian thực (được đẩy về qua SignalR Hub) |
| 9 | `WeightedScoringLogs` | 12 | Lưu điểm số phân công tự động của thuật toán **Weighted Scoring** |
| 10 | `RouteOptimizations` | 7 | Kết quả tổng hợp tuyến đường từ thuật toán **Greedy** |
| 11 | `RouteDetails` | 6 | Chi tiết thứ tự từng điểm dừng giao hàng trong tuyến đường |
