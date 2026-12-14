export default {
  id: 'encor-security',
  exam: 'ENCOR',
  domain: 'Security',
  title: 'Security: AAA, Device Access, ACL, CoPP & Threat Defense',
  summary: 'Kiến trúc AAA (RADIUS/TACACS+), bảo vệ truy cập thiết bị (SSH/VTY), ACL, Control Plane Policing (CoPP), bảo mật Wireless và phòng thủ mối đe dọa (NGFW, ISE, TrustSec, MACsec).',
  order: 12,
  sections: [
    {
      heading: 'AAA và So sánh TACACS+ vs RADIUS',
      body: `**AAA** gồm 3 trụ cột:
- **Authentication**: Xác thực danh tính (*Bạn là ai?*).
- **Authorization**: Phân quyền truy cập và lệnh được phép chạy (*Bạn được làm gì?*).
- **Accounting**: Ghi nhật ký toàn bộ hành động (*Bạn đã làm gì và khi nào?*).

**So sánh TACACS+ và RADIUS (cực kỳ hay thi):**
| Tiêu chí | TACACS+ | RADIUS |
|---|---|---|
| Chuẩn | Cisco (RFC 8907) | Chuẩn mở IETF (RFC 2865/2866) |
| Giao thức & Port | **TCP port 49** | **UDP 1812/1813** (cũ: 1645/1646) |
| Mã hóa gói tin | Mã hóa **TOÀN BỘ payload** (trừ header) | Chỉ mã hóa **trường Password** |
| Kiến trúc AAA | **Tách rời** Authentication, Authorization, Accounting | **Gộp chung** Authentication và Authorization |
| Phân quyền lệnh (Command Authorization) | **Có** (kiểm soát chi tiết từng lệnh CLI) | Không hỗ trợ tốt |
| Ứng dụng tiêu biểu | **Quản trị thiết bị mạng** (Device Admin – SSH/CLI) | **Truy cập mạng người dùng** (802.1X, Wi-Fi, VPN) |

\`\`\`
aaa new-model
tacacs server ISE1
 address ipv4 10.10.10.100
 key StrongTacacsKey
!
aaa group server tacacs+ TAC_GRP
 server name ISE1
!
aaa authentication login default group TAC_GRP local
aaa authorization exec default group TAC_GRP local
aaa authorization commands 15 default group TAC_GRP local
aaa accounting exec default start-stop group TAC_GRP
\`\`\`

> **Lưu ý thi:** Luôn thêm phương thức dự phòng **\`local\`** ở cuối chuỗi AAA (chỉ kích hoạt khi server TACACS+/RADIUS **không phản hồi / unreachable**, KHÔNG kích hoạt khi người dùng gõ sai mật khẩu!).`
    },
    {
      heading: 'Bảo vệ truy cập thiết bị (Device Access Control: Local, VTY, SSH)',
      body: `**Nguyên tắc bảo vệ Management Plane:**
- Tắt Telnet (truyền clear-text), chỉ cho phép **SSHv2** (\`transport input ssh\`).
- Mã hóa mật khẩu lưu trong config bằng \`enable secret\` (SHA-256/MD5/scrypt) và \`username ... algorithm-type scrypt secret ...\`.
- Giới hạn IP nguồn được phép SSH vào line VTY bằng **\`access-class <acl> in\`**.
- Giới hạn thời gian chờ rảnh (\`exec-timeout\`) và bật \`login block-for\` chống brute-force.

\`\`\`
hostname R1
ip domain name corp.local
crypto key generate rsa modulus 2048
ip ssh version 2
ip ssh time-out 60
ip ssh authentication-retries 3
!
username netadmin privilege 15 algorithm-type scrypt secret C1sc0#Sec!
!
ip access-list standard MGMT_ACL
 permit 10.10.10.0 0.0.0.255
!
line vty 0 15
 access-class MGMT_ACL in
 transport input ssh
 exec-timeout 5 0
 login authentication default
!
! Chống brute-force đăng nhập
login block-for 120 attempts 3 within 60
\`\`\`

- **RBAC (Role-Based Access Control)** trên IOS: chia quyền theo Privilege Levels (0–15) hoặc chi tiết hơn bằng **Parser Views** (\`parser view <name>\` — cần bật \`aaa new-model\`).

> **Lưu ý thi:** Để bật SSHv2 trên IOS, bắt buộc phải có **hostname** (khác mặc định \`Router\`), **ip domain name**, và cặp khóa RSA tối thiểu **768 bit** (khuyên dùng **2048 bit**).`
    },
    {
      heading: 'ACL (Standard, Extended, Time-based) và Control Plane Policing (CoPP)',
      body: `**Access Control Lists (ACL):**
- **Standard ACL** (1–99, 1300–1999): chỉ lọc theo **Source IP** → đặt **gần đích (destination)** nhất.
- **Extended ACL** (100–199, 2000–2699): lọc theo Protocol, Source/Dest IP, Source/Dest Port, TCP flags (\`established\`) → đặt **gần nguồn (source)** nhất.
- **Time-based ACL**: gắn \`time-range\` vào dòng \`permit/deny\` (yêu cầu đồng bộ NTP chính xác).
- Cuối mọi ACL luôn có dòng ẩn **\`implicit deny any\`**.

**Control Plane Policing (CoPP):**
- **Control Plane** là CPU của router/switch xử lý gói tin gửi **tới chính thiết bị** (OSPF, BGP, SSH, SNMP, ICMP, ARP...). Nếu bị tấn công DoS/flood vào CPU, toàn bộ mạng sẽ sập.
- **CoPP** dùng **MQC (Modular QoS CLI)** áp lên \`control-plane\` để **rate-limit (police)** từng loại lưu lượng đi vào CPU mà vẫn cho phép giao thức định tuyến quan trọng hoạt động bình thường.

**3 bước cấu hình CoPP (MQC):**
1. **\`class-map\`**: phân loại lưu lượng (dùng ACL matching BGP, OSPF, SSH, ICMP...).
2. **\`policy-map\`**: gán hành động \`police <bps> conform-action transmit exceed-action drop\`.
3. **\`service-policy input\`** áp vào **\`control-plane\`**.

\`\`\`
ip access-list extended ACL_ICMP
 permit icmp any any
!
class-map match-all CM_ICMP
 match access-group name ACL_ICMP
!
policy-map PM_COPP
 class CM_ICMP
  police 8000 conform-action transmit exceed-action drop
 class class-default
  police 64000 conform-action transmit exceed-action drop
!
control-plane
 service-policy input PM_COPP
\`\`\`

> **Lưu ý thi:** Trong CoPP, lưu lượng **transit** (chuyển tiếp qua router từ cổng này sang cổng khác) **KHÔNG** bị ảnh hưởng bởi CoPP; CoPP chỉ kiểm soát lưu lượng **đi vào/ra CPU** của thiết bị.`
    },
    {
      heading: 'Kiến trúc phòng thủ mối đe dọa: NGFW, ISE, TrustSec & MACsec',
      body: `**1. Next-Generation Firewall (NGFW – Cisco Secure Firewall / FTD) & NGIPS:**
- Không chỉ lọc IP/Port (Stateful Firewall truyền thống), NGFW cung cấp: **Application Visibility and Control (AVC)** (nhận diện ứng dụng tầng 7), tích hợp **IPS** (Snort), **URL Filtering**, **AMP / Secure Malware Analytics** (phát hiện mã độc) và **TLS Decryption**.

**2. Cisco ISE (Identity Services Engine):**
- Nền tảng **NAC (Network Access Control)** tập trung chạy RADIUS/TACACS+:
  - **802.1X** và **MAB (MAC Authentication Bypass)** cho thiết bị không hỗ trợ 802.1X (máy in, camera IP).
  - **Profiling**: tự nhận diện loại thiết bị (DHCP, HTTP, CDP, RADIUS).
  - **Posture Assessment**: kiểm tra tuân thủ bảo mật (antivirus, bản vá OS) trước khi cấp quyền.
  - **CoA (Change of Authorization – UDP 3799)**: đổi quyền truy cập động theo thời gian thực (ví dụ cô lập thiết bị vừa bị nhiễm mã độc).

**3. Cisco TrustSec (Software-Defined Segmentation):**
- Phân đoạn mạng **không phụ thuộc vào IP hay VLAN** bằng cách gán **SGT (Security Group Tag – 16-bit)** khi thiết bị xác thực với ISE.
- Thực thi chính sách bằng **SGACL (Security Group ACL)** dựa trên ma trận \`Source SGT → Destination SGT\`.
- Lan truyền SGT trong mạng bằng **Inline Tagging** (CMD header trên frame Ethernet) hoặc giao thức **SXP (SGT Exchange Protocol)** qua TCP 64999 cho các thiết bị không hỗ trợ inline tagging.

**4. MACsec (IEEE 802.1AE):**
- Mã hóa **hop-by-hop ở Layer 2** (chống nghe lén vật lý trên cáp quang/đồng giữa Switch–Switch hoặc Switch–Host), dùng **GCM-AES-128/256**, tốc độ line-rate không giảm hiệu năng.
- **MKA (MACsec Key Agreement – 802.1X-2010)** chịu trách nhiệm trao đổi khóa phiên giữa hai đầu link.

**5. Các tính năng bảo mật Endpoint & Wireless bổ sung:**
- **Cisco Umbrella**: bảo mật ở lớp **DNS** và Secure Web Gateway (chặn tên miền độc hại trước khi thiết lập kết nối IP).
- **Cisco Secure Network Analytics (Stealthwatch)**: phân tích NetFlow/telemetry để phát hiện hành vi bất thường và tấn công bên trong mạng (kể cả lưu lượng đã mã hóa – **ETA**).
- **Wireless Security**: Rogue AP Detection & Containment, wIPS, MFP (Management Frame Protection), WPA3-Enterprise + 802.1X.`
    }
  ],
  keyCommands: [
    { cmd: 'aaa new-model', desc: 'Kích hoạt hệ thống AAA trên thiết bị Cisco IOS' },
    { cmd: 'aaa authentication login default group <grp> local', desc: 'Xác thực đăng nhập qua TACACS+/RADIUS, dự phòng bằng local' },
    { cmd: 'crypto key generate rsa modulus 2048', desc: 'Tạo cặp khóa RSA 2048-bit để bật SSHv2' },
    { cmd: 'access-class <acl> in', desc: 'Áp ACL giới hạn IP quản trị trên line VTY' },
    { cmd: 'show access-lists', desc: 'Xem các dòng ACL và bộ đếm số gói tin khớp (match counters)' },
    { cmd: 'control-plane / service-policy input <pm>', desc: 'Áp chính sách Control Plane Policing (CoPP) bảo vệ CPU' },
    { cmd: 'show policy-map control-plane', desc: 'Xem thống kê gói tin conformed/exceeded của CoPP' },
    { cmd: 'show authentication sessions', desc: 'Kiểm tra trạng thái xác thực 802.1X / MAB trên các cổng switch' },
    { cmd: 'show cts role-based permissions', desc: 'Xem ma trận phân quyền SGACL trong Cisco TrustSec' },
    { cmd: 'show macsec interface <if>', desc: 'Kiểm tra trạng thái mã hóa Layer 2 MACsec và phiên MKA' }
  ],
  quiz: [
    { q: 'Hai điểm khác biệt chính giữa TACACS+ và RADIUS là gì? (Chọn 2)', options: ['TACACS+ chạy TCP 49 và mã hóa toàn bộ payload; RADIUS chạy UDP 1812/1813 và chỉ mã hóa password', 'TACACS+ tách rời Authentication, Authorization và Accounting; RADIUS gộp Authentication và Authorization', 'RADIUS hỗ trợ phân quyền từng lệnh CLI tốt hơn TACACS+', 'TACACS+ là giao thức mặc định cho xác thực Wi-Fi 802.1X'], answer: [0, 1], explain: 'TACACS+ dùng TCP 49, mã hóa toàn bộ nội dung gói và tách rời 3 chữ A (lý tưởng cho quản trị thiết bị). RADIUS dùng UDP 1812/1813, chỉ mã hóa password và gộp AuthN+AuthZ.' },
    { q: 'Router cấu hình "aaa authentication login default group TAC_GRP local". Khi nào phương thức "local" được sử dụng?', options: ['Bất cứ khi nào người dùng gõ sai mật khẩu trên TACACS+ server', 'Chỉ khi tất cả các TACACS+ server trong TAC_GRP không thể liên lạc được (unreachable)', 'Luôn kiểm tra local trước rồi mới hỏi TACACS+', 'Khi người dùng đăng nhập qua cổng Console'], answer: 1, explain: 'Phương thức dự phòng (local) chỉ được kích hoạt khi server AAA không phản hồi (timeout/unreachable). Nếu server phản hồi REJECT (sai mật khẩu), đăng nhập bị từ chối ngay.' },
    { q: 'Mục đích chính của Control Plane Policing (CoPP) trên router/switch là gì?', options: ['Lọc lưu lượng transit đi qua giữa hai VLAN', 'Giới hạn tốc độ (rate-limit) lưu lượng đi vào CPU thiết bị để chống quá tải/DoS', 'Mã hóa dữ liệu đi qua các cổng Trunk', 'Chặn Rogue DHCP Server'], answer: 1, explain: 'CoPP bảo vệ Control Plane (CPU của thiết bị) bằng MQC police đối với các gói tin gửi tới chính router/switch, không ảnh hưởng lưu lượng transit.' },
    { q: 'Trong Cisco TrustSec, thành phần nào được gán cho thiết bị sau khi xác thực với ISE để phân đoạn mạng độc lập với địa chỉ IP/VLAN?', options: ['VLAN ID', 'SGT (Security Group Tag)', 'DSCP', 'CoPP Class'], answer: 1, explain: 'TrustSec gán thẻ SGT (16-bit) cho từng nhóm người dùng/thiết bị và thực thi chính sách dựa trên SGACL (Source SGT → Destination SGT).' },
    { q: 'Công nghệ nào cung cấp mã hóa Layer 2 hop-by-hop ở tốc độ line-rate giữa hai switch hoặc giữa switch và máy trạm?', options: ['IPsec', 'MACsec (802.1AE)', 'SSL/TLS', 'GRE'], answer: 1, explain: 'MACsec (IEEE 802.1AE) mã hóa từng frame Ethernet ở Layer 2 trực tiếp trên phần cứng ASIC ở tốc độ line-rate, dùng MKA trao đổi khóa.' },
    { q: 'Hai yêu cầu tối thiểu nào cần cấu hình trước khi chạy lệnh "crypto key generate rsa" để bật SSH trên router Cisco? (Chọn 2)', options: ['Đặt hostname khác mặc định', 'Cấu hình ip domain name', 'Bật giao thức OSPF', 'Cấu hình SNMPv3'], answer: [0, 1], explain: 'IOS yêu cầu cả hostname (không phải Router/Switch mặc định) và ip domain name để sinh cặp khóa RSA cho SSH.' },
    { q: 'Lệnh nào được dùng trong chế độ "line vty 0 15" để áp Standard ACL mang tên MGMT_ACL nhằm giới hạn IP được phép SSH vào router?', options: ['ip access-group MGMT_ACL in', 'access-class MGMT_ACL in', 'transport access-list MGMT_ACL', 'match access-group MGMT_ACL'], answer: 1, explain: 'Trên interface dùng "ip access-group", còn trên line VTY phải dùng "access-class <acl> in".' },
    { q: 'Giải pháp bảo mật nào của Cisco hoạt động ở lớp DNS (và Secure Web Gateway) để chặn người dùng kết nối tới tên miền độc hại ngay từ bước phân giải tên miền?', options: ['Cisco ISE', 'Cisco Umbrella', 'Cisco Stealthwatch', 'Cisco TrustSec'], answer: 1, explain: 'Cisco Umbrella bảo vệ ở tầng DNS/Cloud Security, chặn truy cập tới domain độc hại, C2, phishing trước khi kết nối IP được mở.' },
    { q: 'Trong mạng triển khai 802.1X với Cisco ISE, một máy in cũ không hỗ trợ phần mềm Supplicant 802.1X. Tính năng nào cho phép ISE xác thực máy in này dựa trên địa chỉ MAC?', options: ['MAB (MAC Authentication Bypass)', 'CoA (Change of Authorization)', 'MACsec', 'PortFast'], answer: 0, explain: 'MAB (MAC Authentication Bypass) cho phép switch gửi địa chỉ MAC của thiết bị không hỗ trợ 802.1X lên ISE để xác thực và gán VLAN/SGT phù hợp.' },
    { q: 'Giao thức nào trong TrustSec được dùng để truyền thông tin ánh xạ IP-to-SGT qua TCP (port 64999) khi có thiết bị trung gian không hỗ trợ Inline Tagging?', options: ['MKA', 'SXP (SGT Exchange Protocol)', 'CAPWAP', 'RADIUS CoA'], answer: 1, explain: 'SXP truyền bảng ánh xạ IP-SGT giữa các thiết bị mạng qua kết nối TCP khi liên kết vật lý hoặc switch trung gian không hỗ trợ gắn thẻ SGT trực tiếp vào frame.' }
  ]
};
