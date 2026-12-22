import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Package,
  Truck,
  Users,
  Star,
  MapPin,
  BadgeDollarSign,
  LogOut,
  ShieldCheck,
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    {
      to: '/dashboard',
      label: 'Tổng quan hệ thống',
      icon: LayoutDashboard,
    },
    {
      to: '/orders',
      label: 'Quản lý đơn hàng',
      icon: Package,
    },
    {
      to: '/shippers',
      label: 'Quản lý Tài xế',
      icon: Truck,
    },
    {
      to: '/customers',
      label: 'Quản lý Khách hàng',
      icon: Users,
    },
    {
      to: '/live-tracking',
      label: 'Bản đồ định vị trực tiếp',
      icon: MapPin,
    },
    {
      to: '/reviews',
      label: 'Đánh giá & Bình luận',
      icon: Star,
    },
    {
      to: '/pricing-config',
      label: 'Cấu hình Phí giao hàng',
      icon: BadgeDollarSign,
    },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* SIDEBAR TRÁI */}
      <aside className="w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0">
        <div className="p-5 flex items-center gap-3 border-b border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <div className="font-bold text-white leading-tight">DELIVERY ADMIN</div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Thông tin Admin & Đăng xuất */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 font-bold">
              {user?.fullName?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            <div className="overflow-hidden">
              <div className="text-sm font-semibold text-white truncate">
                {user?.fullName || user?.username || 'Administrator'}
              </div>
              <div className="flex items-center gap-1 text-xs text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{user?.role || 'Admin'}</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-red-600/90 text-slate-300 hover:text-white text-sm font-medium transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* VÙNG NỘI DUNG CHÍNH BÊN PHẢI */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
