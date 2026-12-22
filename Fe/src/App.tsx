import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminLayout } from './components/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { ShippersPage } from './pages/ShippersPage';
import { CustomersPage } from './pages/CustomersPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { LiveTrackingPage } from './pages/LiveTrackingPage';
import { PricingConfigPage } from './pages/PricingConfigPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Route Công khai: Màn hình Đăng nhập */}
          <Route path="/login" element={<LoginPage />} />

          {/* Các Route được bảo vệ bởi JWT Token (ProtectedRoute) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/shippers" element={<ShippersPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="/live-tracking" element={<LiveTrackingPage />} />
              <Route path="/pricing-config" element={<PricingConfigPage />} />
            </Route>
          </Route>

          {/* Nếu gõ đường dẫn lạ thì đưa về Dashboard */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
