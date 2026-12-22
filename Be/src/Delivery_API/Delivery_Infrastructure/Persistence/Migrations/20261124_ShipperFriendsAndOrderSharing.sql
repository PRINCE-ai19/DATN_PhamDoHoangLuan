-- Migration: Replace Shipper Groups & Legacy OrderShareRequests with ShipperFriendships, OrderShares, OrderAssignmentLogs
-- Database: Delivery_Dev (SQL Server)

-- 1. Drop legacy group & share tables
IF OBJECT_ID('dbo.OrderShareRequests', 'U') IS NOT NULL DROP TABLE dbo.OrderShareRequests;
IF OBJECT_ID('dbo.ShipperGroupMembers', 'U') IS NOT NULL DROP TABLE dbo.ShipperGroupMembers;
IF OBJECT_ID('dbo.ShipperGroups', 'U') IS NOT NULL DROP TABLE dbo.ShipperGroups;
GO

-- 2. Add NeedsReassignment flag to Orders (marks orders that ran out of fallback shippers without cancelling)
IF COL_LENGTH('dbo.Orders', 'NeedsReassignment') IS NULL
BEGIN
    ALTER TABLE dbo.Orders
    ADD NeedsReassignment BIT NOT NULL CONSTRAINT DF_Orders_NeedsReassignment DEFAULT (0);
END
GO

-- 3. ShipperFriendships
IF OBJECT_ID('dbo.ShipperFriendships', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ShipperFriendships (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_ShipperFriendships PRIMARY KEY,
        ShipperId INT NOT NULL,
        FriendShipperId INT NOT NULL,
        Status NVARCHAR(20) NOT NULL CONSTRAINT DF_ShipperFriendships_Status DEFAULT ('Pending'),
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_ShipperFriendships_CreatedAt DEFAULT (GETUTCDATE()),
        AcceptedAt DATETIME2 NULL,
        UpdatedAt DATETIME2 NULL,
        CONSTRAINT CK_ShipperFriendships_NotSelf CHECK (ShipperId <> FriendShipperId),
        CONSTRAINT CK_ShipperFriendships_Status CHECK (Status IN ('Pending', 'Accepted', 'Rejected', 'Blocked')),
        CONSTRAINT UQ_ShipperFriendships_Pair UNIQUE (ShipperId, FriendShipperId),
        CONSTRAINT FK_ShipperFriendships_Shipper FOREIGN KEY (ShipperId) REFERENCES dbo.ShipperProfiles(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_ShipperFriendships_FriendShipper FOREIGN KEY (FriendShipperId) REFERENCES dbo.ShipperProfiles(Id) ON DELETE NO ACTION
    );
    CREATE INDEX IX_ShipperFriendships_Shipper_Status ON dbo.ShipperFriendships (ShipperId, Status);
    CREATE INDEX IX_ShipperFriendships_Friend_Status ON dbo.ShipperFriendships (FriendShipperId, Status);
END
GO

-- 4. OrderShares
IF OBJECT_ID('dbo.OrderShares', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderShares (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_OrderShares PRIMARY KEY,
        OrderId INT NOT NULL,
        FromShipperId INT NOT NULL,
        ToShipperId INT NOT NULL,
        ShareType NVARCHAR(30) NOT NULL CONSTRAINT DF_OrderShares_ShareType DEFAULT ('FriendSharing'),
        Status NVARCHAR(20) NOT NULL CONSTRAINT DF_OrderShares_Status DEFAULT ('Pending'),
        Reason NVARCHAR(255) NULL,
        SharedAt DATETIME2 NOT NULL CONSTRAINT DF_OrderShares_SharedAt DEFAULT (GETUTCDATE()),
        RespondedAt DATETIME2 NULL,
        ExpiredAt DATETIME2 NOT NULL,
        CONSTRAINT CK_OrderShares_NotSelf CHECK (FromShipperId <> ToShipperId),
        CONSTRAINT CK_OrderShares_ShareType CHECK (ShareType IN ('FriendSharing', 'AutomaticFallback')),
        CONSTRAINT CK_OrderShares_Status CHECK (Status IN ('Pending', 'Accepted', 'Rejected', 'Expired', 'Cancelled')),
        CONSTRAINT FK_OrderShares_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_OrderShares_FromShipper FOREIGN KEY (FromShipperId) REFERENCES dbo.ShipperProfiles(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_OrderShares_ToShipper FOREIGN KEY (ToShipperId) REFERENCES dbo.ShipperProfiles(Id) ON DELETE NO ACTION
    );
    CREATE UNIQUE INDEX UX_OrderShares_OnePendingPerOrder ON dbo.OrderShares (OrderId) WHERE Status = 'Pending';
    CREATE INDEX IX_OrderShares_ToShipper_Status ON dbo.OrderShares (ToShipperId, Status, ExpiredAt);
    CREATE INDEX IX_OrderShares_FromShipper_SharedAt ON dbo.OrderShares (FromShipperId, SharedAt DESC);
    CREATE INDEX IX_OrderShares_Status_ExpiredAt ON dbo.OrderShares (Status, ExpiredAt);
    CREATE INDEX IX_OrderShares_OrderId_ToShipper ON dbo.OrderShares (OrderId, ToShipperId, Status);
END
GO

-- 5. OrderAssignmentLogs
IF OBJECT_ID('dbo.OrderAssignmentLogs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderAssignmentLogs (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_OrderAssignmentLogs PRIMARY KEY,
        OrderId INT NOT NULL,
        PreviousShipperId INT NULL,
        NewShipperId INT NULL,
        AssignmentType NVARCHAR(30) NOT NULL,
        Reason NVARCHAR(500) NULL,
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_OrderAssignmentLogs_CreatedAt DEFAULT (GETUTCDATE()),
        CONSTRAINT CK_OrderAssignmentLogs_Type CHECK (AssignmentType IN ('InitialAssignment', 'FriendSharing', 'AutomaticFallback')),
        CONSTRAINT FK_OrderAssignmentLogs_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_OrderAssignmentLogs_PrevShipper FOREIGN KEY (PreviousShipperId) REFERENCES dbo.ShipperProfiles(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_OrderAssignmentLogs_NewShipper FOREIGN KEY (NewShipperId) REFERENCES dbo.ShipperProfiles(Id) ON DELETE NO ACTION
    );
    CREATE INDEX IX_OrderAssignmentLogs_OrderId ON dbo.OrderAssignmentLogs (OrderId, CreatedAt DESC);
END
GO
