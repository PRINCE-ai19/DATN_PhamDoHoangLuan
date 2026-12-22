# HƯỚNG DẪN ĐỌC CODE & BẢO VỆ HỘI ĐỒNG: CHỨC NĂNG ĐỊNH VỊ GPS THỜI GIAN THỰC (REAL-TIME GPS TRACKING)

> **Vai trò tài liệu:** Cẩm nang hướng dẫn sinh viên đọc hiểu toàn bộ luồng code định vị GPS từ **Database → Backend (ASP.NET Core + SignalR) → Frontend (App Shipper, App Khách hàng, Web Admin)**, chỉ rõ **dữ liệu thật vs dữ liệu mô phỏng**, **toàn bộ công thức toán học**, và **bộ câu hỏi phản biện hội đồng kèm cách trả lời chuyên nghiệp**.

---

## MỤC LỤC
1. [Chiến thuật đọc code & trình bày trước Hội đồng (Trong 3–5 phút)](#1-chiến-thuật-đọc-code--trình-bày-trước-hội-đồng-trong-35-phút)
2. [Kiến trúc tổng quan luồng dữ liệu GPS (End-to-End)](#2-kiến-trúc-tổng-quan-luồng-dữ-liệu-gps-end-to-end)
3. [Tầng Cơ Sở Dữ Liệu (Database - SQL Server)](#3-tầng-cơ-sở-dữ-liệu-database---sql-server)
4. [Tầng Backend (ASP.NET Core Clean Architecture + SignalR)](#4-tầng-backend-aspnet-core-clean-architecture--signalr)
5. [Tầng Frontend (3 Ứng dụng: Shipper Mobile, Customer Mobile, Web Admin)](#5-tầng-frontend-3-ứng-dụng-shipper-mobile-customer-mobile-web-admin)
6. [Giải mật: Dữ liệu trả về, Chỗ nào THẬT – Chỗ nào "CHẾ" (Mô phỏng) & Toàn bộ Công thức](#6-giải-mật-dữ-liệu-trả-về-chỗ-nào-thật--chỗ-nào-chế-mô-phỏng--toàn-bộ-công-thức)
7. [Những chi tiết "nhạy cảm" trong code cần biết trước để không bị hỏi bí](#7-những-chi-tiết-nhạy-cảm-trong-code-cần-biết-trước-để-không-bị-hỏi-bí)
8. [Bộ 15 Câu hỏi Hội đồng hay hỏi nhất & Gợi ý trả lời ghi điểm](#8-bộ-15-câu-hỏi-hội-đồng-hay-hỏi-nhất--gợi-ý-trả-lời-ghi-điểm)

---

## 1. Chiến thuật đọc code & trình bày trước Hội đồng (Trong 3–5 phút)

Khi giảng viên phản biện yêu cầu: *"Em mở code chức năng định vị GPS giải thích cho thầy xem nó chạy như thế nào?"*, **tuyệt đối không mở lung tung**. Hãy mở đúng **5 file trụ cột** theo đúng trình tự luồng đi của một gói tin GPS:

| Thứ tự mở | Tầng | File cần mở | Chỉ đúng đoạn code nào & Nói ý gì? |
| :--- | :--- | :--- | :--- |
| **1** | **App Shipper (Nguồn phát)** | `Fe_Mobile/src/screens/ShipperOnlineMapScreen.tsx` (dòng 94–144)<br>và `Fe_Mobile/src/services/gpsSimulatorService.ts` (dòng 86–142, 256–338) | Giải thích hệ thống có **2 nguồn GPS**: (1) GPS phần cứng/Mock Location đọc qua `expo-location` có lọc nhiễu ~5.5m; (2) Bộ mô phỏng nội suy tọa độ mỗi 2 giây để demo trong phòng kín. Cả hai đều gọi `signalrService.sendGpsLocation(...)`. |
| **2** | **Backend Hub (Trạm trung chuyển)** | `Be/.../Delivery_Infrastructure/Hubs/TrackingHub.cs` (dòng 35–94) | Chỉ hàm `SendGpsLocation`: Nhận `GpsLocationDto` → Lưu DB → **Broadcast đồng thời** cho 2 nhóm: `WebAdmins` và `TrackShipper_{shipperId}`. |
| **3** | **Database & Repo (Lưu trữ)** | `Be/.../Repositories/ShipperRepository.cs` (dòng 76–93)<br>và `create_db.md` (bảng `ShipperProfiles`, `GpsHistory`) | Giải thích thiết kế tách **2 bảng**: `ShipperProfiles` chỉ lưu vị trí mới nhất (đọc nhanh O(1)), còn `GpsHistory` lưu toàn bộ vết di chuyển (có Composite Index `(ShipperId, RecordedAt DESC)`). |
| **4** | **Web Admin (Giám sát)** | `Fe/src/pages/LiveTrackingPage.tsx` (dòng 98–212) | Bước 1 gọi REST API `GET /api/shippers` lấy vị trí ban đầu; Bước 2 kết nối SignalR `JoinAdminGroup` nghe sự kiện `ReceiveGpsLocation` và cập nhật Marker Leaflet bằng `existingMarker.setLatLng(...)` không reload bản đồ. |
| **5** | **App Khách hàng (Theo dõi đơn)** | `Fe_Mobile_Customer/src/screens/OrderTrackingScreen.tsx` (dòng 114–160)<br>và `CustomerTrackingMap.tsx` (dòng 76–94) | Khách chỉ join đúng phòng `TrackShipper_{shipperId}` (bảo mật, không thấy tài xế khác). Khi nhận tọa độ mới, dùng `webViewRef.current.injectJavaScript("window.moveShipper(...)")` đẩy thẳng vào Leaflet trong WebView để xe trượt mượt mà. |

> **Mẹo giảng viên:** Hãy nói theo cấu trúc **"Input → Transport → Storage → Broadcast → Render"**. Hội đồng rất thích sinh viên làm chủ được kiến trúc luồng dữ liệu thay vì đọc từng dòng lệnh khô khan.

---

## 2. Kiến trúc tổng quan luồng dữ liệu GPS (End-to-End)

Hệ thống sử dụng mô hình **Publish–Subscribe theo nhóm (Group-based Pub/Sub)** trên nền **ASP.NET Core SignalR (WebSockets)** kết hợp **REST API** cho lần tải dữ liệu đầu tiên.

```mermaid
sequenceDiagram
    autonumber
    participant S as App Shipper (Fe_Mobile)
    participant Hub as Backend TrackingHub (/hubs/tracking)
    participant DB as SQL Server (ShipperProfiles & GpsHistory)
    participant W as Web Admin (Fe - Leaflet)
    participant C as App Khách hàng (Fe_Mobile_Customer)

    Note over W,C: Giai đoạn 1: Kết nối & Đăng ký nhóm nhận tin
    W->>Hub: Connect WebSocket + invoke("JoinAdminGroup")
    C->>Hub: Connect WebSocket + invoke("JoinShipperTrackingGroup", shipperId)

    Note over S: Giai đoạn 2: Đọc GPS thật (expo-location) hoặc Mô phỏng (2s/lần)
    S->>Hub: invoke("SendGpsLocation", GpsLocationDto)

    Note over Hub,DB: Giai đoạn 3: Lưu bền vững 2 bảng trong 1 Transaction (SaveChangesAsync)
    Hub->>DB: UPDATE ShipperProfiles (CurrentLatitude, CurrentLongitude, LastLocationUpdate)
    Hub->>DB: INSERT INTO GpsHistory (ShipperId, Latitude, Longitude, RecordedAt)

    Note over Hub,C: Giai đoạn 4: Phát sóng Real-time (Push)
    Hub-->>W: Group("WebAdmins").ReceiveGpsLocation(location)
    Hub-->>C: Group("TrackShipper_{id}").ReceiveGpsLocation(location)

    Note over W,C: Giai đoạn 5: Di chuyển Marker mượt không reload bản đồ
    W->>W: marker.setLatLng([lat, lng])
    C->>C: webView.injectJavaScript("window.moveShipper(lat, lng)")
```

---

## 3. Tầng Cơ Sở Dữ Liệu (Database - SQL Server)

File tham chiếu: `create_db.md`, `Be/.../Delivery_Domain/Entities/ShipperProfile.cs`, `GpsHistory.cs`, `ApplicationDbContext.cs`.

Hệ thống thiết kế **2 bảng riêng biệt** để lưu trữ dữ liệu GPS (mô hình chuẩn **Current State + Append-Only Log**):

### 3.1. Bảng `ShipperProfiles` (Lưu trạng thái & vị trí HIỆN TẠI)
```sql
CREATE TABLE ShipperProfiles (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL UNIQUE,
    VehicleType NVARCHAR(50) NOT NULL,
    LicensePlate VARCHAR(20) NOT NULL UNIQUE,
    CurrentLatitude FLOAT NULL,         -- Vĩ độ mới nhất
    CurrentLongitude FLOAT NULL,        -- Kinh độ mới nhất
    LastLocationUpdate DATETIME2 NULL,  -- Thời điểm cập nhật gần nhất (UTC)
    IsOnline BIT NOT NULL DEFAULT 0,
    IsAvailable BIT NOT NULL DEFAULT 1,
    MaxActiveOrders INT NOT NULL DEFAULT 5,
    CurrentActiveOrders INT NOT NULL DEFAULT 0,
    Rating FLOAT NOT NULL DEFAULT 5.0
);
```
* **Vai trò:** Phục vụ các truy vấn cần tốc độ cao:
  1. Hiển thị toàn bộ đội xe lên bản đồ Web Admin ngay khi mở trang (`GET /api/shippers`).
  2. Cung cấp tọa độ hiện tại của các ứng viên Shipper cho **thuật toán phân công đơn (Weighted Scoring)** và **tối ưu lộ trình (Greedy Routing)** mà không cần quét hàng triệu dòng lịch sử.

### 3.2. Bảng `GpsHistory` (Lưu lịch sử vết di chuyển - Time-Series Log)
```sql
CREATE TABLE GpsHistory (
    Id BIGINT IDENTITY(1,1) PRIMARY KEY, -- Dùng BIGINT vì dữ liệu GPS tăng rất nhanh!
    ShipperId INT NOT NULL,
    Latitude FLOAT NOT NULL,
    Longitude FLOAT NOT NULL,
    Speed FLOAT NULL,                    -- Tốc độ (km/h)
    Heading FLOAT NULL,                  -- Góc hướng di chuyển (0-360 độ)
    RecordedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_GpsHistory_ShipperProfiles
        FOREIGN KEY (ShipperId) REFERENCES ShipperProfiles(Id) ON DELETE CASCADE
);

-- Index tối ưu truy vấn lộ trình gần nhất của 1 tài xế
CREATE INDEX IX_GpsHistory_ShipperId_RecordedAt
    ON GpsHistory(ShipperId, RecordedAt DESC);
```
* **Điểm cộng thiết kế khi trình bày hội đồng:**
  * Khóa chính dùng `BIGINT` (tối đa ~9 × 10¹⁸ dòng) thay vì `INT` (2.1 tỷ dòng) vì nếu hệ thống chạy thực tế với nhiều tài xế gửi 2 giây/lần thì `INT` sẽ nhanh chóng tràn.
  * Đánh **Composite Index** `IX_GpsHistory_ShipperId_RecordedAt (ShipperId, RecordedAt DESC)` giúp truy vấn lịch sử di chuyển của một tài xế theo thời gian giảm dần đạt độ phức tạp $O(\log N)$ thay vì Full Table Scan.
  * Dùng `FLOAT` (tương ứng `double` 64-bit IEEE 754 trong C#) cho `Latitude`/`Longitude`, đủ độ chính xác tới hàng milimét.

---

## 4. Tầng Backend (ASP.NET Core Clean Architecture + SignalR)

Backend được tổ chức theo **Clean Architecture** (Domain → Application → Infrastructure → API).

### 4.1. Cấu hình SignalR & CORS (`Be/.../Delivery_API/Program.cs`)
* Dòng 15: `builder.Services.AddSignalR();` — đăng ký dịch vụ SignalR.
* Dòng 45–54: Cấu hình CORS với `.AllowCredentials()` — **bắt buộc** cho kết nối WebSockets của SignalR giữa các domain/port khác nhau (Web Admin chạy Vite, Mobile chạy Expo).
* Dòng 80: `app.MapHub<TrackingHub>("/hubs/tracking");` — mở endpoint WebSocket tại `/hubs/tracking`.

### 4.2. Luồng 1 (Chính): Real-time qua SignalR (`TrackingHub.cs`)
File: `Be/.../Delivery_Infrastructure/Hubs/TrackingHub.cs` (kế thừa `Hub<ITrackingHubClient>` — **Strongly-typed Hub**, tránh gõ sai tên sự kiện chuỗi).

**Cơ chế phân nhóm (SignalR Groups):**
* `JoinAdminGroup()` → thêm vào nhóm `"WebAdmins"`: Nhận GPS của **tất cả** Shipper.
* `JoinShipperTrackingGroup(int shipperId)` → thêm vào nhóm `"TrackShipper_{shipperId}"`: Khách hàng chỉ nhận GPS của **đúng Shipper** đang giao đơn cho mình.
* Ngoài ra còn các nhóm phục vụ nghiệp vụ đi kèm: `Shipper_{shipperId}`, `Customer_{customerId}`, `Order_{orderId}`.

**Xử lý trong hàm `SendGpsLocation(GpsLocationDto location)` (dòng 67–94):**
1. Gọi `_shipperRepository.UpdateLocationAsync(location.ShipperId, location.Latitude, location.Longitude)` → cập nhật `CurrentLatitude`, `CurrentLongitude`, `LastLocationUpdate = DateTime.UtcNow` trong bảng `ShipperProfiles`.
2. Tạo bản ghi `new GpsHistory { ShipperId, Latitude, Longitude, RecordedAt = DateTime.UtcNow }` và gọi `_shipperRepository.AddGpsHistoryAsync(gpsHistory)`.
3. Gọi `_shipperRepository.SaveChangesAsync()` → **EF Core gom cả 2 thao tác UPDATE + INSERT vào chung 1 transaction** ghi xuống SQL Server.
4. Phát sóng tọa độ mới nhất đồng thời tới 2 nhóm:
   ```csharp
   await Clients.Group(ADMIN_GROUP).ReceiveGpsLocation(location);
   await Clients.Group($"TrackShipper_{location.ShipperId}").ReceiveGpsLocation(location);
   ```

### 4.3. Luồng 2 (Bổ trợ): REST API (`ShippersController.cs` → `ShipperService.cs` → `ShipperRepository.cs`)
File: `Be/.../Controllers/ShippersController.cs`
* **`GET /api/shippers`** (dòng 22–44): Web Admin gọi khi vừa mở trang `LiveTrackingPage` để lấy tọa độ ban đầu của tất cả tài xế.
* **`GET /api/shippers/{id}/location`** (dòng 107–145): Lấy vị trí hiện tại của 1 Shipper cụ thể.
* **`PUT /api/shippers/{id}/location`** (dòng 146–176): Nhận `UpdateShipperLocationDto { Latitude, Longitude }`, gọi `ShipperService.UpdateLocationAsync(...)` để cập nhật `ShipperProfiles` và ghi `GpsHistory`.
  * *Lưu ý quan trọng:* Endpoint REST `PUT /location` này **chỉ lưu DB, không phát SignalR** (phục vụ kiểm thử Swagger hoặc fallback khi không dùng WebSocket). Luồng chạy real-time chính của App Mobile là gọi thẳng `TrackingHub.SendGpsLocation`.

### 4.4. Dịch vụ tính khoảng cách đường bộ từ tọa độ GPS (`OsrmDistanceCalculationService.cs`)
File: `Be/.../Delivery_Infrastructure/Services/OsrmDistanceCalculationService.cs`
* Khi có tọa độ GPS (Điểm lấy – Điểm giao hoặc Shipper – Điểm giao), Backend gọi API công khai của **OSRM** (`https://router.project-osrm.org/route/v1/driving/{lng1},{lat1};{lng2},{lat2}?overview=false`) với timeout 5 giây để lấy **khoảng cách đường bộ thực tế** (`Method = "OSRM_Route"`).
* Nếu OSRM bị timeout/lỗi mạng, hệ thống tự động fallback sang **Công thức Haversine × hệ số đường bộ 1.25** (`Method = "HaversineFallback"`), đảm bảo hệ thống không bao giờ chết khi mất kết nối tới dịch vụ bản đồ ngoài.

---

## 5. Tầng Frontend (3 Ứng dụng: Shipper Mobile, Customer Mobile, Web Admin)

### 5.1. App Shipper (`Fe_Mobile` — React Native / Expo)
App Shipper hỗ trợ **2 màn hình / 2 chế độ phát GPS**:

#### A. Chế độ GPS thật / Mock Location thiết bị (`ShipperOnlineMapScreen.tsx`)
* **Khởi tạo tọa độ mặc định:** Khi mở app, dùng bảng `SHIPPER_BASE_LOCATIONS` (dòng 36–41) đặt vị trí khởi điểm quanh khu vực `236 Lê Văn Sỹ, Tân Bình` (tránh tình trạng Android Emulator mặc định nằm ở trụ sở Google bên Mỹ).
* **Xin quyền & lắng nghe cảm biến GPS:** Khi tài xế bật công tắc **Online**, chạy `Location.requestForegroundPermissionsAsync()` rồi gọi `Location.watchPositionAsync` (dòng 106–144) với cấu hình:
  * `accuracy: Location.Accuracy.BestForNavigation` (độ chính xác cao nhất).
  * `timeInterval: 1000` (tối thiểu 1 giây kiểm tra 1 lần).
  * `distanceInterval: 2` (di chuyển tối thiểu 2 mét).
* **Bộ lọc chống nhiễu (Threshold Filter — dòng 118–142):**
  * Lần đọc đầu tiên chỉ lưu vào `prevCoordRef.current` chứ **chưa gửi** (tránh tọa độ rác khởi đầu).
  * Các lần sau kiểm tra: `|Δlat| > 0.00005 || |Δlng| > 0.00005` (~5.5 mét). Chỉ khi xe thực sự di chuyển mới cập nhật UI và bắn gói tin `signalrService.sendGpsLocation(...)`.
* **Hiển thị bản đồ (`OsrmNavigationMap.tsx`):**
  * Nhúng **Leaflet 1.9.4** trong `react-native-webview` (HTML được memoize `useMemo(..., [])` để **chỉ tải 1 lần duy nhất**).
  * Dùng tile Google Maps (`mt0..mt3`) và gọi OSRM API (`?overview=full&geometries=geojson`) để vẽ đường chỉ dẫn bám sát đường phố thật.
  * Mỗi khi `shipperLat, shipperLng` thay đổi, React Native gọi `webViewRef.current.injectJavaScript("window.updateShipperLocation(lat, lng)")` → cập nhật Marker 🛵 + vòng tròn halo mà **không reload WebView**, tránh giật lag.

#### B. Chế độ Bộ mô phỏng tuyến GPS (`GpsSimulatorScreen.tsx` + `gpsSimulatorService.ts` + `LiveRouteMap.tsx`)
* **Mục đích:** Giúp demo di chuyển xuyên suốt tuyến giao hàng (`Xuất phát → Lấy hàng → Giao #1 → Giao #2...`) ngay trong phòng bảo vệ đồ án mà không cần ra đường chạy xe thật.
* **Cách hoạt động:**
  1. Tải các đơn đang hoạt động (`Assigned`, `Accepted`, `PickingUp`, `InTransit`), sắp xếp theo `deliverySequenceOrder` (thứ tự tối ưu từ thuật toán Greedy). Nếu chưa có đơn nào thì lấy tuyến mẫu `DEFAULT_HCM_STOPS`.
  2. Xây dựng danh sách điểm dừng (`buildRoutePlanFromOrders`) bắt đầu từ `FIXED_SHIPPER_START`, gom các điểm lấy hàng trùng tọa độ (độ chính xác 4 chữ số thập phân), sau đó nối các điểm giao hàng.
  3. Gọi `buildWaypointsFromStops(stops, 6)` chia mỗi đoạn nối giữa 2 điểm dừng thành **6 bước nội suy tuyến tính**.
  4. Khi bấm **"Bắt Đầu Đi"**: khởi chạy `setInterval(..., 2000)` — cứ **2 giây** tiến lên 1 bước, tính góc hướng `calculateHeading(...)`, sinh tốc độ ngẫu nhiên `30–42 km/h`, rồi gửi `GpsLocationDto` lên `TrackingHub.SendGpsLocation`.
  5. `LiveRouteMap.tsx` nhận tọa độ mới qua `injectJavaScript("window.updateShipperPos(...)")`, vừa di chuyển icon 🛵 vừa vẽ **đường xanh lá (`traveledLine`)** đánh dấu quãng đường đã đi qua đè lên đường dự kiến nét đứt xanh dương (`plannedLine`).

### 5.2. App Khách hàng (`Fe_Mobile_Customer` — React Native / Expo)
File: `OrderTrackingScreen.tsx`, `signalrService.ts`, `CustomerTrackingMap.tsx`.
1. Khi khách mở màn hình theo dõi đơn hàng (`useEffect` dòng 114–173):
   * Gọi `customerSignalR.joinOrderTrackingGroup(currentOrder.id)` (nhận trạng thái đơn & chat).
   * Gọi `customerSignalR.joinShipperTrackingGroup(activeShipperId)` (nhận GPS trực tiếp của tài xế).
2. Khi sự kiện `ReceiveGpsLocation` đổ về:
   * Kiểm tra `if (activeId && loc.shipperId !== activeId) return;` (đảm bảo chỉ cập nhật đúng tài xế của đơn này).
   * Gọi `setShipperPos({ lat: loc.latitude, lng: loc.longitude })`.
3. `CustomerTrackingMap.tsx` chạy `useEffect` gọi `webViewRef.current.injectJavaScript("window.moveShipper(lat, lng)")` → di chuyển icon 🛵, vòng halo vàng, và `map.panTo(pos, { animate: true, duration: 0.5 })`.

### 5.3. Web Admin (`Fe` — React + Vite + TypeScript + Leaflet)
File: `Fe/src/pages/LiveTrackingPage.tsx`.
1. **Khởi tạo bản đồ Leaflet + OpenStreetMap** (dòng 72–95): tâm bản đồ mặc định TP.HCM `[10.7769, 106.7009]`, zoom 13.
2. **Initial Load qua REST API** (dòng 98–107): Gọi `GET /api/shippers?pageIndex=1&pageSize=100` để đổ toàn bộ Shipper cùng tọa độ mới nhất từ `ShipperProfiles` lên bản đồ.
3. **Real-time qua SignalR** (dòng 110–171):
   * Kết nối tới `VITE_SIGNALR_HUB_URL` (mặc định `http://localhost:5122/hubs/tracking`) có gửi kèm JWT qua `accessTokenFactory` và bật `.withAutomaticReconnect()`.
   * Gọi `connection.invoke('JoinAdminGroup')`.
   * Nghe sự kiện `ReceiveGpsLocation` → cập nhật tọa độ mới vào state `shippers` và `selectedShipper`, đồng thời hiển thị banner tín hiệu mới nhất (`lastGpsEvent`).
4. **Tối ưu render Marker bằng `Map<number, L.Marker>`** (dòng 174–212):
   * Lưu tham chiếu từng Marker theo `shipper.id` trong `shipperMarkersRef`.
   * Khi có tọa độ mới: nếu Marker đã tồn tại thì chỉ gọi `existingMarker.setLatLng(latLng)` thay vì xóa đi tạo lại → tránh nhấp nháy UI và tiết kiệm bộ nhớ.
5. **Nút giả lập GPS trực tiếp trên Web Admin (`toggleGpsSimulation`, dòng 286–319):**
   * Cho phép Admin/người demo bấm nút **"Mô Phỏng Xe Di Chuyển (SignalR Test)"** ngay trên web để tự bắn sự kiện `SendGpsLocation` mỗi 2.5 giây lên Hub, kiểm chứng kết nối SignalR 2 chiều.

---

## 6. Giải mật: Dữ liệu trả về, Chỗ nào THẬT – Chỗ nào "CHẾ" (Mô phỏng) & Toàn bộ Công thức

### 6.1. Dữ liệu trả về (JSON Payload) như thế nào?

#### a) Gói tin SignalR Real-time (`GpsLocationDto`)
Được App Shipper gửi lên `SendGpsLocation` và Server phát nguyên vẹn qua `ReceiveGpsLocation`:
```json
{
  "shipperId": 1,
  "latitude": 10.795025,
  "longitude": 106.670400,
  "speed": 36,
  "heading": 248,
  "timestamp": "2026-11-29T01:55:12.345Z"
}
```

#### b) REST API `GET /api/shippers/{id}/location`
```json
{
  "success": true,
  "message": "Lấy vị trí GPS của Shipper thành công!",
  "data": {
    "shipperId": 1,
    "fullName": "Nguyễn Văn Tài Xế",
    "phoneNumber": "0909123456",
    "latitude": 10.795025,
    "longitude": 106.670400,
    "lastLocationUpdate": "2026-11-29T01:55:12.345Z"
  }
}
```

#### c) REST API `PUT /api/shippers/{id}/location`
Request body: `{ "latitude": 10.795025, "longitude": 106.670400 }`
Response trả về toàn bộ `ShipperResponseDto` (Id, UserId, FullName, VehicleType, LicensePlate, IsOnline, IsAvailable, CurrentLatitude, CurrentLongitude, LastLocationUpdate, CurrentActiveOrders, Rating...).

---

### 6.2. Bảng phân biệt: Chỗ nào là THẬT – Chỗ nào là "CHẾ" (Mô phỏng / Hardcode)?

> **Lời khuyên giảng viên:** Trên hội đồng, **TUYỆT ĐỐI KHÔNG NÓI DỐI** là 100% GPS vệ tinh thật nếu thầy nhìn vào code thấy `Math.random()`. Hãy trả lời thẳng thắn, chuyên nghiệp: *"Cơ chế truyền tải SignalR, lưu trữ DB, đọc cảm biến phần cứng `expo-location` và vẽ đường bộ OSRM là **THẬT 100%**; bên cạnh đó em xây dựng thêm **Module Mô phỏng GPS (GPS Simulator)** để kiểm thử và demo trực tiếp trong phòng kín khi không thể chạy xe ngoài đường."*

| Thành phần | Trạng thái | Chi tiết thực tế trong Code | Vị trí File |
| :--- | :---: | :--- | :--- |
| Truyền tin Real-time WebSocket | **THẬT** | ASP.NET Core SignalR Hub + Group Pub/Sub + Auto Reconnect | `TrackingHub.cs`, `signalrService.ts` |
| Lưu trữ DB 2 tầng | **THẬT** | Cập nhật `ShipperProfiles` + Ghi log `GpsHistory` trong SQL Server | `ShipperRepository.cs` |
| Đọc cảm biến GPS thiết bị | **THẬT** | `expo-location` (`watchPositionAsync`) hoạt động trên điện thoại thật & Android Mock Location | `ShipperOnlineMapScreen.tsx` (dòng 106) |
| Vẽ đường & tính km đường bộ | **THẬT** | Gọi API OSRM Routing (`router.project-osrm.org`) bám sát đường phố thật | `OsrmNavigationMap.tsx`, `OsrmDistanceCalculationService.cs` |
| Vị trí khởi đầu Shipper 1–4 | **HARDCODE** | Set cứng quanh `236 Lê Văn Sỹ, Tân Bình` để tránh máy ảo bị nhảy sang Mỹ | `ShipperOnlineMapScreen.tsx` (dòng 36–41) |
| Tốc độ fallback khi đứng yên/mock | **FALLBACK** | Nếu `expo-location` trả tốc độ `0` thì hiển thị mặc định `30 km/h` | `ShipperOnlineMapScreen.tsx` (dòng 131) |
| Tuyến đường & điểm xuất phát Simulator | **MÔ PHỎNG** | Điểm xuất phát cố định `(10.7968, 106.6745)`; nếu chưa có đơn thì dùng tuyến mẫu Lê Văn Sỹ → Hồ Con Rùa → Bến Thành | `gpsSimulatorService.ts` (dòng 40–78) |
| Tọa độ di chuyển trong Simulator | **MÔ PHỎNG** | Nội suy tuyến tính 6 bước thẳng giữa 2 điểm dừng (đường chim bay) | `gpsSimulatorService.ts` (dòng 86–142) |
| Tốc độ trong Simulator | **GIẢ LẬP** | Sinh ngẫu nhiên trong khoảng `30–42 km/h` bằng `Math.random()` | `gpsSimulatorService.ts` (dòng 306) |
| Nút "Mô Phỏng Xe" trên Web Admin | **GIẢ LẬP** | Cộng nhiễu ngẫu nhiên `(Math.random() - 0.35) * 0.0015` mỗi 2.5s, gán cứng `speed: 32.5`, `heading: 90` | `LiveTrackingPage.tsx` (dòng 303–318) |

---

### 6.3. Toàn bộ 6 Công thức Toán học sử dụng trong chức năng GPS

#### Công thức 1: Quy đổi tốc độ từ $m/s$ sang $km/h$ (`ShipperOnlineMapScreen.tsx`, dòng 116)
Cảm biến GPS của Android/iOS (`expo-location`) trả về vận tốc theo chuẩn SI là mét/giây ($m/s$):
$$v_{\text{km/h}} = \text{round}\big(\max(0,\; v_{\text{m/s}} \times 3.6)\big)$$
* Giải thích hệ số $3.6$: $1\text{ m/s} = \frac{3600\text{ s}}{1000\text{ m}} = 3.6\text{ km/h}$.

#### Công thức 2: Bộ lọc ngưỡng dịch chuyển chống nhiễu GPS (`ShipperOnlineMapScreen.tsx`, dòng 123–125)
$$|\varphi_{\text{mới}} - \varphi_{\text{cũ}}| > 0.00005 \quad \text{HOẶC} \quad |\lambda_{\text{mới}} - \lambda_{\text{cũ}}| > 0.00005$$
* Giải thích ý nghĩa vật lý: $1^\circ$ vĩ độ tương đương $\approx 111.32\text{ km}$. Do đó:
  $$0.00005^\circ \times 111\,320\text{ m} \approx 5.56\text{ mét}$$
* Ý nghĩa: Chống hiện tượng **GPS Drift** (tài xế đứng yên nhưng tọa độ vẫn nhảy lộn xộn 1–3m) và tránh spam DB/WebSocket.

#### Công thức 3: Nội suy tuyến tính — Linear Interpolation / Lerp (`gpsSimulatorService.ts`, dòng 104–107)
Chia đoạn đường từ điểm $A(\varphi_1, \lambda_1)$ đến điểm $B(\varphi_2, \lambda_2)$ thành $N = 6$ bước ($s \in \{0, 1, 2, 3, 4, 5\}$):
$$t = \frac{s}{N}, \qquad \varphi(t) = \varphi_1 + (\varphi_2 - \varphi_1) \cdot t, \qquad \lambda(t) = \lambda_1 + (\lambda_2 - \lambda_1) \cdot t$$
* Ý nghĩa: Tạo ra các tọa độ trung gian cách đều nhau để icon xe di chuyển từng bước mượt mà thay vì nhảy cóc từ điểm lấy hàng sang điểm giao hàng.

#### Công thức 4: Tính góc phương vị / Hướng di chuyển — Forward Azimuth / Bearing (`gpsSimulatorService.ts`, dòng 207–223)
Cho 2 điểm liên tiếp $P_1(\varphi_1, \lambda_1)$ và $P_2(\varphi_2, \lambda_2)$ (đổi sang radian), với $\Delta\lambda = \lambda_2 - \lambda_1$:
$$y = \sin(\Delta\lambda)\cdot\cos(\varphi_2)$$
$$x = \cos(\varphi_1)\cdot\sin(\varphi_2) - \sin(\varphi_1)\cdot\cos(\varphi_2)\cdot\cos(\Delta\lambda)$$
$$\text{Heading} = \text{round}\left(\left(\text{atan2}(y, x) \times \frac{180}{\pi} + 360\right) \bmod 360\right)$$
* Ý nghĩa: Tính chính xác góc hướng xe theo la bàn địa lý ($0^\circ$: Bắc, $90^\circ$: Đông, $180^\circ$: Nam, $270^\circ$: Tây) trên mặt cầu Trái Đất.

#### Công thức 5: Khoảng cách Haversine + Hệ số đường bộ (`OsrmDistanceCalculationService.cs`, dòng 60–76)
Dùng làm phương án dự phòng (`HaversineFallback`) khi API OSRM không phản hồi, với bán kính Trái Đất $R = 6371\text{ km}$:
$$a = \sin^2\!\left(\frac{\Delta\varphi}{2}\right) + \cos(\varphi_1)\cdot\cos(\varphi_2)\cdot\sin^2\!\left(\frac{\Delta\lambda}{2}\right)$$
$$c = 2 \cdot \text{atan2}\!\left(\sqrt{a},\; \sqrt{1 - a}\right)$$
$$d_{\text{chim bay}} = R \cdot c, \qquad d_{\text{đường bộ}} = \max\!\left(0.1,\; d_{\text{chim bay}} \times 1.25\right)$$
* Giải thích hệ số **1.25 (Circuity Factor)**: Trong giao thông đô thị, quãng đường đi thực tế theo các con đường thường dài hơn đường thẳng chim bay trung bình từ 20%–30%, nên nhân hệ số `1.25` giúp ước lượng sát thực tế hơn.

#### Công thức 6: Giả lập tốc độ & Giả lập bước đi trên Web Admin
* **App Shipper Simulator** (`gpsSimulatorService.ts`, dòng 306):
  $$v = \text{round}(30 + 12 \cdot U), \quad U \sim \text{Uniform}(0, 1) \implies v \in [30,\; 42]\text{ km/h}$$
* **Web Admin Test Button** (`LiveTrackingPage.tsx`, dòng 305–306):
  $$\Delta\varphi = (U_1 - 0.35) \times 0.0015, \qquad \Delta\lambda = (U_2 - 0.35) \times 0.0015$$
  * Giải thích số `- 0.35` thay vì `- 0.5`: Giá trị kỳ vọng là $+0.15 \times 0.0015 > 0$, tạo độ lệch dương có chủ đích để xe di chuyển tịnh tiến dần theo hướng Đông–Bắc (~100–150m mỗi bước) thay vì chỉ rung lắc tại chỗ.

---

## 7. Những chi tiết "nhạy cảm" trong code cần biết trước để không bị hỏi bí

Nếu giảng viên đọc code cực kỳ kỹ, có **4 điểm nhỏ** trong code hiện tại dễ bị soi. Nắm trước để chủ động thừa nhận đây là "hạn chế nhỏ đã ghi nhận và có hướng khắc phục":

1. **Cột `Speed` và `Heading` trong bảng `GpsHistory` hiện đang lưu `NULL`:**
   * *Sự thật trong code:* Ở `TrackingHub.cs` dòng 76–82, `GpsLocationDto` có nhận `Speed` và `Heading` (và vẫn broadcast đầy đủ qua SignalR lên FE), nhưng khi khởi tạo `new GpsHistory { ... }` lại chỉ gán `ShipperId, Latitude, Longitude, RecordedAt` mà quên gán `Speed = location.Speed, Heading = location.Heading`.
   * *Cách xử lý:* Có thể bổ sung 2 dòng đó cực kỳ đơn giản nếu muốn hoàn thiện trước ngày bảo vệ, hoặc giải thích là hiện tại DB ưu tiên lưu tọa độ và mốc thời gian, sẽ bổ sung mapping 2 trường này.
2. **`TrackingHub` chưa gắn attribute `[Authorize]`:**
   * *Sự thật trong code:* Dù Web Admin đã cấu hình truyền JWT qua `accessTokenFactory` (`LiveTrackingPage.tsx` dòng 118), phía Backend `TrackingHub.cs` chưa gắn `[Authorize]` để thuận tiện kết nối thử nghiệm từ nhiều thiết bị Mobile.
   * *Hướng khắc phục khi được hỏi:* Gắn `[Authorize]` lên `TrackingHub`, đọc `access_token` từ query string trong `JwtBearerEvents.OnMessageReceived` (chuẩn ASP.NET Core SignalR), và kiểm tra `ClaimTypes.NameIdentifier` để đảm bảo Shipper A không thể giả mạo `shipperId` của Shipper B.
3. **App Khách hàng khởi tạo vị trí tài xế bằng điểm lấy hàng (`OrderTrackingScreen.tsx`, dòng 40–43):**
   * *Sự thật trong code:* Lúc mới vào màn hình theo dõi, `shipperPos` tạm đặt tại `(pickupLat, pickupLng)` chứ chưa gọi `GET /api/shippers/{id}/location` ngay lập tức; ngay khi tài xế phát gói SignalR đầu tiên (sau tối đa 2 giây), marker lập tức cập nhật đúng vị trí thật.
   * *Hướng khắc phục:* Gọi thêm `GET /api/shippers/{id}/location` trong `useEffect` để hiển thị ngay tọa độ gần nhất từ DB trước khi gói SignalR đầu tiên tới.
4. **Simulator chạy đường thẳng (chim bay), còn màn hình chỉ đường chạy theo OSRM:**
   * `gpsSimulatorService.ts` nội suy thẳng giữa các stop (Lerp), còn `OsrmNavigationMap.tsx` đã có sẵn hàm `drawOsrmRoute` + `startSimulation` bám sát đường phố OSRM. Khi được hỏi, hãy giải thích rõ: *Simulator ở màn hình riêng dùng Lerp để nhẹ, không phụ thuộc mạng ngoài; còn màn hình Bản đồ chỉ đường (`OsrmNavigationMap`) thì gọi OSRM bám sát đường phố thật.*

---

## 8. Bộ 15 Câu hỏi Hội đồng hay hỏi nhất & Gợi ý trả lời ghi điểm

### Nhóm A: Kiến trúc & Công nghệ Real-time

**Câu 1: Tại sao em dùng SignalR (WebSockets) cho chức năng định vị GPS mà không dùng HTTP Polling (cứ 2 giây gọi REST API một lần)?**
* **Trả lời chuẩn:**
  * Với HTTP Polling, mỗi 2 giây mỗi client (Web Admin, Khách hàng) phải tạo 1 HTTP request mới mang theo toàn bộ HTTP Headers, thiết lập kết nối, truy vấn DB liên tục dù tài xế không di chuyển → tốn băng thông, tăng độ trễ và quá tải server.
  * Với **SignalR (WebSockets)**, kết nối 2 chiều (full-duplex) được giữ mở liên tục với overhead rất nhỏ. Ngay khi tài xế gửi tọa độ lên Hub, Server **đẩy (push)** tức thì xuống đúng các client đang theo dõi (độ trễ tính bằng mili-giây). Ngoài ra SignalR còn hỗ trợ tự động fallback sang Long Polling nếu mạng chặn WebSocket và tự động kết nối lại (`withAutomaticReconnect`).

**Câu 2: Làm sao để Khách hàng A chỉ xem được vị trí của tài xế đang giao đơn cho mình, chứ không thấy vị trí của tất cả tài xế khác?**
* **Trả lời chuẩn:**
  * Em sử dụng cơ chế **SignalR Groups** trong `TrackingHub.cs`.
  * Web Admin tham gia nhóm `"WebAdmins"` nên nhận toàn bộ tín hiệu.
  * Khách hàng khi mở màn hình theo dõi đơn chỉ gọi `JoinShipperTrackingGroup(shipperId)` để vào đúng phòng `"TrackShipper_{shipperId}"`.
  * Khi tài xế gửi tọa độ, Hub chỉ broadcast vào 2 nhóm là `WebAdmins` và `TrackShipper_{location.ShipperId}`. Ngoài ra ở phía App Khách hàng còn lọc lại một lớp nữa (`loc.shipperId !== activeId`) trước khi cập nhật bản đồ.

**Câu 3: Tại sao trên React Native em lại dùng WebView + Leaflet + OpenStreetMap/OSRM thay vì dùng Google Maps SDK (`react-native-maps`)?**
* **Trả lời chuẩn:**
  * Thứ nhất, Google Maps Directions API / Distance Matrix API yêu cầu thẻ tín dụng (Billing Account) và tính phí theo lượt gọi, không phù hợp với ngân sách đồ án sinh viên.
  * Thứ hai, Leaflet + OSRM Routing API là mã nguồn mở, miễn phí, nhẹ và dễ tùy biến Marker HTML/CSS (`L.divIcon`) giống nhau trên cả Web Admin và Mobile.
  * Thứ ba, để khắc phục nhược điểm WebView hay bị reload gây giật, em dùng `useMemo` chỉ render HTML bản đồ **1 lần duy nhất**, sau đó mỗi khi có tọa độ mới chỉ gọi `webViewRef.current.injectJavaScript("window.moveShipper(lat, lng)")` để cập nhật DOM trực tiếp bên trong Leaflet rất mượt.

---

### Nhóm B: Cơ sở dữ liệu & Hiệu năng (Scale-up)

**Câu 4: Tại sao em phải lưu tọa độ GPS ở cả 2 bảng `ShipperProfiles` và `GpsHistory`? Có bị dư thừa dữ liệu không?**
* **Trả lời chuẩn:**
  * Đây là **dư thừa có chủ đích (Denormalization)** theo mẫu thiết kế *Current State vs History Log*:
  * `ShipperProfiles` lưu vị trí **hiện tại** (mỗi tài xế chỉ có 1 dòng) giúp Web Admin và thuật toán phân công đơn (Weighted Scoring) truy vấn cực nhanh mà không phải chạy `MAX(RecordedAt)` trên bảng lịch sử hàng triệu dòng.
  * `GpsHistory` lưu toàn bộ **lịch sử hành trình** (dùng khóa chính `BIGINT` và Composite Index `(ShipperId, RecordedAt DESC)`) để phục vụ đối soát khiếu nại, vẽ lại lộ trình đã đi và làm dữ liệu huấn luyện cho mô hình AI dự đoán thời gian giao hàng (ETA).

**Câu 5: Nếu hệ thống có 10.000 tài xế cùng gửi GPS mỗi 2 giây (tức 5.000 request/giây), code hiện tại của em có chịu nổi không? Em sẽ cải tiến thế nào?**
* **Trả lời chuẩn (câu hỏi phân loại điểm 9–10):**
  * Thẳng thắn thừa nhận: Hiện tại mỗi gói GPS đều ghi trực tiếp vào SQL Server (`UPDATE ShipperProfiles` + `INSERT GpsHistory`), phù hợp quy mô đồ án/vừa và nhỏ, nhưng ở mức 5.000 ghi/giây SQL Server sẽ bị nghẽn I/O (bottleneck).
  * **Kiến trúc mở rộng (Scale-up):**
    1. Dùng **Redis (Redis Geo / Hash)** lưu vị trí hiện tại của tài xế trong RAM (tốc độ micro-giây) thay vì UPDATE SQL liên tục.
    2. Đẩy log GPS vào **Message Queue (RabbitMQ / Kafka)** rồi dùng Background Worker ghi theo lô (**Batch Insert**) mỗi 10–30 giây vào DB chuyên cho dữ liệu chuỗi thời gian như **TimescaleDB** hoặc bảng có Partition theo ngày.
    3. Nếu chạy nhiều instance Backend Server, gắn thêm **Redis Backplane** cho SignalR để các server đồng bộ Group với nhau.

**Câu 6: Làm sao để bảng `GpsHistory` không phình to làm đầy ổ cứng sau 1 năm vận hành?**
* **Trả lời chuẩn:**
  * Áp dụng chính sách **Data Retention / Archiving**: dữ liệu GPS chi tiết chỉ giữ nóng trong 30–90 ngày (chia Table Partition theo tháng), dữ liệu cũ hơn sẽ nén/đẩy sang Cold Storage (S3/Blob Storage) hoặc tổng hợp lại thành tuyến đường rút gọn (thuật toán Douglas-Peucker) trước khi xóa log thô.

---

### Nhóm C: Dữ liệu thật, Giả lập & Công thức toán học

**Câu 7: Em làm sao demo GPS trong phòng bảo vệ khi ngồi một chỗ không di chuyển? Dữ liệu này là thật hay em "chế"?**
* **Trả lời chuẩn:**
  * Hệ thống của em hỗ trợ đầy đủ **cả 2 chế độ**:
    1. **Chế độ thực tế (`ShipperOnlineMapScreen.tsx`):** Dùng thư viện `expo-location` đọc trực tiếp cảm biến GPS của điện thoại (hoặc giả lập qua Android Mock Location / Emulator Extended Controls), có bộ lọc chống nhiễu ~5.5m rồi gửi qua SignalR.
    2. **Chế độ mô phỏng (`GpsSimulatorScreen.tsx` & nút test trên Web Admin):** Em viết riêng `gpsSimulatorService.ts` dùng công thức nội suy tuyến tính chia mỗi đoạn thành 6 bước, tính góc phương vị Bearing và sinh tốc độ 30–42 km/h, bắn gói tin thật lên SignalR mỗi 2 giây để chứng minh toàn bộ luồng **Mobile → SignalR Hub → SQL Server → Web Admin & App Khách hàng** chạy đồng bộ thời gian thực.

**Câu 8: Trong `ShipperOnlineMapScreen.tsx`, tại sao em lại so sánh `Math.abs(prevLat - lat) > 0.00005`? Con số `0.00005` ở đâu ra?**
* **Trả lời chuẩn:**
  * Vì $1^\circ$ vĩ độ trên Trái Đất xấp xỉ $111.32\text{ km}$, nên $0.00005^\circ \approx 5.5\text{ mét}$.
  * Tín hiệu GPS thực tế thường bị sai số trôi (GPS drift) từ 2–5 mét ngay cả khi tài xế đứng yên chờ đèn đỏ. Ngưỡng `0.00005` đóng vai trò bộ lọc nhiễu: chỉ khi tài xế thực sự di chuyển hơn ~5.5 mét thì App mới gửi gói tin lên Server, giúp tiết kiệm pin, 4G và giảm tải ghi DB.

**Câu 9: Giải thích công thức tính khoảng cách Haversine và tại sao trong `OsrmDistanceCalculationService.cs` em lại nhân với `1.25`?**
* **Trả lời chuẩn:**
  * Haversine tính khoảng cách ngắn nhất giữa 2 điểm trên mặt cầu Trái Đất ($R = 6371\text{ km}$) dựa trên kinh độ và vĩ độ — tức là **đường chim bay**.
  * Trong code, em ưu tiên gọi **OSRM API** để lấy khoảng cách đường bộ thực tế. Chỉ khi OSRM lỗi mạng/timeout (quá 5 giây), hệ thống mới fallback sang Haversine. Vì đường đi thực tế trong đô thị luôn quanh co (ngã tư, đường một chiều) dài hơn đường chim bay trung bình 20–30%, nên em nhân thêm **hệ số đường bộ (Circuity Factor) là `1.25`** và trả kèm nhãn `"HaversineFallback"` để minh bạch phương pháp tính.

**Câu 10: Công thức `calculateHeading` trong `gpsSimulatorService.ts` dùng để làm gì và tính thế nào?**
* **Trả lời chuẩn:**
  * Dùng để tính **góc phương vị (Bearing/Heading)** từ $0^\circ$ đến $360^\circ$ so với hướng Bắc thực địa, giúp biết mũi xe đang hướng về đâu (Đông, Tây, Nam, Bắc).
  * Công thức dùng lượng giác cầu với `Math.atan2(y, x)`, đổi từ radian sang độ rồi lấy `(brng + 360) % 360` để chuẩn hóa góc âm thành dương trong đoạn $[0^\circ, 360^\circ)$.

---

### Nhóm D: Xử lý lỗi, Mạng & Bảo mật

**Câu 11: Nếu tài xế đang chạy vào hầm hoặc mất mạng 4G thì chuyện gì xảy ra với SignalR và dữ liệu GPS?**
* **Trả lời chuẩn:**
  * Khi mất mạng, `signalrService.ts` đã cấu hình `.withAutomaticReconnect()` nên sẽ tự động thử kết nối lại khi có mạng.
  * Khi kết nối lại thành công, hàm `connection.onreconnected` tự động gọi lại `JoinShipperGroup(currentShipperId)` để không bị mất nhóm nhận đơn.
  * *Hướng nâng cấp thực tế:* Có thể lưu tạm các tọa độ GPS mất mạng vào bộ nhớ đệm cục bộ (SQLite/AsyncStorage) rồi đồng bộ bù (batch sync) khi có mạng trở lại.

**Câu 12: Khi Shipper tắt màn hình hoặc chuyển sang ứng dụng khác (Background), `expo-location` còn gửi GPS không?**
* **Trả lời chuẩn:**
  * Hiện tại trong `ShipperOnlineMapScreen.tsx`, em đang dùng `requestForegroundPermissionsAsync()` và `watchPositionAsync()` nên GPS chạy khi ứng dụng đang mở (Foreground).
  * Để chạy nền khi tắt màn hình trong sản phẩm thương mại, cần nâng cấp dùng `Location.requestBackgroundPermissionsAsync()` kết hợp `Location.startLocationUpdatesAsync()` với `expo-task-manager` và Foreground Service Notification trên Android.

**Câu 13: Tại sao trên Web Admin lúc cập nhật tọa độ mới em không dùng vòng lặp vẽ lại tất cả Marker mà phải dùng `shipperMarkersRef = useRef<Map<number, L.Marker>>`?**
* **Trả lời chuẩn:**
  * Nếu mỗi lần nhận gói GPS lại xóa toàn bộ Marker và vẽ lại từ đầu thì bản đồ sẽ bị nhấp nháy (flicker), đóng mất popup đang xem và tốn CPU.
  * Dùng `Map<number, L.Marker>` giúp tra cứu Marker của đúng `shipper.id` trong $O(1)$ và gọi thẳng `existingMarker.setLatLng(latLng)` để dịch chuyển tọa độ ngay lập tức.

**Câu 14: Hiện tại `TrackingHub` có xác thực không? Nếu một người lạ biết URL `/hubs/tracking` và gọi `SendGpsLocation` với `shipperId = 1` để phá hoại thì sao?**
* **Trả lời chuẩn:**
  * Hiện tại ở môi trường đồ án em để mở Hub để dễ demo nhiều thiết bị, dù Web Admin đã gắn sẵn JWT trong `accessTokenFactory`.
  * Trong môi trường Production, để chống giả mạo GPS (GPS Spoofing / IDOR), cần:
    1. Gắn `[Authorize(Roles = "Shipper")]` lên hàm `SendGpsLocation`.
    2. Lấy `ShipperId` trực tiếp từ **JWT Claims (`Context.User`)** trên Server thay vì tin tưởng `location.ShipperId` do Client gửi lên.
    3. Kiểm tra tính hợp lệ vật lý (ví dụ: vận tốc giữa 2 điểm liên tiếp vượt quá 150 km/h thì loại bỏ vì là tọa độ giả mạo).

**Câu 15: Giữa `PUT /api/shippers/{id}/location` và `TrackingHub.SendGpsLocation` khác nhau chỗ nào? Sao lại có cả hai?**
* **Trả lời chuẩn:**
  * Cả hai đều cập nhật `ShipperProfiles` và ghi `GpsHistory` vào SQL Server.
  * Điểm khác nhau: `PUT /api/shippers/{id}/location` là REST API chuẩn giúp kiểm thử độc lập qua Swagger hoặc làm kênh fallback; còn `TrackingHub.SendGpsLocation` là luồng Real-time chính, vừa lưu DB vừa **Broadcast ngay lập tức** tọa độ mới tới Web Admin và App Khách hàng.

---

> **Lời chúc từ Giảng viên:** Khi lên bảo vệ, hãy bình tĩnh, nói chậm rãi theo đúng luồng **Mobile Shipper → SignalR Hub → Database → Web Admin & Customer**, thẳng thắn minh bạch giữa phần thật và phần mô phỏng, và tự tin trình bày hướng mở rộng (Redis, Batch Insert, JWT trên Hub, Background Location). Chúc em bảo vệ Đồ án Tốt nghiệp đạt điểm xuất sắc!


---
---

# PHẦN II: HỌC SIGNALR TỪ CON SỐ 0 — LÝ THUYẾT DỄ HIỂU & GIẢI THÍCH TỪNG DÒNG CODE

> **Dành cho bạn:** Đừng lo lắng nếu hiện tại bạn chưa biết gì về SignalR! Phần này được viết theo kiểu **"cầm tay chỉ việc"**, dùng ví dụ đời thường để bạn hiểu bản chất chỉ trong 10 phút, sau đó bóc tách **từng dòng code thật** trong đồ án của chính bạn.

---

## 9. Lý thuyết SignalR cho người mới tinh (Hiểu trong 5 phút)

### 9.1. Tại sao cần SignalR? (So sánh REST API vs SignalR)
Hãy tưởng tượng bạn đặt đồ ăn trên Grab và muốn biết tài xế đang ở đâu:

* **Cách 1 — REST API bình thường (HTTP Request/Response) giống như "Nhắn tin hỏi thăm liên tục":**
  * Cứ mỗi 2 giây, App của bạn lại nhắn cho Server: *"Alo, tài xế tới đâu rồi?"* → Server trả lời: *"Ở ngã tư A"*.
  * 2 giây sau lại hỏi tiếp: *"Tới đâu rồi?"* → *"Vẫn ở ngã tư A"*.
  * **Nhược điểm:** Server **không thể tự chủ động báo cho bạn** nếu bạn không hỏi! Hỏi liên tục thì tốn pin, tốn mạng, chậm và làm sập Server.

* **Cách 2 — SignalR (WebSockets) giống như "Gọi điện thoại / Mở bộ đàm":**
  * App của bạn bấm gọi 1 lần duy nhất tới Server, đường dây được **giữ thông suốt 2 chiều (Full-Duplex)**.
  * Tài xế vừa nhích xe 5 mét → Tài xế báo lên tổng đài → Tổng đài **lập tức nói thẳng vào tai nghe của bạn**: *"Tài xế vừa tới tọa độ (10.79, 106.67)!"*.
  * Bạn không cần phải hỏi đi hỏi lại nữa! Mọi thứ diễn ra **ngay lập tức (Real-time)** với độ trễ chỉ vài chục mili-giây.

> **Định nghĩa chuẩn khi nói trước Hội đồng:**
> *"SignalR là một thư viện mã nguồn mở của Microsoft dành cho ASP.NET Core, giúp xây dựng các ứng dụng giao tiếp thời gian thực (Real-time) 2 chiều giữa Server và Client. Bên dưới, SignalR ưu tiên sử dụng giao thức **WebSockets**, và tự động chuyển dự phòng sang **Server-Sent Events (SSE)** hoặc **Long Polling** nếu mạng của người dùng không hỗ trợ WebSockets."*

---

### 9.2. 6 Khái niệm "sống còn" của SignalR (Ví dụ Tổng đài & Phòng Zalo)

Để đọc hiểu 100% code SignalR trong đề tài này, bạn chỉ cần nhớ đúng **6 từ khóa** sau:

| Khái niệm trong Code | Ẩn dụ đời thường | Giải thích ngắn gọn |
| :--- | :--- | :--- |
| **1. `Hub` (`TrackingHub`)** | **Tổng đài trung tâm** | Một class C# trên Backend nơi tất cả Web Admin, App Shipper, App Khách hàng cùng kết nối vào. |
| **2. `ConnectionId`** | **Số máy lẻ tạm thời** | Mỗi lần một điện thoại hoặc tab web mở lên và kết nối vào Hub, SignalR tự cấp cho nó 1 mã chuỗi ngẫu nhiên (VD: `x8K2_a9P...`) để phân biệt ai với ai. |
| **3. `Group` (Nhóm)** | **Phòng chat Zalo** | Tổng đài gom các `ConnectionId` vào từng phòng riêng (VD: phòng `WebAdmins`, phòng `Order_15`). Khi cần báo tin cho ai, chỉ cần gửi vào đúng phòng đó. |
| **4. `connection.invoke(...)`** | **Bấm nút nói lên tổng đài** | Lệnh nằm ở **Frontend** dùng để **gọi 1 hàm trên Backend** (VD: App gọi `invoke('SendGpsLocation', data)` → Backend sẽ chạy hàm `SendGpsLocation` trong `TrackingHub.cs`). |
| **5. `connection.on(...)`** | **Mở loa lắng nghe** | Lệnh nằm ở **Frontend** để đăng ký lắng nghe 1 sự kiện từ Backend gửi xuống (VD: `on('ReceiveGpsLocation', ...)` → cứ khi nào Backend bắn sự kiện này thì hàm bên trong tự động chạy). |
| **6. `IHubContext`** | **Micro cầm tay từ xa** | Khi bạn đang ở một Service xử lý REST API bình thường (không nằm trong `TrackingHub`), bạn dùng `IHubContext` để "cầm micro" nhờ `TrackingHub` phát thông báo xuống App. |

---

### 9.3. Toàn cảnh: SignalR trong đề tài của bạn đang làm những chức năng gì?

Đừng nghĩ SignalR trong đề tài chỉ làm GPS! Thực tế SignalR đang gánh **5 nhóm chức năng Real-time** trên cùng 1 Hub duy nhất (`/hubs/tracking`):

1. **Theo dõi GPS trực tiếp:** Shipper gửi tọa độ → Web Admin & Khách hàng thấy xe chạy trên bản đồ.
2. **Điều phối & Trạng thái đơn hàng:** Khách đặt đơn → App Shipper lập tức nổ Popup nhận đơn (`ReceiveNewOrderOffer`); Shipper bấm Chấp nhận / Từ chối / Giao xong → App Khách hàng tự chuyển trạng thái và bật hộp thoại đánh giá sao (`ReceiveOrderCompleted`).
3. **Chat 2 chiều Khách hàng ↔ Tài xế:** Nhắn tin qua lại ngay lập tức trong màn hình đơn hàng (`ReceiveChatMessage`).
4. **Kết bạn giữa các Shipper:** Gửi lời mời kết bạn / Chấp nhận kết bạn hiện thông báo ngay (`ReceiveFriendRequest`, `FriendRequestAccepted`).
5. **Chia sẻ & Chuyển giao đơn giữa các Shipper:** Shipper A bắn đơn nhờ Shipper B giao hộ → App Shipper B nổ Popup chia sẻ đơn (`ReceiveOrderShare`, `OrderTransferred`...).

**5 loại "Phòng" (Groups) được thiết kế trong hệ thống:**
* `WebAdmins` → Chứa tất cả quản trị viên đang mở Web.
* `Shipper_{shipperId}` → Phòng riêng của từng Shipper (nhận đơn mới, kết bạn, chia sẻ đơn).
* `Customer_{customerId}` → Phòng riêng của từng Khách hàng (nhận báo đơn được duyệt/hoàn thành).
* `Order_{orderId}` → Phòng chung của 1 đơn hàng (Khách + Shipper cùng vào để Chat và nhận đổi trạng thái).
* `TrackShipper_{shipperId}` → Phòng theo dõi GPS của 1 Shipper (Khách hàng nào đang được Shipper đó giao đơn mới vào phòng này).

---

## 10. Giải thích TỪNG DÒNG CODE SignalR ở Backend (ASP.NET Core)

### 10.1. File 1: `Be/src/Delivery_API/Delivery_API/Program.cs` (Cấu hình khởi động)

```csharp
// Dòng 15: Đăng ký thư viện SignalR vào hệ thống Dependency Injection của ASP.NET Core.
// Không có dòng này thì server không biết SignalR là gì.
builder.Services.AddSignalR();

// Dòng 45-54: Cấu hình CORS (Cho phép các nguồn bên ngoài gọi vào Backend)
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.SetIsOriginAllowed(_ => true) // Cho phép mọi địa chỉ (Web port 5173, Mobile...) kết nối
               .AllowAnyHeader()             // Cho phép mọi HTTP Header (như Authorization JWT)
               .AllowAnyMethod()             // Cho phép mọi phương thức GET, POST, PUT, DELETE
               .AllowCredentials();          // CỰC KỲ QUAN TRỌNG: Bắt buộc phải có dòng này thì WebSocket SignalR mới bắt tay (handshake) được!
    });
});

// Dòng 72: Kích hoạt chính sách CORS vừa khai báo ở trên (phải đặt trước MapHub)
app.UseCors("AllowAll");

// Dòng 80: Mở "cổng tổng đài" tại đường dẫn "/hubs/tracking" và gắn nó với class TrackingHub.
// Từ giờ mọi Frontend chỉ cần trỏ vào "http://localhost:5122/hubs/tracking" là kết nối được!
app.MapHub<TrackingHub>("/hubs/tracking");
```

---

### 10.2. File 2: `Be/src/Delivery_API/Delivery_Application/Interfaces/ITrackingHubClient.cs` ("Bản hợp đồng" tên sự kiện)

Tại sao lại tạo file `interface ITrackingHubClient` này?
* Bình thường trong SignalR, muốn gửi tin xuống Client bạn phải gõ chuỗi tay: `Clients.Group("WebAdmins").SendAsync("ReceiveGpsLocation", location)`. Nếu bạn lỡ gõ sai 1 chữ (VD: `"RecieveGpsLocation"`), code vẫn biên dịch chạy bình thường nhưng FE sẽ không nhận được gì!
* Khi định nghĩa `ITrackingHubClient`, C# ép chặt (Strongly-typed): tên sự kiện phải viết đúng như tên hàm trong interface, sai 1 chữ là báo lỗi đỏ ngay lúc viết code!

```csharp
namespace Delivery_Application.Interfaces
{
    // Danh sách TẤT CẢ các sự kiện mà Backend có thể "phát loa" xuống Frontend
    public interface ITrackingHubClient
    {
        // 1. Gửi tọa độ GPS mới nhất xuống Web Admin & App Khách hàng
        Task ReceiveGpsLocation(GpsLocationDto location);

        // 2. Gửi thông báo trạng thái đơn hàng thay đổi (Accepted, Rejected, Delivered...)
        Task ReceiveOrderStatusChanged(int orderId, string newStatus, string message);

        // 3. Bắn Popup có đơn hàng mới xuống App Shipper
        Task ReceiveNewOrderOffer(OrderOfferNotificationDto offer);

        // 4. Bắn tin nhắn Chat mới tới người còn lại trong phòng đơn hàng
        Task ReceiveChatMessage(ChatMessageDto chatMessage);

        // 5. Báo đơn hàng đã giao xong để App Khách hàng tự mở Popup đánh giá 1-5 sao
        Task ReceiveOrderCompleted(OrderCompletedNotificationDto completedInfo);

        // 6. Các sự kiện Kết bạn giữa các Shipper
        Task ReceiveFriendRequest(ShipperFriendRequestDto request);
        Task FriendRequestAccepted(ShipperFriendDto acceptedFriend);

        // 7. Các sự kiện Chia sẻ đơn hàng & Chuyển giao đơn giữa các Shipper
        Task ReceiveOrderShare(OrderShareItemDto share);
        Task OrderShareAccepted(OrderShareItemDto share);
        Task OrderShareRejected(OrderShareItemDto share);
        Task OrderShareExpired(OrderShareItemDto share);
        Task OrderTransferred(OrderTransferredNotificationDto transfer);
        Task OrderAssignmentFailed(OrderAssignmentFailedNotificationDto failure);

        // 8. Thông báo chung (tiêu đề + nội dung)
        Task ReceiveNotification(string title, string message);
    }
}
```

---

### 10.3. File 3: `Be/src/Delivery_API/Delivery_Infrastructure/Hubs/TrackingHub.cs` (Trái tim của SignalR — Giải thích từng dòng!)

```csharp
// Dòng 10: Khai báo class TrackingHub kế thừa từ Hub<ITrackingHubClient>.
// Nhờ kế thừa Hub<ITrackingHubClient>, thuộc tính "Clients" bên trong sẽ gợi ý sẵn các hàm trong ITrackingHubClient.
public class TrackingHub : Hub<ITrackingHubClient>
{
    // Dòng 12-14: Khai báo các dịch vụ cần dùng (Repository để lưu DB, Logger để in log console)
    private readonly IShipperRepository _shipperRepository;
    private readonly ILogger<TrackingHub> _logger;
    public const string ADMIN_GROUP = "WebAdmins"; // Đặt hằng số tên phòng Admin để tránh gõ sai chính tả

    // Dòng 16-20: Constructor (Hàm khởi tạo) - ASP.NET Core tự động tiêm (Dependency Injection) Repository và Logger vào đây
    public TrackingHub(IShipperRepository shipperRepository, ILogger<TrackingHub> logger)
    {
        _shipperRepository = shipperRepository;
        _logger = logger;
    }

    // Dòng 22-26: Hàm tự động chạy mỗi khi có 1 thiết bị (Web/Mobile) vừa kết nối thành công vào Hub
    public override async Task OnConnectedAsync()
    {
        // Context.ConnectionId là mã định danh duy nhất của thiết bị vừa kết nối
        _logger.LogInformation("Client kết nối thành công! ConnectionId: {ConnectionId}", Context.ConnectionId);
        await base.OnConnectedAsync();
    }

    // Dòng 28-32: Hàm tự động chạy khi thiết bị tắt app, đóng tab web, hoặc rớt mạng
    // (Lưu ý: SignalR tự động xóa ConnectionId đó khỏi tất cả các Group khi nó ngắt kết nối)
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _logger.LogWarning("Client ngắt kết nối! ConnectionId: {ConnectionId}", Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }

    // Dòng 35-38: Web Admin gọi hàm này (invoke('JoinAdminGroup')) để bước vào phòng "WebAdmins"
    public async Task JoinAdminGroup()
    {
        // Groups.AddToGroupAsync(mã_thiết_bị, tên_phòng)
        await Groups.AddToGroupAsync(Context.ConnectionId, ADMIN_GROUP);
    }

    // Dòng 41-45: App Shipper sau khi đăng nhập sẽ gọi hàm này với shipperId của mình
    // Ví dụ Shipper ID = 1 -> được đưa vào phòng "Shipper_1" để chờ nhận Popup đơn hàng mới
    public async Task JoinShipperGroup(int shipperId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"Shipper_{shipperId}");
        _logger.LogInformation("Shipper {ShipperId} đã tham gia nhóm nhận đơn Real-time.", shipperId);
    }

    // Dòng 48-52: App Khách hàng đăng nhập xong sẽ vào phòng "Customer_{customerId}"
    public async Task JoinCustomerGroup(int customerId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"Customer_{customerId}");
        _logger.LogInformation("Customer {CustomerId} đã tham gia nhóm thông báo Real-time.", customerId);
    }

    // Dòng 55-58: Khi mở chi tiết/chat của đơn hàng số 10, cả Khách & Shipper cùng gọi hàm này vào phòng "Order_10"
    public async Task JoinOrderTrackingGroup(int orderId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"Order_{orderId}");
    }

    // Dòng 61-64: Khi Khách hàng theo dõi bản đồ đơn đang do Shipper #1 giao, Khách gọi hàm này vào phòng "TrackShipper_1"
    public async Task JoinShipperTrackingGroup(int shipperId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"TrackShipper_{shipperId}");
    }

    // Dòng 67-94: HÀM QUAN TRỌNG NHẤT - App Shipper gọi liên tục (invoke('SendGpsLocation', dto)) để báo vị trí
    public async Task SendGpsLocation(GpsLocationDto location)
    {
        try
        {
            // Bước 1 (Dòng 71-74): Cập nhật tọa độ mới nhất vào bảng ShipperProfiles (ghi đè vị trí cũ)
            await _shipperRepository.UpdateLocationAsync(
                location.ShipperId,
                location.Latitude,
                location.Longitude);

            // Bước 2 (Dòng 76-83): Tạo 1 dòng lịch sử mới và thêm vào bảng GpsHistory (không ghi đè, lưu lại vết đi)
            var gpsHistory = new GpsHistory
            {
                ShipperId = location.ShipperId,
                Latitude = location.Latitude,
                Longitude = location.Longitude,
                RecordedAt = DateTime.UtcNow // Lưu giờ chuẩn quốc tế UTC
            };
            await _shipperRepository.AddGpsHistoryAsync(gpsHistory);

            // Bước 3 (Dòng 84): Ra lệnh cho Entity Framework thực thi cả 2 lệnh UPDATE + INSERT xuống SQL Server
            await _shipperRepository.SaveChangesAsync();

            // Bước 4 (Dòng 87-88): PHÁT LOA REAL-TIME!
            // Phát cho tất cả Web Admin đang mở bản đồ giám sát:
            await Clients.Group(ADMIN_GROUP).ReceiveGpsLocation(location);
            // Phát cho đúng Khách hàng đang theo dõi Shipper này:
            await Clients.Group($"TrackShipper_{location.ShipperId}").ReceiveGpsLocation(location);
        }
        catch (Exception ex)
        {
            // Nếu có lỗi DB/mạng thì ghi log chứ không làm sập kết nối Hub
            _logger.LogError(ex, "Lỗi khi xử lý vị trí GPS của Shipper ID: {ShipperId}", location.ShipperId);
        }
    }

    // Dòng 97-104: Hàm cho phép Client chủ động báo đổi trạng thái đơn hàng
    public async Task NotifyOrderStatusChanged(int orderId, string newStatus)
    {
        string groupName = $"Order_{orderId}";
        string message = $"Đơn hàng #{orderId} đã chuyển sang trạng thái: {newStatus}";

        // Phát cho người trong phòng đơn hàng VÀ phát cho Web Admin
        await Clients.Group(groupName).ReceiveOrderStatusChanged(orderId, newStatus, message);
        await Clients.Group(ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, newStatus, message);
    }
}
```

---

### 10.4. File 4: `SignalROrderNotificationService.cs` (Cách bắn SignalR từ REST API bằng `IHubContext`)

**Câu hỏi thường gặp:** *"Khi Khách hàng bấm nút Đặt đơn hoặc Gửi tin nhắn Chat, App gọi REST API (HTTP POST) vào Controller, chứ không gọi trực tiếp `TrackingHub`. Vậy làm sao Backend bắn được thông báo Real-time xuống App Shipper?"*

**Câu trả lời:** Nhờ `IHubContext<TrackingHub, ITrackingHubClient>` trong file `Be/.../Services/SignalROrderNotificationService.cs`!

```csharp
public class SignalROrderNotificationService : IOrderNotificationService
{
    // Dòng 10: IHubContext là "chiếc micro từ xa" để các Service bên ngoài có thể gọi vào TrackingHub
    private readonly IHubContext<TrackingHub, ITrackingHubClient> _hubContext;

    public SignalROrderNotificationService(IHubContext<TrackingHub, ITrackingHubClient> hubContext)
    {
        _hubContext = hubContext;
    }

    // Dòng 17-22: Khi Khách chọn tài xế -> Bắn Popup đơn mới vào đúng phòng "Shipper_{shipperId}" và báo Web Admin
    public async Task NotifyOrderOfferedAsync(int shipperId, OrderOfferNotificationDto offer, string adminMessage)
    {
        await _hubContext.Clients.Group($"Shipper_{shipperId}").ReceiveNewOrderOffer(offer);
        await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP)
            .ReceiveOrderStatusChanged(offer.OrderId, "Offered", adminMessage);
    }

    // Dòng 24-29: Khi Shipper bấm Chấp nhận đơn -> Báo cho Khách hàng, phòng Đơn hàng, và Web Admin
    public async Task NotifyOrderAcceptedAsync(int orderId, int customerId, string message)
    {
        await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderStatusChanged(orderId, "Accepted", message);
        await _hubContext.Clients.Group($"Order_{orderId}").ReceiveOrderStatusChanged(orderId, "Accepted", message);
        await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, "Accepted", message);
    }

    // Dòng 31-35: Khi Shipper bấm Từ chối -> Báo Khách hàng để App Khách tự tìm tài xế khác
    public async Task NotifyOrderRejectedAsync(int orderId, int customerId, string message)
    {
        await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderStatusChanged(orderId, "Rejected", message);
        await _hubContext.Clients.Group($"Order_{orderId}").ReceiveOrderStatusChanged(orderId, "Rejected", message);
    }

    // Dòng 37-43: Khi Shipper bấm Kết thúc chuyến -> Bắn sự kiện ReceiveOrderCompleted để App Khách bật hộp thoại đánh giá sao
    public async Task NotifyOrderCompletedAsync(int orderId, int customerId, OrderCompletedNotificationDto completedInfo, string statusMessage)
    {
        await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderCompleted(completedInfo);
        await _hubContext.Clients.Group($"Order_{orderId}").ReceiveOrderCompleted(completedInfo);
        await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderStatusChanged(orderId, "Delivered", statusMessage);
        await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, "Delivered", statusMessage);
    }

    // Dòng 45-48: Khi có tin nhắn Chat mới -> Bắn vào phòng "Order_{orderId}" để cả Khách & Shipper thấy ngay lập tức
    public async Task NotifyChatMessageAsync(int orderId, ChatMessageDto message)
    {
        await _hubContext.Clients.Group($"Order_{orderId}").ReceiveChatMessage(message);
    }
}
```
*(Tương tự, file `SignalRShipperRealtimeNotifier.cs` cũng dùng đúng `IHubContext<TrackingHub, ITrackingHubClient>` như vậy để bắn thông báo Kết bạn và Chia sẻ/Chuyển giao đơn vào các phòng `Shipper_{id}`, `Order_{id}` và `WebAdmins`.)*

---

## 11. Giải thích TỪNG DÒNG CODE SignalR ở Frontend (3 Ứng dụng)

### 11.1. Client 1: App Shipper (`Fe_Mobile/src/services/signalrService.ts`)

File này áp dụng **2 Design Pattern rất hay** (nói ra hội đồng sẽ cộng điểm):
1. **Singleton Pattern** (dòng 277: `export const signalrService = new SignalRService()`): Toàn bộ App Shipper chỉ dùng chung **1 kết nối WebSocket duy nhất** xuyên suốt các màn hình, không tạo nhiều kết nối gây tốn pin/RAM.
2. **Observer Pattern (Pub/Sub nội bộ)**: Dùng các mảng `listeners` (ví dụ `offerListeners`, `chatListeners`) để nhiều màn hình khác nhau cùng có thể đăng ký lắng nghe sự kiện từ SignalR.

Giải thích chi tiết từng khối dòng:

```typescript
// Dòng 1-3: Nhập thư viện @microsoft/signalr của Microsoft và đường dẫn HUB_URL ("http://localhost:5122/hubs/tracking")
import * as signalR from '@microsoft/signalr';
import { HUB_URL } from './apiClient';

class SignalRService {
  // Dòng 43-44: Lưu giữ đối tượng kết nối hiện tại và ID của Shipper đang đăng nhập
  private connection: signalR.HubConnection | null = null;
  private currentShipperId: number | null = null;

  // Dòng 46-56: Các mảng chứa danh sách "hàm chờ" (callback) mà các màn hình đăng ký lắng nghe
  private offerListeners: Array<(offer: OrderOfferNotificationDto) => void> = [];
  private chatListeners: Array<(msg: ChatMessageDto) => void> = [];
  // ... (tương tự cho friendRequestListeners, orderShareListeners...)

  // Dòng 58-140: HÀM KẾT NỐI TỚI BACKEND TRACKINGHUB
  public async connect(): Promise<boolean> {
    // Dòng 59-64: Nếu đã kết nối rồi (Connected) thì trả về true luôn, không kết nối lại gây thừa
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      return true;
    }

    // Dòng 66-75: Xây dựng cấu hình kết nối SignalR
    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, {
        skipNegotiation: false, // Cho phép bước "bắt tay thương lượng" để chọn giao thức phù hợp nhất
        transport:
          signalR.HttpTransportType.WebSockets |   // Ưu tiên số 1: WebSockets (nhanh nhất)
          signalR.HttpTransportType.LongPolling,   // Dự phòng số 2: LongPolling (nếu mạng chặn WebSocket)
      })
      .withAutomaticReconnect() // CỰC HAY: Rớt mạng sẽ tự động kết nối lại sau 0s, 2s, 10s, 30s!
      .configureLogging(signalR.LogLevel.Warning) // Chỉ in log cảnh báo/lỗi cho gọn console
      .build();

    // Dòng 77-88: Xử lý sau khi RỚT MẠNG và TỰ KẾT NỐI LẠI thành công!
    // Vì kết nối lại sẽ được cấp ConnectionId mới nên bị mất phòng cũ -> phải tự động gọi lại JoinShipperGroup!
    this.connection.onreconnected(async (connectionId) => {
      if (this.currentShipperId) {
        await this.connection?.invoke('JoinShipperGroup', this.currentShipperId);
      }
      this.reconnectedListeners.forEach((cb) => cb());
    });

    // Dòng 90-130: ĐĂNG KÝ "MỞ LOA" NGHE CÁC SỰ KIỆN TỪ BACKEND
    // Tên chuỗi 'ReceiveNewOrderOffer' PHẢI KHỚP 100% với tên hàm trong ITrackingHubClient.cs ở Backend!
    this.connection.on('ReceiveNewOrderOffer', (offer) => {
      // Khi Backend phát loa -> chạy lần lượt tất cả các màn hình đang đăng ký nghe
      this.offerListeners.forEach((cb) => cb(offer));
    });
    this.connection.on('ReceiveChatMessage', (msg) => {
      this.chatListeners.forEach((cb) => cb(msg));
    });
    // ... (tương tự cho các sự kiện kết bạn, chia sẻ đơn)

    // Dòng 132-139: Bắt đầu mở đường dây WebSocket thực sự tới Server
    try {
      await this.connection.start();
      return true;
    } catch (error) {
      return false; // Bắt lỗi để không bị crash App nếu Server đang tắt
    }
  }

  // Dòng 142-153: Hàm đưa Shipper vào phòng riêng "Shipper_{shipperId}"
  public async joinShipperGroup(shipperId: number): Promise<void> {
    this.currentShipperId = shipperId; // Lưu lại ID để dùng khi onreconnected
    const ok = await this.connect();   // Đảm bảo đã mở kết nối trước
    if (ok && this.connection) {
      // Gọi hàm JoinShipperGroup(shipperId) bên trong TrackingHub.cs ở Backend
      await this.connection.invoke('JoinShipperGroup', shipperId);
    }
  }

  // Dòng 162-167: Cách một màn hình đăng ký nghe sự kiện (và trả về hàm HỦY đăng ký!)
  public onNewOrderOffer(cb: (offer: OrderOfferNotificationDto) => void): () => void {
    this.offerListeners.push(cb); // Thêm hàm cb vào danh sách nghe
    return () => {
      // Khi màn hình đóng lại (unmount), gọi hàm trả về này để gỡ cb ra -> TRÁNH RÒ RỈ BỘ NHỚ (Memory Leak)!
      this.offerListeners = this.offerListeners.filter((l) => l !== cb);
    };
  }

  // Dòng 239-244: HÀM GỬI TỌA ĐỘ GPS LÊN BACKEND
  public async sendGpsLocation(location: GpsLocationDto): Promise<void> {
    const ok = await this.connect();
    if (ok && this.connection) {
      // Gọi thẳng hàm SendGpsLocation(GpsLocationDto) trong TrackingHub.cs ở Backend
      await this.connection.invoke('SendGpsLocation', location);
    }
  }

  // Dòng 262-267: Ngắt kết nối khi Shipper đăng xuất (Logout)
  public async disconnect(): Promise<void> {
    if (this.connection) {
      await this.connection.stop();
      this.connection = null;
    }
  }
}

// Dòng 277: Tạo đúng 1 thực thể duy nhất (Singleton) dùng chung cho toàn bộ App
export const signalrService = new SignalRService();
```

---

### 11.2. Client 2: App Khách hàng (`Fe_Mobile_Customer/src/services/signalrService.ts`)

Cấu trúc giống hệt App Shipper (Singleton + Observer), chỉ khác ở **nhóm tham gia** và **sự kiện lắng nghe** vì vai trò là Khách hàng:

```typescript
// Dòng 31-45: Khách hàng chỉ nghe đúng 4 sự kiện cần thiết:
this.connection.on('ReceiveOrderStatusChanged', (orderId, newStatus, message) => { ... }); // Đơn đổi trạng thái
this.connection.on('ReceiveGpsLocation', (loc) => { ... });                                // Xe tài xế nhích trên bản đồ
this.connection.on('ReceiveChatMessage', (msg) => { ... });                                // Tin nhắn từ tài xế
this.connection.on('ReceiveOrderCompleted', (info) => { ... });                            // Giao xong -> mở chấm sao

// Dòng 57-73: Khách hàng gọi 3 hàm vào phòng tương ứng trên TrackingHub:
joinCustomerGroup(customerId)        // -> vào phòng "Customer_{customerId}" khi vừa đăng nhập
joinOrderTrackingGroup(orderId)      // -> vào phòng "Order_{orderId}" khi mở màn hình đơn hàng / chat
joinShipperTrackingGroup(shipperId)  // -> vào phòng "TrackShipper_{shipperId}" để xem GPS tài xế đang giao
```

---

### 11.3. Client 3: Web Admin (`Fe/src/pages/LiveTrackingPage.tsx`, dòng 110–171)

Trên Web Admin (React), kết nối SignalR được viết trực tiếp bên trong `useEffect(..., [])` (chạy 1 lần khi Admin mở trang Bản đồ giám sát):

```tsx
// Dòng 110-171:
useEffect(() => {
  // Bước 1 (Dòng 111): Gọi REST API GET /api/shippers để lấy vị trí hiện tại của các xe vẽ lên bản đồ trước
  fetchInitialShippers();

  // Bước 2 (Dòng 113-122): Khởi tạo kết nối SignalR
  const hubUrl = import.meta.env.VITE_SIGNALR_HUB_URL || 'http://localhost:5122/hubs/tracking';
  const connection = new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, {
      // Đính kèm JWT token của Admin từ localStorage mỗi lần kết nối
      accessTokenFactory: () => localStorage.getItem('delivery_admin_token') || '',
    })
    .withAutomaticReconnect() // Tự động nối lại nếu rớt mạng
    .configureLogging(signalR.LogLevel.Information)
    .build();

  hubConnectionRef.current = connection; // Lưu vào ref để nút "Mô phỏng" có thể dùng lại kết nối này
  setHubStatus('Connecting');            // Đổi huy hiệu trên UI thành màu vàng "Connecting"

  // Bước 3 (Dòng 127-136): Mở kết nối -> thành công thì gọi JoinAdminGroup để vào phòng "WebAdmins"
  connection
    .start()
    .then(async () => {
      setHubStatus('Connected');                 // Đổi huy hiệu trên UI thành màu xanh "Connected"
      await connection.invoke('JoinAdminGroup'); // Báo tổng đài: "Tôi là Admin, hãy gửi GPS tất cả xe cho tôi!"
    })
    .catch((err) => {
      setHubStatus('Disconnected');              // Nếu lỗi thì báo mất kết nối
    });

  // Bước 4 (Dòng 139-165): Lắng nghe sự kiện GPS đổ về Real-time
  connection.on('ReceiveGpsLocation', (location: GpsLocation) => {
    setLastGpsEvent(location); // Hiện thanh thông báo màu xanh phía trên bản đồ

    // Cập nhật tọa độ mới của ĐÚNG shipper đó trong danh sách shippers (React sẽ tự kích hoạt vẽ lại Marker)
    setShippers((prevShippers) =>
      prevShippers.map((s) =>
        s.id === location.shipperId
          ? {
              ...s,
              currentLatitude: location.latitude,
              currentLongitude: location.longitude,
              lastLocationUpdate: location.timestamp,
              isOnline: true,
            }
          : s
      )
    );

    // Nếu Admin đang bấm xem thẻ thông tin của đúng shipper này thì cập nhật luôn tọa độ trên thẻ
    setSelectedShipper((prevSelected) =>
      prevSelected && prevSelected.id === location.shipperId
        ? { ...prevSelected, currentLatitude: location.latitude, currentLongitude: location.longitude }
        : prevSelected
    );
  });

  // Bước 5 (Dòng 167-170): Cleanup Function — Tự động chạy khi Admin chuyển sang trang khác hoặc đóng tab
  // Giúp dừng bộ đếm giả lập và ngắt kết nối WebSocket gọn gàng, không rò rỉ tài nguyên!
  return () => {
    if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
    connection.stop();
  };
}, []);
```

---

## 12. Bảng tóm tắt "Nhìn 1 lần nhớ mãi" (Cheat Sheet mang vào phòng bảo vệ)

Nếu hội đồng hỏi: *"Trong hệ thống của em, khi sự kiện X xảy ra thì SignalR chạy thế nào?"*, chỉ cần nhìn đúng hàng tương ứng trong bảng này:

| Nghiệp vụ | Ai kích hoạt? | Backend xử lý ở đâu? | Phát tới Phòng (Group) nào? | Tên sự kiện (`on`) | Ai nhận được? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Gửi vị trí GPS** | App Shipper (`invoke('SendGpsLocation')`) | `TrackingHub.SendGpsLocation` | `WebAdmins` + `TrackShipper_{id}` | `ReceiveGpsLocation` | Web Admin + Khách đặt đơn |
| **Bắn đơn mới** | Khách chọn Shipper (REST API) | `SignalROrderNotificationService.NotifyOrderOfferedAsync` | `Shipper_{id}` + `WebAdmins` | `ReceiveNewOrderOffer` | App Shipper (hiện Popup) |
| **Chấp nhận / Từ chối đơn** | Shipper bấm nút (REST API) | `SignalROrderNotificationService.NotifyOrderAccepted/Rejected` | `Customer_{id}` + `Order_{id}` + `WebAdmins` | `ReceiveOrderStatusChanged` | App Khách + Web Admin |
| **Hoàn thành đơn** | Shipper bấm Kết thúc (REST API) | `SignalROrderNotificationService.NotifyOrderCompletedAsync` | `Customer_{id}` + `Order_{id}` | `ReceiveOrderCompleted` | App Khách (mở đánh giá sao) |
| **Chat 2 chiều** | Khách hoặc Shipper gửi tin (REST API) | `SignalROrderNotificationService.NotifyChatMessageAsync` | `Order_{orderId}` | `ReceiveChatMessage` | Người còn lại trong phòng đơn |
| **Kết bạn / Chia sẻ đơn** | Shipper gửi/duyệt (REST API) | `SignalRShipperRealtimeNotifier` | `Shipper_{id}` (+ `Order_{id}`, `WebAdmins`) | `ReceiveFriendRequest`, `ReceiveOrderShare`, `OrderTransferred`... | Shipper liên quan + Web Admin |
