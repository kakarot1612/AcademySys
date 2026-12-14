# CCNP & Security+ Lab Academy (ENCOR 350-401, ENARSI 300-410 & CompTIA Security+ SY0-701)

Ứng dụng web tự học **CCNP Enterprise** và **CompTIA Security+** theo đúng blueprint chính thức (**ENCOR 350-401**, **ENARSI 300-410** và **Security+ SY0-701**), tích hợp:

- **33 chủ đề lý thuyết chuyên sâu** (13 ENCOR + 10 ENARSI + 10 Security+) bằng tiếng Việt (giữ nguyên thuật ngữ & câu lệnh), bảng tóm tắt lệnh/công cụ và **330+ câu hỏi trắc nghiệm** có giải thích chi tiết.
- **17 bài Lab thực chiến** (6 ENCOR + 6 ENARSI + 5 Security+, cả dạng dựng cấu hình *Build* và xử lý sự cố *Troubleshooting*).
- **Trình giả lập Cisco IOS CLI ngay trên trình duyệt**: hỗ trợ Tab completion, `?` inline help, lịch sử lệnh, `show`/`ping`/`traceroute`, và **chấm điểm tự động từng nhiệm vụ** (OSPF, EIGRP, BGP, Redistribution, Route-Map/Prefix-List, VRF-Lite, VLAN/Trunk/STP/EtherChannel, HSRP, ACL, NAT).
- **Tích hợp EVE-NG Community**: tự động dựng file lab `.unl` từ topology, nối link, nạp sẵn `startup-config`, bật/tắt node, mở **Web Console (xterm.js + WebSocket Telnet)** ngay trên trình duyệt và kéo `running-config` từ EVE-NG về chấm điểm.

## Yêu cầu hệ thống

- Node.js 20+ (đã kiểm thử trên Node.js 24)
- (Tùy chọn) Máy chủ **EVE-NG Community Edition** đã cài image `vios` và `viosl2`

## Cài đặt & Chạy ứng dụng

```powershell
# 1. Cài dependencies (từ thư mục gốc)
npm install

# 2. Chạy chế độ phát triển (Backend :3001 + Frontend Vite :5173)
npm run dev
```

Mở trình duyệt tại: **http://localhost:5173**

### Build production (chạy chỉ 1 server Express :3001)

```powershell
npm run build
npm start
```

Mở trình duyệt tại: **http://localhost:3001**

## Chạy kiểm thử tự động

```powershell
# Kiểm thử toàn bộ 12 bài lab với Cisco IOS Simulator
npm test

# Kiểm thử end-to-end backend EVE-NG bridge bằng Mock EVE-NG server
node server/scripts/verify-e2e.js
```

## Kết nối với EVE-NG Community

1. Mở trang **Kết nối EVE-NG** trong ứng dụng.
2. Nhập URL EVE-NG (vd: `http://192.168.1.100`), tài khoản `admin` / mật khẩu `eve`.
3. Chọn image `vios` (Router) và `viosl2` (Switch) rồi bấm **Lưu cấu hình Image**.
4. Mở bất kỳ bài Lab nào trong **Phòng Lab thực chiến** và bấm **Đẩy Lab sang EVE-NG**.

Xem hướng dẫn cài image & cấu hình tường lửa chi tiết tại [docs/EVE-NG.md](docs/EVE-NG.md).
