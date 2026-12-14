# Hướng dẫn kết nối EVE-NG Community Edition

Tài liệu này hướng dẫn chuẩn bị máy chủ **EVE-NG Community Edition (CE)**, cài đặt image Cisco IOSv / IOSvL2 và kết nối với **CCNP Lab Academy** để triển khai lab tự động, mở console trực tiếp trên trình duyệt và lấy/đẩy cấu hình.

---

## 1. Chuẩn bị EVE-NG Community Edition

- Cài đặt **EVE-NG Community Edition** trên VMware Workstation / ESXi / Proxmox hoặc máy vật lý.
- Khuyến nghị cấu hình tối thiểu cho các bài lab CCNP (4–8 thiết bị):
  - **CPU**: 4 vCPU trở lên, bắt buộc bật **Intel VT-x / EPT** hoặc **AMD-V / RVI** (Nested Virtualization).
  - **RAM**: tối thiểu 8 GB (khuyến nghị 12–16 GB).
  - **Mạng**: dùng card mạng **Bridged** hoặc **Host-Only** sao cho máy chạy ứng dụng CCNP Lab Academy có thể truy cập trực tiếp IP của EVE-NG.

---

## 2. Cài đặt image Cisco IOSv, IOSvL2 và VPCS

Các bài lab mặc định sử dụng 3 loại thiết bị:

| Loại node trong lab | Template EVE-NG | Thư mục chứa image trên EVE-NG |
|---|---|---|
| Router (`router`) | `vios` | `/opt/unetlab/addons/qemu/vios-<phiên-bản>/` |
| Switch (`switch`) | `viosl2` | `/opt/unetlab/addons/qemu/viosl2-<phiên-bản>/` |
| PC (`pc`) | `vpcs` | Có sẵn trong EVE-NG CE (không cần cài thêm) |

### Bước 1: Tạo thư mục và chép file `.qcow2`

SSH vào máy chủ EVE-NG (tài khoản `root`) và tạo thư mục đúng tiền tố quy định của EVE-NG:

```bash
# Ví dụ với Router IOSv
mkdir -p /opt/unetlab/addons/qemu/vios-adventerprisek9-m.SPA.159-3.M6

# Ví dụ với Switch IOSvL2
mkdir -p /opt/unetlab/addons/qemu/viosl2-adventerprisek9-m.SSA.high_iron_20200929
```

Chép file image tương ứng vào từng thư mục (dùng WinSCP / `scp`) và đổi tên file đĩa chính xác thành **`virtioa.qcow2`**:

```bash
# Kiểm tra cấu trúc thư mục sau khi chép
ls -l /opt/unetlab/addons/qemu/vios-adventerprisek9-m.SPA.159-3.M6/virtioa.qcow2
ls -l /opt/unetlab/addons/qemu/viosl2-adventerprisek9-m.SSA.high_iron_20200929/virtioa.qcow2
```

> **Lưu ý:**
> - Tiền tố thư mục bắt buộc là `vios-` (cho router) và `viosl2-` (cho switch).
> - Tên file đĩa bên trong bắt buộc là `virtioa.qcow2`.
> - Nếu bạn dùng image khác (ví dụ IOL hoặc CSR1000v), có thể đổi template/image trong mục **Cài đặt EVE-NG** của ứng dụng.

### Bước 2: Chạy lệnh `fixpermissions` (bắt buộc)

Sau mỗi lần thêm hoặc sửa image, **luôn chạy** lệnh sau trên EVE-NG:

```bash
/opt/unetlab/wrappers/unl_wrapper -a fixpermissions
```

---

## 3. Kết nối từ ứng dụng CCNP Lab Academy

1. Khởi động ứng dụng (`npm run dev` hoặc bản production trên cổng `3001`).
2. Mở mục **EVE-NG** trên giao diện web và nhập thông tin:
   - **URL EVE-NG**: ví dụ `http://192.168.1.100` hoặc `https://192.168.1.100` (backend tự động chấp nhận chứng chỉ HTTPS tự ký).
   - **Tài khoản**: mặc định của EVE-NG CE là `admin` / mật khẩu `eve`.
   - Tùy chọn **Ghi nhớ mật khẩu**: chỉ lưu mật khẩu vào `server/data/settings.json` khi bạn bật tùy chọn này.
3. Nhấn **Kết nối**. Khi kết nối thành công, ứng dụng hiển thị phiên bản EVE-NG và tải danh sách template/image có sẵn.
4. Kiểm tra phần **Cài đặt ánh xạ image**:
   - **Thư mục lab**: mặc định `/CCNP` (ứng dụng sẽ tự tạo thư mục nếu chưa có).
   - **Router template / image**: `vios` và chọn image `vios-...` đã cài.
   - **Switch template / image**: `viosl2` và chọn image `viosl2-...` đã cài.
   - **PC template**: `vpcs`.
5. Mở bất kỳ bài lab nào và nhấn **Deploy lên EVE-NG**:
   - Ứng dụng tự tạo file `/CCNP/<lab-id>.unl`, tạo các kết nối mạng, tạo node, nạp startup-config và bật nguồn (Start) các node.
   - Bạn có thể mở **Console** trực tiếp trên trình duyệt, lấy `show running-config` để chấm điểm, hoặc đẩy cấu hình mẫu xuống thiết bị.

---

## 4. Tường lửa (Firewall) và các cổng mạng cần mở

Backend kết nối tới EVE-NG qua 2 nhóm cổng TCP:

| Dịch vụ | Giao thức / Cổng | Mục đích |
|---|---|---|
| EVE-NG Web / REST API | TCP `80` (HTTP) hoặc `443` (HTTPS) | Đăng nhập, quản lý lab, node, startup-config |
| Node Telnet Console | TCP `32768` – `65535` | Bridge WebSocket ↔ Telnet, lấy `show running-config`, đẩy cấu hình |

- **Trên EVE-NG**: mặc định không bật tường lửa chặn cổng `32768+`, nhưng nếu bạn bật `ufw`/`iptables`, hãy mở dải `32768:65535/tcp` từ máy chạy ứng dụng.
- **Trên Windows / Firewall nội bộ**: cho phép Node.js kết nối ra ngoài tới IP EVE-NG trên cổng `80`/`443` và `32768–65535`.
- **Chế độ mạng VMware**: nếu dùng NAT, có thể gặp lỗi không truy cập được cổng telnet `32768+`; hãy chuyển VM EVE-NG sang **Bridged** hoặc thêm card **Host-Only**.

---

## 5. Xử lý sự cố thường gặp (Troubleshooting)

### Không đăng nhập được EVE-NG
- Kiểm tra trình duyệt máy bạn có mở được trang web EVE-NG tại cùng URL không.
- Đảm bảo đúng tài khoản/mật khẩu (mặc định `admin` / `eve`) và tài khoản không bị khóa.
- Lưu ý: ứng dụng đăng nhập với chế độ **Native Console** (`html5: "-1"`) để nhận địa chỉ `telnet://host:port`. Nếu bạn đang đăng nhập cùng tài khoản `admin` ở trình duyệt khác với chế độ HTML5, có thể bị đá phiên — hãy dùng tài khoản riêng hoặc đăng xuất phiên kia nếu cần.

### Không thấy image `vios` / `viosl2` hoặc lỗi thiếu image khi Deploy
- Kiểm tra lại đường dẫn `/opt/unetlab/addons/qemu/vios-.../virtioa.qcow2` và `viosl2-.../virtioa.qcow2`.
- Chạy lại:
  ```bash
  /opt/unetlab/wrappers/unl_wrapper -a fixpermissions
  ```
- Kiểm tra thử trên giao diện web của EVE-NG xem đã chọn được template `Cisco vIOS Router` / `Cisco vIOS Switch` chưa.

### Node không khởi động được hoặc tự tắt ngay
- Kiểm tra đã bật **Virtualize Intel VT-x/EPT or AMD-V/RVI** trong cấu hình CPU của máy ảo EVE-NG.
- Kiểm tra dung lượng RAM trống trên EVE-NG (`free -h`). Mỗi node `vios` cần ~512 MB RAM, mỗi node `viosl2` cần ~768 MB RAM.

### Mở Console báo lỗi hoặc màn hình đen
- Kiểm tra trạng thái node đã là **Running** (`status = 2`) chưa.
- Nhấn **Enter** vài lần trong cửa sổ console — thiết bị IOSv vừa boot xong thường chờ phím `RETURN`.
- Kiểm tra tường lửa có chặn cổng TCP `32768+` không (thử `Test-NetConnection <eve-ip> -Port <port>` trên PowerShell).

### Lỗi quá thời gian (timeout) khi lấy `show running-config` hoặc đẩy cấu hình
- Thiết bị Cisco IOSv / IOSvL2 mất khoảng **45–90 giây** sau khi Start để khởi động xong hoàn toàn. Hãy đợi thiết bị boot xong (mở Console thấy dấu nhắc `R1#` hoặc `R1>`) rồi bấm lấy config lại.
- Nếu thiết bị có đặt mật khẩu `enable secret`, hãy đảm bảo startup-config không yêu cầu mật khẩu enable hoặc mở Console gõ `enable` trước.
