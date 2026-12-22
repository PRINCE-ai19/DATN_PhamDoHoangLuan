IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'CustomerNotifications')
BEGIN
    CREATE TABLE dbo.CustomerNotifications (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        CustomerId INT NOT NULL,
        OrderId INT NULL,
        Title NVARCHAR(200) NOT NULL,
        Content NVARCHAR(1000) NOT NULL,
        Type VARCHAR(50) NOT NULL CONSTRAINT DF_CustomerNotifications_Type DEFAULT ('OrderStatus'),
        OrderStatus VARCHAR(50) NULL,
        IsRead BIT NOT NULL CONSTRAINT DF_CustomerNotifications_IsRead DEFAULT (0),
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_CustomerNotifications_CreatedAt DEFAULT (GETUTCDATE()),
        CONSTRAINT FK_CustomerNotifications_Customers FOREIGN KEY (CustomerId) REFERENCES dbo.Customers(Id) ON DELETE CASCADE,
        CONSTRAINT FK_CustomerNotifications_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE SET NULL
    );

    CREATE INDEX IX_CustomerNotifications_Customer_CreatedAt
        ON dbo.CustomerNotifications (CustomerId, CreatedAt DESC);

    CREATE INDEX IX_CustomerNotifications_Customer_IsRead
        ON dbo.CustomerNotifications (CustomerId, IsRead);
END
GO
