export default {
  id: 'encor-wireless',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'Wireless: RF, AP Modes, WLC, CAPWAP, Roaming & Security',
  summary: 'Nguyên lý sóng RF, các chế độ AP, mô hình triển khai WLC, hầm CAPWAP, quy trình AP Join, Roaming L2/L3 và bảo mật WPA2/WPA3/802.1X.',
  order: 9,
  sections: [
    {
      heading: 'Nguyên lý RF (RF Fundamentals) và Kênh tần số',
      body: `Mạng Wi-Fi (IEEE 802.11) hoạt động trên các băng tần không cần cấp phép: **2.4 GHz**, **5 GHz** và **6 GHz** (Wi-Fi 6E/7).

**Các thông số RF cốt lõi:**
- **RSSI (Received Signal Strength Indicator)**: cường độ tín hiệu thu (tính bằng **dBm**, số âm — càng gần 0 càng mạnh; ví dụ \`-55 dBm\` mạnh hơn \`-75 dBm\`; chuẩn voice thường cần ≥ \`-67 dBm\`).
- **SNR (Signal-to-Noise Ratio)**: chênh lệch giữa tín hiệu và nhiễu nền (dB). Ví dụ RSSI = \`-65 dBm\`, Noise Floor = \`-90 dBm\` → **SNR = 25 dB** (≥ 20–25 dB là tốt cho data/voice).
- **Quy tắc 3 dB và 10 dB** (thang logarit):
  - **+3 dB** = tăng gấp **2 lần** công suất; **-3 dB** = giảm còn **1/2**.
  - **+10 dB** = tăng gấp **10 lần** công suất; **-10 dB** = giảm còn **1/10**.
  - Mốc chuẩn: \`0 dBm = 1 mW\`, \`10 dBm = 10 mW\`, \`20 dBm = 100 mW\`.
- **EIRP** (Effective Isotropic Radiated Power) = Công suất phát (dBm) − Suy hao cáp (dB) + Độ lợi anten (**dBi**).

**So sánh băng tần 2.4 GHz vs 5 GHz:**
| Đặc điểm | 2.4 GHz | 5 GHz |
|---|---|---|
| Kênh không chồng lấn (20 MHz) | Chỉ **3 kênh**: **1, 6, 11** | Nhiều kênh (lên tới 25 kênh, gồm UNII-1, 2, 2e, 3) |
| Khả năng xuyên tường / tầm phủ | Tốt hơn (bước sóng dài) | Ngắn hơn, suy hao qua vật cản nhiều hơn |
| Nhiễu (Interference) | Rất cao (Bluetooth, lò vi sóng, hàng xóm) | Ít nhiễu, hỗ trợ Channel Bonding (40/80/160 MHz) |
| DFS (Dynamic Frequency Selection) | Không | Bắt buộc ở dải UNII-2 / UNII-2e để tránh radar thời tiết |

> **Lưu ý thi:** Anten **Omnidirectional** (đẳng hướng) tỏa sóng 360° theo hình bánh donut (phủ văn phòng mở); anten **Directional** (Yagi, Patch) tập trung năng lượng về một hướng (hành lang, cầu nối điểm-điểm). Anten không tạo thêm năng lượng mà chỉ **tập trung** năng lượng theo hướng.`
    },
    {
      heading: 'Kiến trúc Split-MAC, CAPWAP và Quy trình AP Join',
      body: `Trong kiến trúc **Split-MAC**, Lightweight AP (LAP) xử lý các tác vụ thời gian thực (beacon, probe, ACK, mã hóa frame) còn **WLC** xử lý quản trị, roaming, RRM (Radio Resource Management), xác thực và cấu hình.

**Hầm CAPWAP (Control and Provisioning of Wireless Access Points – RFC 5415):**
| Đường hầm | Cổng UDP | Mã hóa DTLS | Mục đích |
|---|---|---|---|
| **CAPWAP Control** | **UDP 5246** | **Bắt buộc bật** (mặc định) | Quản trị AP, cấu hình, trạng thái, RRM |
| **CAPWAP Data** | **UDP 5247** | Tắt mặc định (tùy chọn bật) | Chuyển tiếp frame dữ liệu client giữa AP và WLC |

**Quy trình AP Discovery & Join WLC (6 bước):**
1. **Boot & DHCP**: AP lấy IP, subnet mask, default gateway (và tùy chọn **DHCP Option 43** chứa IP WLC).
2. **WLC Discovery**: AP gửi CAPWAP Discovery Request theo thứ tự ưu tiên tìm WLC:
   - Broadcast trên subnet cục bộ (chỉ cùng L2).
   - Danh sách WLC đã lưu trong NVRAM (Primary / Secondary / Tertiary đã cấu hình trước).
   - **DHCP Option 43** (VCI – Vendor Class Identifier).
   - **DNS**: phân giải tên \`CISCO-CAPWAP-CONTROLLER.<local-domain>\`.
3. **Chọn WLC**: ưu tiên Primary → Secondary → Tertiary → WLC cấu hình Master → WLC ít tải nhất (least loaded).
4. **DTLS Handshake & Join**: xác thực chứng chỉ (MIC/SSC), dựng hầm CAPWAP Control.
5. **Image Download**: nếu firmware AP khác WLC, AP tải ảnh mới và reboot.
6. **Config Download & Run**: AP tải cấu hình SSID/RF và chuyển sang trạng thái **Run** (phát sóng Wi-Fi).

> **Lưu ý thi:** Nhớ kỹ cổng **UDP 5246 = Control** (DTLS bật sẵn) và **UDP 5247 = Data** (DTLS tắt sẵn). Để tìm WLC qua Layer 3, phải dùng **DHCP Option 43** hoặc **DNS (\`CISCO-CAPWAP-CONTROLLER\`)** (hoặc \`ip helper-address\` chuyển tiếp UDP 5246).`
    },
    {
      heading: 'Các chế độ AP (AP Modes) và Mô hình triển khai WLC',
      body: `**Các chế độ hoạt động của Lightweight AP (AP Modes):**
| AP Mode | Phục vụ client? | Chức năng chính |
|---|---|---|
| **Local** *(mặc định)* | **Có** | Phục vụ client bình thường, hầm toàn bộ traffic về WLC; rảnh thì quét off-channel tìm rogue/nhiễu |
| **FlexConnect** | **Có** | Dùng cho chi nhánh WAN: có thể **Local Switching** (đẩy traffic ra mạng cục bộ) và tiếp tục chạy khi mất kết nối WLC (Standalone mode) |
| **Monitor** | Không | Chỉ nghe và quét 100% thời gian (IDS/IPS, phát hiện Rogue AP, định vị thiết bị) |
| **Sniffer** | Không | Bắt gói 802.11 trên 1 kênh và đẩy về máy cài Wireshark/Omnipeek phân tích |
| **Rogue Detector** | Không | Nghe trên mạng có dây (không dùng radio) để đối chiếu MAC Rogue AP cắm vào switch |
| **Bridge / Flex+Bridge** | Có (tùy chọn) | Kết nối không dây điểm-điểm / Mesh giữa các tòa nhà |
| **SE-Connect** | Không | Chỉ dùng phân tích phổ tần (Spectrum Expert / CleanAir) |

**Các mô hình triển khai WLC (WLC Deployment Models):**
| Mô hình | Đặc điểm | Quy mô phù hợp |
|---|---|---|
| **Centralized** | WLC đặt tập trung tại Core/DC; mọi AP nối CAPWAP về (tới 6000 AP / 64k client trên Catalyst 9800) | Campus lớn, nhiều tòa nhà |
| **FlexConnect** | WLC tại HQ, AP tại chi nhánh qua WAN; hỗ trợ Local Switching & Local Auth | Nhiều chi nhánh nhỏ/vừa |
| **Embedded (Catalyst 9800-CL / Switch)** | WLC nhúng trực tiếp trên switch Catalyst 9300/9400/9500 hoặc AP (EWC) | Chi nhánh nhỏ, tối giản phần cứng |
| **Cloud (Meraki / Cloud WLC)** | Quản trị từ Cloud dashboard; control plane trên cloud, data plane luôn local | Doanh nghiệp phân tán, quản trị đơn giản |`
    },
    {
      heading: 'Wireless Roaming: Intra-Controller vs Inter-Controller (L2 & L3)',
      body: `Khi client di chuyển từ AP1 sang AP2 trong cùng một **Mobility Group**, WLC phối hợp duy trì phiên mà không rớt kết nối.

- **Intra-Controller Roaming**: AP1 và AP2 thuộc **cùng 1 WLC** → nhanh nhất, WLC chỉ cập nhật bảng ánh xạ AP.
- **Inter-Controller Roaming (L2 Roaming)**: AP1 (WLC1) → AP2 (WLC2), hai WLC dùng **cùng VLAN/subnet** cho SSID đó → WLC1 chuyển thông tin phiên (client entry) sang WLC2, client giữ nguyên IP và đi thẳng ra mạng từ WLC2.
- **Inter-Controller Roaming (L3 Roaming)**: AP1 (WLC1, VLAN 10) → AP2 (WLC2, VLAN 20) — **khác subnet**! Để client **không phải đổi IP** (tránh rớt cuộc gọi VoIP/TCP):
  - **WLC1** trở thành **Anchor Controller** (nơi giữ IP gốc của client).
  - **WLC2** trở thành **Foreign Controller** (nơi AP mới kết nối).
  - WLC2 tạo đường hầm **EoIP / CAPWAP Mobility Tunnel** đẩy toàn bộ traffic của client về **Anchor (WLC1)** để đi ra mạng (gọi là *Symmetric Mobility Tunneling*).

**Tăng tốc Roaming (Fast Roaming):**
- **802.11r (FT – Fast BSS Transition)**: rút ngắn 4-way handshake khi chuyển AP (rất quan trọng cho VoIP).
- **802.11k**: AP gửi danh sách *Neighbor Report* để client biết kênh nào có AP gần nhất.
- **802.11v**: *BSS Transition Management* — WLC gợi ý client chuyển sang AP tốt hơn.

> **Lưu ý thi:** Trong **L3 Roaming**, nhớ vai trò **Anchor = WLC ban đầu** (giữ IP/subnet gốc) và **Foreign = WLC mới** (hầm traffic về Anchor). Để roaming giữa 2 WLC, chúng phải cùng **Mobility Group Name** và có thể giao tiếp qua giao thức Mobility (UDP 16666).`
    },
    {
      heading: 'Bảo mật Wireless: WPA2, WPA3 và 802.1X / EAP',
      body: `| Chuẩn | Mã hóa | Xác thực Personal | Xác thực Enterprise | Điểm nổi bật |
|---|---|---|---|---|
| **WEP** *(lỗi thời)* | RC4 (yếu) | Static key | Không | Dễ bị crack trong vài phút |
| **WPA** *(lỗi thời)* | TKIP (RC4) | PSK | 802.1X/EAP | Bản vá tạm thời cho WEP |
| **WPA2 (802.11i)** | **AES-CCMP** | PSK | **802.1X / EAP** | Chuẩn phổ biến; dễ bị offline dictionary attack ở chế độ PSK |
| **WPA3** | **AES-GCMP-256** (Enterprise 192-bit) / CCMP | **SAE (Dragonfly)** | 802.1X/EAP | Chống offline dictionary attack, **Forward Secrecy**, bắt buộc **PMF (802.11w)** |

**Kiến trúc 802.1X (WPA2/WPA3-Enterprise):**
1. **Supplicant**: Thiết bị client (laptop, điện thoại).
2. **Authenticator**: **WLC** (cùng AP) — chặn traffic cho tới khi xác thực xong, chuyển tiếp EAP qua RADIUS.
3. **Authentication Server**: **RADIUS Server** (ví dụ **Cisco ISE**).

**Các phương thức EAP phổ biến:**
- **EAP-TLS**: Bảo mật cao nhất, yêu cầu **chứng chỉ số (certificate) ở cả Server và Client** (cần hạ tầng PKI).
- **PEAP** / **EAP-TTLS**: Chỉ cần chứng chỉ trên **Server** để dựng hầm TLS, bên trong gửi username/password (MSCHAPv2).
- **EAP-FAST**: Cisco phát triển dùng **PAC** (Protected Access Credential), không bắt buộc PKI.
- **WebAuth (Captive Portal)**: Xác thực Layer 3 qua trình duyệt (dùng cho mạng Guest, không mã hóa L2 trừ khi đi kèm OWE/WPA).

> **Lưu ý thi:** **WPA3-Personal** thay thế PSK bằng **SAE (Simultaneous Authentication of Equals)** giúp chống tấn công dò mật khẩu ngoại tuyến và bắt buộc bật **PMF (Protected Management Frames – 802.11w)** chống tấn công deauthentication.`
    }
  ],
  keyCommands: [
    { cmd: 'show ap summary', desc: 'Xem danh sách AP đã join WLC (Catalyst 9800 IOS-XE), model, trạng thái, IP' },
    { cmd: 'show ap config general <ap-name>', desc: 'Xem cấu hình chi tiết của một AP (mode, primary/secondary WLC, CAPWAP)' },
    { cmd: 'show wireless client summary', desc: 'Xem danh sách client đang kết nối, MAC, WLAN, AP, trạng thái (Run/Auth)' },
    { cmd: 'show wireless mobility summary', desc: 'Xem Mobility Group, danh sách peer WLC và trạng thái hầm Mobility' },
    { cmd: 'show wlan summary', desc: 'Xem danh sách SSID/WLAN, profile, trạng thái bật/tắt và kiểu bảo mật' },
    { cmd: 'show ap dot11 5ghz summary', desc: 'Xem trạng thái radio 5 GHz, kênh, công suất phát của các AP' },
    { cmd: 'capwap ap primary-base <wlc-name> <wlc-ip>', desc: 'Cấu hình WLC ưu tiên (Primary) trực tiếp trên CLI của AP' },
    { cmd: 'show capwap client rcb', desc: 'Kiểm tra trạng thái kết nối CAPWAP trên CLI của Lightweight AP' },
    { cmd: 'option 43 hex f104.<wlc-hex-ip>', desc: 'Cấu hình DHCP Option 43 trên IOS DHCP server để AP tìm WLC qua L3' }
  ],
  quiz: [
    { q: 'Hầm CAPWAP sử dụng hai cổng UDP nào và trạng thái mã hóa DTLS mặc định ra sao?', options: ['UDP 5246 (Control, DTLS bật) và UDP 5247 (Data, DTLS tắt)', 'UDP 5246 (Data, DTLS tắt) và UDP 5247 (Control, DTLS bật)', 'TCP 5246 (Control) và TCP 5247 (Data)', 'UDP 1812 (Control) và UDP 1813 (Data)'], answer: 0, explain: 'CAPWAP Control chạy UDP 5246 với DTLS bật mặc định; CAPWAP Data chạy UDP 5247 với DTLS tắt mặc định.' },
    { q: 'Một AP có công suất phát 10 dBm (10 mW). Nếu tăng công suất thêm 3 dB, công suất phát mới xấp xỉ bao nhiêu mW?', options: ['13 mW', '20 mW', '30 mW', '100 mW'], answer: 1, explain: 'Theo quy tắc 3 dB: tăng 3 dB đồng nghĩa với việc nhân đôi công suất (10 mW × 2 = 20 mW).' },
    { q: 'Ba kênh không chồng lấn (non-overlapping) chuẩn 20 MHz trên băng tần 2.4 GHz là gì?', options: ['1, 5, 9', '1, 6, 11', '2, 7, 12', '36, 40, 44'], answer: 1, explain: 'Trên băng tần 2.4 GHz, chỉ có 3 kênh 20 MHz không chồng lấn hoàn toàn là 1, 6 và 11.' },
    { q: 'Chế độ AP nào cho phép chi nhánh vẫn chuyển tiếp dữ liệu cục bộ (Local Switching) và phục vụ client ngay cả khi đường WAN về WLC trung tâm bị đứt?', options: ['Local Mode', 'Monitor Mode', 'FlexConnect Mode', 'Sniffer Mode'], answer: 2, explain: 'FlexConnect cho phép AP chuyển sang Standalone mode khi mất kết nối WAN về WLC và đẩy lưu lượng cục bộ.' },
    { q: 'Trong quy trình Inter-Controller Layer 3 Roaming, khi client di chuyển từ WLC1 (VLAN 10) sang WLC2 (VLAN 20), vai trò của WLC1 và WLC2 lần lượt là gì?', options: ['WLC1 = Foreign, WLC2 = Anchor', 'WLC1 = Anchor, WLC2 = Foreign', 'Cả hai đều là Anchor', 'WLC2 cấp ngay IP mới thuộc VLAN 20 cho client'], answer: 1, explain: 'WLC ban đầu (WLC1) là Anchor Controller giữ IP gốc của client; WLC mới (WLC2) là Foreign Controller tạo đường hầm đẩy traffic về Anchor.' },
    { q: 'Hai phương pháp nào giúp Lightweight AP khám phá được địa chỉ IP của WLC nằm ở một subnet Layer 3 khác? (Chọn 2)', options: ['Layer 2 Broadcast', 'DHCP Option 43', 'Bản ghi DNS CISCO-CAPWAP-CONTROLLER', 'ARP Request'], answer: [1, 2], explain: 'Broadcast và ARP chỉ hoạt động trong cùng L2 subnet. Qua L3 cần dùng DHCP Option 43 hoặc DNS (CISCO-CAPWAP-CONTROLLER).' },
    { q: 'Hai cải tiến bảo mật cốt lõi của WPA3-Personal so với WPA2-Personal là gì? (Chọn 2)', options: ['Dùng SAE (Simultaneous Authentication of Equals) chống tấn công từ điển ngoại tuyến', 'Bắt buộc Protected Management Frames (PMF – 802.11w)', 'Dùng mã hóa TKIP thay vì AES', 'Không cần mật khẩu khi kết nối'], answer: [0, 1], explain: 'WPA3-Personal thay PSK bằng SAE (Dragonfly) cung cấp Forward Secrecy và bắt buộc bật PMF (802.11w).' },
    { q: 'Trong kiến trúc xác thực 802.1X trên mạng Wi-Fi tập trung, thiết bị nào đóng vai trò Supplicant, Authenticator và Authentication Server?', options: ['Client / WLC / RADIUS Server (ISE)', 'WLC / Client / Active Directory', 'AP / Switch / DHCP Server', 'RADIUS Server / WLC / Client'], answer: 0, explain: 'Client là Supplicant, WLC (cùng AP) là Authenticator, và RADIUS Server (như Cisco ISE) là Authentication Server.' },
    { q: 'Một client đo được RSSI = -62 dBm trong môi trường có nhiễu nền (Noise Floor) = -92 dBm. Giá trị SNR là bao nhiêu?', options: ['-30 dB', '30 dB', '154 dB', '-154 dB'], answer: 1, explain: 'SNR = RSSI − Noise Floor = (-62) − (-92) = 30 dB (chất lượng tín hiệu rất tốt).' },
    { q: 'Chế độ AP nào KHÔNG phục vụ client mà dành 100% thời gian quét các kênh radio để phát hiện Rogue AP và tấn công IDS/IPS?', options: ['Local', 'Monitor', 'FlexConnect', 'Bridge'], answer: 1, explain: 'Monitor Mode tắt chức năng phục vụ client để chuyên quét radio liên tục phục vụ wIPS và phát hiện Rogue AP.' }
  ]
};
