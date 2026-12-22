using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using Delivery_Infrastructure.Persistence.Scaffolding;

public partial class ApplicationDbContext : DbContext
{
    public ApplicationDbContext()
    {
    }

    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Customer> Customers { get; set; }

    public virtual DbSet<GpsHistory> GpsHistories { get; set; }

    public virtual DbSet<Order> Orders { get; set; }

    public virtual DbSet<OrderLog> OrderLogs { get; set; }

    public virtual DbSet<Role> Roles { get; set; }

    public virtual DbSet<RouteDetail> RouteDetails { get; set; }

    public virtual DbSet<RouteOptimization> RouteOptimizations { get; set; }

    public virtual DbSet<ShipperProfile> ShipperProfiles { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<WeightedScoringLog> WeightedScoringLogs { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Customer>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Customer__3214EC0729531242");

            entity.HasIndex(e => e.UserId, "UQ__Customer__1788CC4DD22F11AE").IsUnique();

            entity.Property(e => e.DefaultAddress).HasMaxLength(255);

            entity.HasOne(d => d.User).WithOne(p => p.Customer)
                .HasForeignKey<Customer>(d => d.UserId)
                .HasConstraintName("FK_Customers_Users");
        });

        modelBuilder.Entity<GpsHistory>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__GpsHisto__3214EC0733A7C37B");

            entity.ToTable("GpsHistory");

            entity.Property(e => e.RecordedAt).HasDefaultValueSql("(getdate())");

            entity.HasOne(d => d.Shipper).WithMany(p => p.GpsHistories)
                .HasForeignKey(d => d.ShipperId)
                .HasConstraintName("FK_GpsHistory_ShipperProfiles");
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Orders__3214EC0791EFEE63");

            entity.HasIndex(e => e.OrderCode, "UQ__Orders__999B522968B7EB35").IsUnique();

            entity.Property(e => e.CodAmount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.DeliveryAddress).HasMaxLength(255);
            entity.Property(e => e.OrderCode)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.PackageName).HasMaxLength(150);
            entity.Property(e => e.PickupAddress).HasMaxLength(255);
            entity.Property(e => e.ReceiverName).HasMaxLength(100);
            entity.Property(e => e.ReceiverPhone)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.SenderName).HasMaxLength(100);
            entity.Property(e => e.SenderPhone)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.ShippingFee).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.Status).HasMaxLength(30);

            entity.HasOne(d => d.Customer).WithMany(p => p.Orders)
                .HasForeignKey(d => d.CustomerId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Orders_Customers");

            entity.HasOne(d => d.Shipper).WithMany(p => p.Orders)
                .HasForeignKey(d => d.ShipperId)
                .HasConstraintName("FK_Orders_ShipperProfiles");
        });

        modelBuilder.Entity<OrderLog>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__OrderLog__3214EC07B5356613");

            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.ProofImageUrl).HasMaxLength(500);
            entity.Property(e => e.Status).HasMaxLength(30);
            entity.Property(e => e.Timestamp).HasDefaultValueSql("(getdate())");

            entity.HasOne(d => d.Order).WithMany(p => p.OrderLogs)
                .HasForeignKey(d => d.OrderId)
                .HasConstraintName("FK_OrderLogs_Orders");

            entity.HasOne(d => d.UpdatedByUser).WithMany(p => p.OrderLogs)
                .HasForeignKey(d => d.UpdatedByUserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_OrderLogs_Users");
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Roles__3214EC07DCD82972");

            entity.HasIndex(e => e.RoleName, "UQ__Roles__8A2B6160E98232CD").IsUnique();

            entity.Property(e => e.Description).HasMaxLength(255);
            entity.Property(e => e.RoleName).HasMaxLength(50);
        });

        modelBuilder.Entity<RouteDetail>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__RouteDet__3214EC075FD4C509");

            entity.HasOne(d => d.Order).WithMany(p => p.RouteDetails)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_RouteDetails_Orders");

            entity.HasOne(d => d.RouteOptimization).WithMany(p => p.RouteDetails)
                .HasForeignKey(d => d.RouteOptimizationId)
                .HasConstraintName("FK_RouteDetails_RouteOptimizations");
        });

        modelBuilder.Entity<RouteOptimization>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__RouteOpt__3214EC07B7C2C052");

            entity.Property(e => e.OptimizedAt).HasDefaultValueSql("(getdate())");

            entity.HasOne(d => d.Shipper).WithMany(p => p.RouteOptimizations)
                .HasForeignKey(d => d.ShipperId)
                .HasConstraintName("FK_RouteOptimizations_ShipperProfiles");
        });

        modelBuilder.Entity<ShipperProfile>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__ShipperP__3214EC07A0499EE0");

            entity.HasIndex(e => e.LicensePlate, "UQ__ShipperP__026BC15C1F809F8F").IsUnique();

            entity.HasIndex(e => e.UserId, "UQ__ShipperP__1788CC4D39E06086").IsUnique();

            entity.Property(e => e.IsAvailable).HasDefaultValue(true);
            entity.Property(e => e.LicensePlate)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.MaxActiveOrders).HasDefaultValue(5);
            entity.Property(e => e.Rating).HasDefaultValue(5.0);
            entity.Property(e => e.VehicleType).HasMaxLength(50);

            entity.HasOne(d => d.User).WithOne(p => p.ShipperProfile)
                .HasForeignKey<ShipperProfile>(d => d.UserId)
                .HasConstraintName("FK_ShipperProfiles_Users");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Users__3214EC070F8B8773");

            entity.HasIndex(e => e.Username, "UQ__Users__536C85E4FB68A8AE").IsUnique();

            entity.HasIndex(e => e.PhoneNumber, "UQ__Users__85FB4E3818FFF395").IsUnique();

            entity.Property(e => e.AvatarUrl).HasMaxLength(500);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.Email)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.FullName).HasMaxLength(100);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.PasswordHash).HasMaxLength(256);
            entity.Property(e => e.PhoneNumber)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.Username).HasMaxLength(50);

            entity.HasMany(d => d.Roles).WithMany(p => p.Users)
                .UsingEntity<Dictionary<string, object>>(
                    "UserRole",
                    r => r.HasOne<Role>().WithMany()
                        .HasForeignKey("RoleId")
                        .HasConstraintName("FK_UserRoles_Roles"),
                    l => l.HasOne<User>().WithMany()
                        .HasForeignKey("UserId")
                        .HasConstraintName("FK_UserRoles_Users"),
                    j =>
                    {
                        j.HasKey("UserId", "RoleId");
                        j.ToTable("UserRoles");
                    });
        });

        modelBuilder.Entity<WeightedScoringLog>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Weighted__3214EC0799B66A0F");

            entity.Property(e => e.CalculatedAt).HasDefaultValueSql("(getdate())");

            entity.HasOne(d => d.Order).WithMany(p => p.WeightedScoringLogs)
                .HasForeignKey(d => d.OrderId)
                .HasConstraintName("FK_WeightedScoringLogs_Orders");

            entity.HasOne(d => d.Shipper).WithMany(p => p.WeightedScoringLogs)
                .HasForeignKey(d => d.ShipperId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_WeightedScoringLogs_ShipperProfiles");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
