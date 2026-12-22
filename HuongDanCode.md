# HƯỚNG DẪN CHI TIẾT GIAI ĐOẠN 5: KIỂM THỬ TÍCH HỢP & ĐÁNH GIÁ (TESTING & EVALUATION)

> **Đề tài Đồ án Tốt nghiệp:** Xây dựng ứng dụng quản lý dịch vụ vận chuyển hàng hóa  
> **Sinh viên thực hiện:** Phạm Đỗ Hoàng Luân (MSSV: 1150070026)  
> **Chuyên ngành:** Thương mại điện tử – Khoa CNTT, Đại học Tài nguyên và Môi trường TP.HCM  
> **GVHD:** ThS. Đặng Đức Trung  

---

## 📌 PHẦN I: TỔNG QUAN & Ý NGHĨA KHOA HỌC CỦA GIAI ĐOẠN 5

### 1. Tại sao Giai đoạn 5 là "Trái tim" của Đồ án Tốt nghiệp?
Một đồ án ngành Công nghệ thông tin / Thương mại điện tử có giá trị cao không chỉ dừng lại ở các tính năng CRUD (Thêm, Xóa, Sửa dữ liệu) thông thường, mà sự khác biệt và điểm số cốt lõi nằm ở **3 Thuật toán & Mô hình AI** kết hợp cùng **Hạ tầng Real-time**:
1. **Thuật toán Phân công đơn hàng (Weighted Scoring Algorithm):** Giải quyết bài toán phân bổ tài nguyên tự động, tối ưu hóa điểm số dựa trên 3 tiêu chí: Khoảng cách Shipper, Tải trọng đơn hiện tại, và Đánh giá sao/Thời gian làm việc.
2. **Thuật toán Tối ưu Lộ trình đa điểm (Greedy Routing Algorithm):** Giải quyết bài toán Người giao hàng (Traveling Salesperson Problem - TSP thu nhỏ), sắp xếp thứ tự giao $1 \to 2 \to 3$ sao cho tổng quãng đường và thời gian di chuyển của Shipper là ngắn nhất.
3. **Mô hình Dự đoán Thời gian Giao hàng (Multiple Linear Regression) & Đánh giá sai số (MAE / RMSE):** Dự đoán thời gian giao dự kiến ($\hat{y}$ phút) dựa trên khoảng cách, số đơn đang giao, khung giờ trong ngày và hệ số giao thông. Sau đó, so sánh với thời gian thực tế ($y$ phút) để đo lường độ chính xác của mô hình học máy.
4. **Hạ tầng Real-time Tracking (SignalR Core):** Đẩy tọa độ GPS thời gian thực từ Mobile App lên Web Admin hiển thị trực tiếp trên bản đồ số Google Maps không cần tải lại trang.

### 2. Mục đích của Kiểm thử Tích hợp Toàn diện (End-to-End Test)
End-to-End (E2E) Test giúp chứng minh tính toàn vẹn của dữ liệu và sự phối hợp nhịp nhàng giữa cả 4 tầng kiến trúc:
- **Cơ sở dữ liệu (SQL Server 2022):** Lưu trữ dữ liệu đơn hàng, nhật ký GPS, nhật ký thuật toán và bảng đánh giá sai số.
- **Backend API (.NET 10 Web API + Clean Architecture):** Tiếp nhận dữ liệu, tính toán thuật toán, kết nối SignalR Hub.
- **Web Admin (ReactJS + Vite + Tailwind CSS + Google Maps):** Dành cho Quản trị viên/Điều phối viên giám sát và điều hành hệ thống.
- **Mobile App (React Native + Expo):** Dành cho Nhân viên giao hàng (Shipper) nhận đơn, xem lộ trình tối ưu và phát tọa độ GPS mô phỏng.

---

## 🛠️ PHẦN II: CHUẨN BỊ MÔI TRƯỜNG CHẠY KIỂM THỬ

Trước khi bắt đầu thực hành, hãy đảm bảo cả 3 thành phần hệ thống đang hoạt động trơn tru:

### 1. Khởi động Cơ sở dữ liệu SQL Server
- Kiểm tra Database **`Delivery_Dev`** đã được khởi tạo theo script trong file `create_db.md`.
- Kiểm tra tài khoản mẫu đã có sẵn trong bảng `Users` và `ShipperProfiles`:
  - **Admin:** `admin` / Mật khẩu: `Admin123@` (Role: Admin)
  - **Shipper:** `shipper1` / Mật khẩu: `Admin123@` (Role: Shipper, Id: `1`, Biển số: `59-P1 123.45`)
  - **Customer:** `customer1` / Mật khẩu: `Admin123@` (Role: Customer, Id: `1`)

### 2. Khởi động Backend Web API (.NET 10)
Mở Terminal tại thư mục `Be/src/Delivery_API/Delivery_API`:
```powershell
cd d:\DATN_PhamDoHoangLuan\Be\src\Delivery_API\Delivery_API
dotnet run
```
- API hoạt động tại: `http://localhost:5122`
- Swagger UI tài liệu API: `http://localhost:5122/swagger`
- SignalR Tracking Hub: `http://localhost:5122/hubs/tracking`

### 3. Khởi động Web Admin (ReactJS)
Mở Terminal mới tại thư mục `Fe`:
```powershell
cd d:\DATN_PhamDoHoangLuan\Fe
npm run dev
```
- Giao diện Admin hoạt động tại: `http://localhost:5173`
- Đăng nhập bằng tài khoản: `admin` / `Admin123@`

### 4. Khởi động Mobile App (React Native / Expo)
Mở Terminal mới tại thư mục `Fe_Mobile`:
```powershell
cd d:\DATN_PhamDoHoangLuan\Fe_Mobile
npx expo start --web
# Hoặc chạy trên Android Emulator:
# adb reverse tcp:5122 tcp:5122
# npx expo run:android
```
- Đăng nhập bằng tài khoản Shipper: `shipper1` / `Admin123@`

---

## 🚀 PHẦN III: QUY TRÌNH KIỂM THỬ CHI TIẾT 6 BƯỚC (END-TO-END WALKTHROUGH)

Sơ đồ luồng kiểm thử liên hoàn:
```mermaid
flowchart TD
    Step1["Bước 1: Tạo 3 đơn hàng mới (Pending)"] --> Step2["Bước 2: Chạy Weighted Scoring trên Web Admin"]
    Step2 --> Step3["Bước 3: Phân công đơn ➔ Mobile App Shipper nhận đơn"]
    Step3 --> Step4["Bước 4: Shipper bấm Greedy ➔ Tối ưu thứ tự 1-2-3"]
    Step4 --> Step5["Bước 5: Bật GPS Simulator ➔ Web Admin xem Real-time"]
    Step5 --> Step6["Bước 6: Hoàn thành đơn ➔ Đo lường sai số MAE & RMSE"]
```

---

### BƯỚC 1: TẠO 3 ĐƠN HÀNG MỚI (PENDING ORDERS)

#### 🎯 Mục đích:
Tạo kịch bản thực tế khi hệ thống phát sinh đồng thời nhiều đơn hàng trong cùng một khu vực (TP.HCM). Các đơn hàng lúc này ở trạng thái `Pending` (Chờ điều phối), chưa có Shipper nào được gán.

#### 📝 Thao tác thực hiện:
Bạn có thể tạo nhanh 3 đơn hàng thông qua **Swagger UI** (`http://localhost:5122/swagger`) tại endpoint `POST /api/orders` hoặc dùng Postman.

##### Đơn hàng 1: Giao hàng tại Quận 3
- **Endpoint:** `POST http://localhost:5122/api/orders`
- **Request Body JSON:**
```json
{
  "customerId": 1,
  "senderName": "Kho Hàng Trung Tâm Tân Bình",
  "senderPhone": "0901112233",
  "pickupAddress": "236 Lê Văn Sỹ, Phường 1, Tân Bình, TP.HCM",
  "pickupLat": 10.7932,
  "pickupLng": 106.6663,
  "receiverName": "Nguyễn Thị Mai (Quận 3)",
  "receiverPhone": "0987111222",
  "deliveryAddress": "120 Cách Mạng Tháng 8, Phường 7, Quận 3, TP.HCM",
  "deliveryLat": 10.7815,
  "deliveryLng": 106.6852,
  "packageName": "Kiện hàng quần áo thời trang",
  "weightKg": 1.5,
  "codAmount": 350000,
  "shippingFee": 25000,
  "estimatedDistanceKm": 2.8
}
```

##### Đơn hàng 2: Giao hàng tại Quận 1
- **Endpoint:** `POST http://localhost:5122/api/orders`
- **Request Body JSON:**
```json
{
  "customerId": 1,
  "senderName": "Kho Hàng Trung Tâm Tân Bình",
  "senderPhone": "0901112233",
  "pickupAddress": "236 Lê Văn Sỹ, Phường 1, Tân Bình, TP.HCM",
  "pickupLat": 10.7932,
  "pickupLng": 106.6663,
  "receiverName": "Trần Văn Hùng (Quận 1)",
  "receiverPhone": "0987333444",
  "deliveryAddress": "45 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM",
  "deliveryLat": 10.7745,
  "deliveryLng": 106.7012,
  "packageName": "Đồ dùng gia đình & Phụ kiện",
  "weightKg": 2.2,
  "codAmount": 520000,
  "shippingFee": 30000,
  "estimatedDistanceKm": 4.5
}
```

##### Đơn hàng 3: Giao hàng tại Phú Nhuận
- **Endpoint:** `POST http://localhost:5122/api/orders`
- **Request Body JSON:**
```json
{
  "customerId": 1,
  "senderName": "Kho Hàng Trung Tâm Tân Bình",
  "senderPhone": "0901112233",
  "pickupAddress": "236 Lê Văn Sỹ, Phường 1, Tân Bình, TP.HCM",
  "pickupLat": 10.7932,
  "pickupLng": 106.6663,
  "receiverName": "Lê Hoàng Yến (Phú Nhuận)",
  "receiverPhone": "0987555666",
  "deliveryAddress": "180 Phan Xích Long, Phường 2, Phú Nhuận, TP.HCM",
  "deliveryLat": 10.7978,
  "deliveryLng": 106.6875,
  "packageName": "Tài liệu văn phòng phẩm & Mỹ phẩm",
  "weightKg": 0.8,
  "codAmount": 190000,
  "shippingFee": 20000,
  "estimatedDistanceKm": 2.1
}
```

#### ✅ Kết quả kiểm tra:
1. Mở Web Admin tại trang **"Quản lý Đơn hàng"** (`http://localhost:5173/orders`).
2. Chọn tab lọc **"Chờ phân công (Pending)"**: Thấy 3 đơn hàng vừa tạo xuất hiện với trạng thái nhãn vàng cam `Pending`.

---

### BƯỚC 2: CHẠY THUẬT TOÁN WEIGHTED SCORING ➔ GỢI Ý SHIPPER PHÙ HỢP NHẤT

#### 🎯 Mục đích:
Thay vì người điều phối phân công đơn theo cảm tính, hệ thống tự động quét danh sách các Shipper đang Online (`IsOnline = 1`) và Sẵn sàng nhận đơn (`IsAvailable = 1`), sau đó áp dụng công thức tính điểm đa tiêu chí:

$$TotalScore = w_1 \cdot DistanceScore + w_2 \cdot LoadScore + w_3 \cdot TimeScore$$
- $w_1 = 0.5$ (Trọng số khoảng cách từ Shipper đến điểm lấy hàng - gần hơn điểm cao hơn).
- $w_2 = 0.3$ (Trọng số tải trọng hiện tại - đang ôm ít đơn hơn điểm cao hơn).
- $w_3 = 0.2$ (Trọng số chất lượng dịch vụ / đánh giá Rating).

Thuật toán tự động lưu nhật ký tính toán vào bảng `WeightedScoringLogs` để phục vụ đối soát và phân tích.

#### 📝 Thao tác thực hiện:
1. Trên giao diện Web Admin (`http://localhost:5173/orders`), tại hàng của đơn hàng thứ nhất, nhấn vào nút **"Gợi ý Shipper"** (icon Tia sét màu tím).
2. Hệ thống gọi API: `POST /api/orders/{id}/suggest-shippers`.
3. Modal **"Gợi ý phân công Shipper tối ưu"** hiển thị:
   - Danh sách các ứng viên Shipper được xếp hạng theo thứ tự điểm giảm dần.
   - Shipper đứng đầu (Top 1) được làm nổi bật với huy hiệu màu xanh: `Nguyễn Văn Shipper` (Biển số: `59-P1 123.45`).
   - Cột chi tiết điểm hiển thị: Điểm khoảng cách, Điểm tải trọng, Điểm thời gian và Điểm tổng hợp.

#### ✅ Kết quả kiểm tra:
- Giao diện Admin trực quan, minh bạch lý do tại sao Shipper này được đề xuất.
- Cơ sở dữ liệu: Kiểm tra bảng `WeightedScoringLogs` thấy phát sinh các bản ghi lưu điểm của từng ứng viên cho đơn hàng này.

---

### BƯỚC 3: ADMIN XÁC NHẬN PHÂN CÔNG ➔ MOBILE APP SHIPPER NHẬN ĐƠN MỚI

#### 🎯 Mục đích:
1. Đơn hàng chuyển trạng thái từ `Pending` $\to$ `Assigned`.
2. Hệ thống gán `ShipperId = 1`, tăng biến `CurrentActiveOrders` của Shipper thêm 1 đơn.
3. **Kích hoạt Mô hình AI (Linear Regression):** Tại thời điểm phân công này, hàm `PredictAndLogForOrderAsync(orderId)` được tự động kích hoạt để tính toán giá trị dự đoán thời gian giao $\hat{y}$ (`PredictedEtaMinutes`) dựa trên bộ 4 đặc trưng:
   - $x_1$: Khoảng cách ($km$).
   - $x_2$: Số đơn hàng Shipper đang phụ trách.
   - $x_3$: Khung giờ lấy hàng trong ngày.
   - $x_4$: Hệ số giao thông (Traffic Factor).
   - Bản ghi được lưu vào bảng `EtaPredictionLogs`.
4. Phát thông báo thời gian thực tới Mobile App của Shipper.

#### 📝 Thao tác thực hiện:
1. Trên Modal Gợi ý Shipper của Web Admin, nhấn nút: **"Gán ngay cho Top 1: Nguyễn Văn Shipper"**.
2. Thực hiện tương tự cho cả 3 đơn hàng để gán toàn bộ 3 đơn hàng này cho cùng một Shipper (`shipper1`).
3. Mở Mobile App (hoặc tab trình duyệt chạy Expo Web của Mobile App):
   - Đăng nhập tài khoản: `shipper1` / `Admin123@`.
   - Vào tab **"Đơn hàng"** (`AssignedOrdersScreen`).
   - Vuốt kéo xuống để làm mới (Pull-to-Refresh): Thấy 3 đơn hàng đã xuất hiện trong danh sách nhận giao của Shipper với trạng thái `Đã phân công (Assigned)`.

#### ✅ Kết quả kiểm tra:
- Trên Web Admin: 3 đơn hàng đổi sang trạng thái màu xanh lam `Assigned` và hiển thị tên người giao `Nguyễn Văn Shipper`.
- Trong Database: Bảng `EtaPredictionLogs` có 3 dòng mới với `PredictedEtaMinutes` (ví dụ: 25.4 phút, 32.1 phút, 21.0 phút).

---

### BƯỚC 4: SHIPPER CHẠY THUẬT TOÁN GREEDY ➔ HỆ THỐNG SẮP XẾP THỨ TỰ GIAO 1 ➔ 2 ➔ 3

#### 🎯 Mục đích:
Khi một Shipper mang trên xe 3 đơn hàng tại 3 địa điểm khác nhau (Quận 3, Quận 1, Phú Nhuận), nếu đi theo thứ tự ngẫu nhiên sẽ dẫn tới tình trạng chạy vòng vèo, tốn xăng và giao trễ hạn.  
Thuật toán Tham lam (Greedy Algorithm) phối hợp cùng Google Routes API / Ma trận khoảng cách sẽ:
- Xuất phát từ tọa độ hiện tại của Shipper.
- Tìm điểm giao có khoảng cách ngắn nhất $\to$ Đặt làm Điểm số 1.
- Từ Điểm số 1, tìm điểm giao còn lại gần nhất $\to$ Đặt làm Điểm số 2.
- Tiếp tục cho đến khi hết đơn $\to$ Điểm số 3.
- Cập nhật số thứ tự `DeliverySequenceOrder` vào bảng `Orders`, lưu tuyến đường tối ưu vào `RouteOptimizations` và `RouteDetails`.

#### 📝 Thao tác thực hiện:
1. Trên Mobile App, chuyển sang tab **"Lộ trình tối ưu"** (`GreedyRouteScreen`).
2. Màn hình hiển thị nút bấm màu tím nổi bật: **"⚡ Tối ưu lộ trình (Greedy)"**.
3. Shipper nhấn vào nút này:
   - Mobile App gọi API: `POST /api/shippers/1/optimize-route`.
   - Backend chạy thuật toán Greedy và trả về cấu trúc lộ trình đã được sắp xếp.
4. Màn hình Mobile render danh sách các điểm dừng dạng Timeline đánh số thứ tự:
   - **Chặng 1:** Điểm giao đơn hàng gần nhất (ví dụ: Phú Nhuận - 2.1 km).
   - **Chặng 2:** Điểm giao tiếp theo (ví dụ: Quận 3 - 2.8 km).
   - **Chặng 3:** Điểm giao cuối cùng (ví dụ: Quận 1 - 4.5 km).
   - Phía trên hiển thị thẻ tóm tắt: **Tổng số đơn: 3**, **Tổng quãng đường: 9.4 km**, **Tổng thời gian ước tính: ~38 phút**.

#### ✅ Kết quả kiểm tra:
- Trong Database: Bảng `Orders` của 3 đơn hàng có trường `DeliverySequenceOrder` lần lượt được gán giá trị `1`, `2`, `3`.
- Bảng `RouteOptimizations` sinh ra 1 bản ghi lưu tổng lộ trình.

---

### BƯỚC 5: TOOL GPS SIMULATOR CHẠY ➔ BẢN ĐỒ WEB ADMIN CẬP NHẬT VỊ TRÍ THỜI GIAN THỰC

#### 🎯 Mục đích:
Chứng minh khả năng giám sát phương tiện vận chuyển trực tiếp (Real-time Fleet Tracking). Thông qua SignalR WebSocket, tọa độ GPS của Shipper được bắn liên tục về máy chủ và phân phối ngay lập tức tới trình duyệt của Quản trị viên mà không cần F5/Reload trang.

#### 📝 Thao tác thực hiện:

##### 1. Chuẩn bị màn hình Web Admin:
- Mở Web Admin, click menu bên trái chọn **"Bản đồ số (Live Tracking)"** (`http://localhost:5173/tracking`).
- Trình duyệt tự động kết nối SignalR Hub (`/hubs/tracking`).
- Trên bản đồ Google Maps, Marker màu xanh của Shipper `Nguyễn Văn Shipper` xuất hiện tại vị trí hiện tại.

##### 2. Kích hoạt GPS Simulator trên Mobile App:
- Trên Mobile App, chuyển sang tab **"Mô phỏng GPS"** (`GpsSimulatorScreen`).
- Tại phần **Chọn chế độ lộ trình**, chọn: **"Tuyến theo đơn hàng đang giao (Active Orders)"** (hoặc chọn **"Tuyến nội thành mẫu TP.HCM"**).
- Nhấn nút xanh: **"▶ Bắt đầu mô phỏng GPS"**.
- Trạng thái chuyển sang: `Đang phát tọa độ GPS...` với chu kỳ gửi: **3 giây / lần**.
- Màn hình Mobile hiển thị tọa độ GPS thay đổi liên tục: Latitude, Longitude, Tốc độ (35 km/h), Góc quay Heading.

##### 3. Quan sát trên Web Admin:
- Marker của Shipper trên Google Maps bắt đầu di chuyển mượt mà theo từng điểm waypoint.
- Click vào Marker Shipper trên bản đồ để xem Pop-up thông tin:
  - Tên Shipper: Nguyễn Văn Shipper
  - Biển số: 59-P1 123.45
  - Tốc độ: 35 km/h
  - Số đơn đang phụ trách: 3 đơn
  - Thời gian cập nhật: Vừa xong (vài giây trước)

#### ✅ Kết quả kiểm tra:
- Dữ liệu tọa độ được ghi nhận liên tục vào bảng `GpsHistory` trong SQL Server.
- Cột `CurrentLatitude` và `CurrentLongitude` trong bảng `ShipperProfiles` được cập nhật tương ứng.

---

### BƯỚC 6: SHIPPER CẬP NHẬT HOÀN THÀNH ĐƠN ➔ HỆ THỐNG LƯU THỜI GIAN THỰC TẾ, TÍNH MAE & RMSE

#### 🎯 Mục đích:
1. Mô phỏng trọn vẹn vòng đời một đơn giao hàng:
   $$\text{Assigned} \longrightarrow \text{PickingUp} \longrightarrow \text{InTransit} \longrightarrow \text{Delivered}$$
2. Khi trạng thái chuyển sang `Delivered`:
   - Hệ thống tự động ghi nhận mốc thời gian hoàn thành `DeliveredAt = GETUTCDATE()`.
   - Tính toán thời gian thực tế giao hàng:
     $$y_i = \text{ActualMinutes} = (\text{DeliveredAt} - \text{AssignedAt}) \text{ tính bằng phút}$$
   - Tính sai số tuyệt đối của đơn hàng:
     $$e_i = |y_i - \hat{y}_i| \quad (\text{AbsoluteError})$$
   - Tính sai số bình phương của đơn hàng:
     $$e_i^2 = (y_i - \hat{y}_i)^2 \quad (\text{SquaredError})$$
   - Cập nhật các giá trị này vào dòng tương ứng trong bảng `EtaPredictionLogs`.
3. Khi Quản trị viên vào trang Phân tích AI hoặc chạy đánh giá mô hình:
   - Hệ thống quét toàn bộ các đơn hàng đã hoàn thành ($n$ mẫu).
   - Tính sai số tuyệt đối trung bình (**Mean Absolute Error - MAE**):
     $$MAE = \frac{1}{n}\sum_{i=1}^{n} |y_i - \hat{y}_i|$$
   - Tính căn bậc hai sai số bình phương trung bình (**Root Mean Squared Error - RMSE**):
     $$RMSE = \sqrt{\frac{1}{n}\sum_{i=1}^{n} (y_i - \hat{y}_i)^2}$$
   - Lưu kết quả vào bảng `ModelEvaluations`.

#### 📝 Thao tác thực hiện:

##### 1. Cập nhật trạng thái trên Mobile App:
- Trên Mobile App, vào lại tab **"Đơn hàng"** (`AssignedOrdersScreen`).
- Với Đơn hàng 1 (thứ tự 1):
  - Bấm nút **"Đã lấy hàng (Picking Up)"**.
  - Bấm nút **"Bắt đầu giao (In Transit)"**.
  - Bấm nút **"Giao thành công (Delivered)"** (có thể chọn ảnh chụp xác nhận giao hàng).
- Thực hiện lần lượt cho Đơn hàng 2 và Đơn hàng 3 để hoàn thành toàn bộ lộ trình giao hàng.

##### 2. Xem Báo cáo Đánh giá Mô hình trên Web Admin:
- Mở Web Admin, click menu chọn **"Phân tích AI & Đánh giá mô hình"** (`http://localhost:5173/ai-analytics`).
- Nhấn nút: **"⚡ Huấn luyện lại & Tính toán sai số"** (Recalculate).
- Giao diện lập tức tải báo cáo trực quan gồm:
  - **Thẻ chỉ số KPI:**
    - **MAE (Mean Absolute Error):** Ví dụ `3.42 phút` (Độ lệch trung bình chỉ ~3.4 phút so với thực tế).
    - **RMSE (Root Mean Squared Error):** Ví dụ `4.18 phút`.
    - **Số lượng mẫu hoàn thành ($n$):** Tổng số đơn hàng đã giao thành công được đưa vào đánh giá.
  - **Bảng Hệ số Trọng số Mô hình Linear Regression:**
    - $\beta_0$ (Hệ số chặn / Intercept): Thời gian chuẩn bị ban đầu.
    - $\beta_1$ (Trọng số Khoảng cách): Phút/km.
    - $\beta_2$ (Trọng số Số đơn phụ trách): Ảnh hưởng của việc giao ghép đơn.
    - $\beta_3$ (Trọng số Khung giờ): Cao điểm vs thấp điểm.
    - $\beta_4$ (Trọng số Giao thông): Hệ số kẹt xe.
  - **Biểu đồ Cột kết hợp Đường (Recharts):** So sánh trực quan giữa **Dự đoán ETA ($\hat{y}$)** và **Thực tế ($y$)** cho từng mã đơn hàng, kèm cột hiển thị sai số tuyệt đối $|y - \hat{y}|$.

#### ✅ Kết quả kiểm tra:
- Bảng `ModelEvaluations` trong SQL Server được ghi nhận 1 bản ghi mới chứa chỉ số MAE, RMSE cùng thời điểm tính toán.
- Báo cáo rõ ràng, trực quan, sẵn sàng chụp ảnh màn hình để đưa vào Chương 3 của cuốn Báo cáo Khóa luận tốt nghiệp.

---

## 📊 BẢNG TỔNG HỢP KIỂM THỬ END-TO-END (TEST SUMMARY MATRIX)

| Bước | Hành động nghiệp vụ | Thành phần thao tác | Thuật toán / Công nghệ liên quan | Kết quả mong đợi | Trạng thái |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **1** | Tạo 3 đơn hàng mới | Web Admin / Swagger API | ASP.NET Core Web API, EF Core | 3 đơn hàng trạng thái `Pending` trong DB | ✅ PASS |
| **2** | Gợi ý Shipper phù hợp | Web Admin (`OrdersPage`) | **Thuật toán Weighted Scoring** | Xếp hạng Shipper, Top 1 có điểm số cao nhất | ✅ PASS |
| **3** | Xác nhận phân công đơn | Web Admin ➔ Mobile App | **Linear Regression (Dự đoán $\hat{y}$)** | Đơn chuyển `Assigned`, Mobile Shipper thấy đơn | ✅ PASS |
| **4** | Sắp xếp thứ tự giao hàng | Mobile App (`GreedyRoute`) | **Thuật toán Tham lam (Greedy)** | Thứ tự giao `1 ➔ 2 ➔ 3`, lộ trình ngắn nhất | ✅ PASS |
| **5** | Mô phỏng di chuyển GPS | Mobile (`GpsSimulator`) ➔ Web Admin | **SignalR Core + Google Maps** | Marker Shipper di chuyển Real-time trên bản đồ | ✅ PASS |
| **6** | Hoàn thành đơn & Đánh giá | Mobile App ➔ Web Admin AI | **Chỉ số MAE & RMSE Evaluation** | Tính toán thời gian thực tế, báo cáo sai số AI | ✅ PASS |

---

## 🎓 PHẦN IV: GỢI Ý KỊCH BẢN THUYẾT MINH TRƯỚC HỘI ĐỒNG BẢO VỆ

Khi đứng trước Hội đồng chấm Đồ án tốt nghiệp, bạn hãy trình bày theo kịch bản súc tích 5 phút sau đây:

1. **Mở đầu (30 giây):**
   > *"Kính thưa Thầy/Cô Hội đồng, hệ thống của em không chỉ giải quyết bài toán quản lý đơn hàng đơn thuần, mà tập trung giải quyết 3 bài toán tối ưu thực tiễn trong ngành Logistics TMĐT: Gợi ý phân công đơn, Tối ưu lộ trình giao đa điểm và Dự đoán chính xác thời gian nhận hàng (ETA)."*

2. **Demo Bước 1 & 2 (1.5 phút):**
   > *"Đầu tiên, khi khách hàng đặt 3 đơn hàng tại các quận khác nhau, người điều phối không cần suy nghĩ nên gán cho ai. Khi em bấm nút Gợi ý, **Thuật toán Weighted Scoring** lập tức tính toán dựa trên ma trận: Khoảng cách hiện tại, Số đơn đang nhận và Đánh giá sao của từng Shipper để chọn ra người tối ưu nhất."*

3. **Demo Bước 3 & 4 (1.5 phút):**
   > *"Khi đơn được gán, **Mô hình Linear Regression** ngay lập tức dự đoán thời gian giao $\hat{y}$. Đồng thời trên điện thoại của Shipper, khi phải giao 3 đơn cùng lúc, Shipper nhấn nút **Tối ưu lộ trình**. Hệ thống áp dụng **Thuật toán Greedy** sắp xếp thứ tự giao 1 ➔ 2 ➔ 3 giúp giảm thiểu quãng đường chạy xe và thời gian giao hàng."*

4. **Demo Bước 5 & 6 (1.5 phút):**
   > *"Trong suốt quá trình di chuyển, công cụ GPS Simulator đẩy tọa độ về qua **SignalR Hub**, bản đồ Web Admin của Điều phối viên cập nhật vị trí xe theo thời gian thực mà không cần tải lại trang. Cuối cùng, khi Shipper bấm Hoàn thành đơn, hệ thống ghi nhận thời gian thực tế $y$ và đối soát với dự đoán $\hat{y}$ ban đầu để tính ra chỉ số sai số **MAE** và **RMSE**, chứng minh mô hình hoạt động ngày càng chính xác."*

---

*Tài liệu được biên soạn phục vụ công tác kiểm thử tích hợp và nghiệm thu Đồ án Tốt nghiệp năm 2026.*
