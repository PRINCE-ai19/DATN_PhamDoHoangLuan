using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;

public partial class ApplicationDbContext
{
    public virtual DbSet<OrderMessage> OrderMessages { get; set; }
    public virtual DbSet<OrderReview> OrderReviews { get; set; }
    public virtual DbSet<ShipperFriendship> ShipperFriendships { get; set; }
    public virtual DbSet<OrderShare> OrderShares { get; set; }
    public virtual DbSet<OrderAssignmentLog> OrderAssignmentLogs { get; set; }
    public virtual DbSet<DeliveryPricingConfig> DeliveryPricingConfigs { get; set; }
    public virtual DbSet<ShipperEarning> ShipperEarnings { get; set; }
    public virtual DbSet<ShipperNotification> ShipperNotifications { get; set; }
    public virtual DbSet<CustomerNotification> CustomerNotifications { get; set; }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<OrderMessage>(entity =>
        {
            entity.ToTable("OrderMessages");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Content).HasMaxLength(1000).IsRequired();
            entity.Property(e => e.SentAt).HasDefaultValueSql("(getutcdate())");

            entity.HasOne(d => d.Order)
                .WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_OrderMessages_Orders");

            entity.HasOne(d => d.SenderUser)
                .WithMany()
                .HasForeignKey(d => d.SenderUserId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderMessages_Sender");

            entity.HasOne(d => d.ReceiverUser)
                .WithMany()
                .HasForeignKey(d => d.ReceiverUserId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderMessages_Receiver");
        });

        modelBuilder.Entity<OrderReview>(entity =>
        {
            entity.ToTable("OrderReviews");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.OrderId).IsUnique();
            entity.Property(e => e.Comment).HasMaxLength(500);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getutcdate())");

            entity.HasOne(d => d.Order)
                .WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_OrderReviews_Orders");

            entity.HasOne(d => d.Customer)
                .WithMany()
                .HasForeignKey(d => d.CustomerId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderReviews_Customers");

            entity.HasOne(d => d.Shipper)
                .WithMany()
                .HasForeignKey(d => d.ShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderReviews_ShipperProfiles");
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.Property(e => e.NeedsReassignment).HasDefaultValue(false);
        });

        modelBuilder.Entity<ShipperFriendship>(entity =>
        {
            entity.ToTable("ShipperFriendships");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Status).HasMaxLength(20).HasDefaultValue("Pending").IsRequired();
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getutcdate())");
            entity.HasIndex(e => new { e.ShipperId, e.FriendShipperId }).IsUnique().HasDatabaseName("UQ_ShipperFriendships_Pair");
            entity.HasIndex(e => new { e.ShipperId, e.Status }).HasDatabaseName("IX_ShipperFriendships_Shipper_Status");
            entity.HasIndex(e => new { e.FriendShipperId, e.Status }).HasDatabaseName("IX_ShipperFriendships_Friend_Status");

            entity.HasOne(d => d.Shipper)
                .WithMany()
                .HasForeignKey(d => d.ShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_ShipperFriendships_Shipper");

            entity.HasOne(d => d.FriendShipper)
                .WithMany()
                .HasForeignKey(d => d.FriendShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_ShipperFriendships_FriendShipper");
        });

        modelBuilder.Entity<OrderShare>(entity =>
        {
            entity.ToTable("OrderShares");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.ShareType).HasMaxLength(30).HasDefaultValue("FriendSharing").IsRequired();
            entity.Property(e => e.Status).HasMaxLength(20).HasDefaultValue("Pending").IsRequired();
            entity.Property(e => e.Reason).HasMaxLength(255);
            entity.Property(e => e.SharedAt).HasDefaultValueSql("(getutcdate())");
            entity.HasIndex(e => e.OrderId).IsUnique().HasFilter("[Status] = 'Pending'").HasDatabaseName("UX_OrderShares_OnePendingPerOrder");
            entity.HasIndex(e => new { e.ToShipperId, e.Status, e.ExpiredAt }).HasDatabaseName("IX_OrderShares_ToShipper_Status");
            entity.HasIndex(e => new { e.Status, e.ExpiredAt }).HasDatabaseName("IX_OrderShares_Status_ExpiredAt");

            entity.HasOne(d => d.Order)
                .WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderShares_Order");

            entity.HasOne(d => d.FromShipper)
                .WithMany()
                .HasForeignKey(d => d.FromShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderShares_FromShipper");

            entity.HasOne(d => d.ToShipper)
                .WithMany()
                .HasForeignKey(d => d.ToShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderShares_ToShipper");
        });

        modelBuilder.Entity<OrderAssignmentLog>(entity =>
        {
            entity.ToTable("OrderAssignmentLogs");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.AssignmentType).HasMaxLength(30).IsRequired();
            entity.Property(e => e.Reason).HasMaxLength(500);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getutcdate())");
            entity.HasIndex(e => new { e.OrderId, e.CreatedAt }).HasDatabaseName("IX_OrderAssignmentLogs_OrderId");

            entity.HasOne(d => d.Order)
                .WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderAssignmentLogs_Order");

            entity.HasOne(d => d.PreviousShipper)
                .WithMany()
                .HasForeignKey(d => d.PreviousShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderAssignmentLogs_PrevShipper");

            entity.HasOne(d => d.NewShipper)
                .WithMany()
                .HasForeignKey(d => d.NewShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_OrderAssignmentLogs_NewShipper");
        });

        modelBuilder.Entity<DeliveryPricingConfig>(entity =>
        {
            entity.ToTable("DeliveryPricingConfigs");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.BaseFee).HasColumnType("decimal(18,2)");
            entity.Property(e => e.PricePerKm).HasColumnType("decimal(18,2)");
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getutcdate())");
        });

        modelBuilder.Entity<ShipperEarning>(entity =>
        {
            entity.ToTable("ShipperEarnings");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.OrderId).IsUnique().HasDatabaseName("UQ_ShipperEarnings_OrderId");
            entity.Property(e => e.DeliveryFee).HasColumnType("decimal(18,2)");
            entity.Property(e => e.ShipperEarningAmount).HasColumnName("ShipperEarning").HasColumnType("decimal(18,2)");
            entity.Property(e => e.PlatformFee).HasColumnType("decimal(18,2)").HasDefaultValue(0m);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getutcdate())");

            entity.HasOne(d => d.Shipper)
                .WithMany()
                .HasForeignKey(d => d.ShipperId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_ShipperEarnings_ShipperProfiles");

            entity.HasOne(d => d.Order)
                .WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_ShipperEarnings_Orders");
        });

        modelBuilder.Entity<ShipperNotification>(entity =>
        {
            entity.ToTable("ShipperNotifications");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Title).HasMaxLength(200).IsRequired();
            entity.Property(e => e.Content).HasMaxLength(1000).IsRequired();
            entity.Property(e => e.Type).HasMaxLength(50).HasDefaultValue("System");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getdate())");

            entity.HasOne(d => d.Shipper)
                .WithMany()
                .HasForeignKey(d => d.ShipperId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Notifications_Shipper");
        });

        modelBuilder.Entity<CustomerNotification>(entity =>
        {
            entity.ToTable("CustomerNotifications");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Title).HasMaxLength(200).IsRequired();
            entity.Property(e => e.Content).HasMaxLength(1000).IsRequired();
            entity.Property(e => e.Type).HasMaxLength(50).HasDefaultValue("OrderStatus");
            entity.Property(e => e.OrderStatus).HasMaxLength(50);
            entity.Property(e => e.IsRead).HasDefaultValue(false);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getutcdate())");
            entity.HasIndex(e => new { e.CustomerId, e.CreatedAt }).HasDatabaseName("IX_CustomerNotifications_Customer_CreatedAt");
            entity.HasIndex(e => new { e.CustomerId, e.IsRead }).HasDatabaseName("IX_CustomerNotifications_Customer_IsRead");

            entity.HasOne(d => d.Customer)
                .WithMany()
                .HasForeignKey(d => d.CustomerId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_CustomerNotifications_Customers");

            entity.HasOne(d => d.Order)
                .WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK_CustomerNotifications_Orders");
        });
    }
}
