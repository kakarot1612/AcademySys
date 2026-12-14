export default {
  id: 'enarsi-vrf',
  exam: 'ENARSI',
  domain: 'Layer 3 Technologies',
  title: 'VRF-Lite & phân tách bảng định tuyến',
  summary: 'Cấu hình vrf definition (multi-AF), gán interface, định tuyến per-VRF (Static, OSPF, EIGRP, BGP), giới thiệu route leaking và troubleshooting VRF-Lite.',
  order: 6,
  sections: [
    {
      heading: 'Khái niệm VRF-Lite & Cấu hình vrf definition',
      body: `**VRF (Virtual Routing and Forwarding)** ảo hoá router vật lý thành nhiều bảng định tuyến (RIB) và bảng chuyển tiếp (CEF/FIB) độc lập. **VRF-Lite** là việc triển khai VRF trên router doanh nghiệp **không cần MPLS hay MP-BGP** (phân tách dữ liệu giữa các router bằng subinterface VLAN 802.1Q, tunnel GRE hoặc link riêng cho từng VRF).

Lợi ích chính:
- **Phân tách traffic** (multi-tenancy: phòng ban, khách hàng, Guest vs Corp, OT vs IT).
- **Cho phép trùng lặp địa chỉ IP** (overlapping IP space) trên cùng một router vật lý.

So sánh cú pháp cũ (\`ip vrf\`) và cú pháp mới (\`vrf definition\` — khuyến nghị trong ENARSI):

| Đặc điểm | \`ip vrf <NAME>\` (cũ) | \`vrf definition <NAME>\` (mới) |
|---|---|---|
| Hỗ trợ IPv6 | Không (chỉ IPv4) | **Có** (multi-AF: \`address-family ipv4\` & \`ipv6\`) |
| Lệnh gán interface | \`ip vrf forwarding <NAME>\` | \`vrf forwarding <NAME>\` |
| Route Distinguisher (RD) | Không bắt buộc cho VRF-Lite | Không bắt buộc cho VRF-Lite (bắt buộc nếu dùng MP-BGP / route leaking qua BGP) |

\`\`\`
vrf definition CUST-A
 description Khach hang A
 rd 65001:10
 !
 address-family ipv4
 exit-address-family
 !
 address-family ipv6
 exit-address-family
!
interface GigabitEthernet0/0.10
 encapsulation dot1Q 10
 vrf forwarding CUST-A
 ip address 10.10.10.1 255.255.255.0
 ipv6 address 2001:DB8:A::1/64
\`\`\`

> **Lưu ý thi:** Khi gõ lệnh \`vrf forwarding <NAME>\` trên một interface đã có IP sẵn, IOS sẽ **tự động xoá địa chỉ IPv4/IPv6** trên interface đó! Phải cấu hình lại IP sau khi gán VRF. Ngoài ra, tên VRF **phân biệt hoa/thường** (case-sensitive: \`CUST-A\` ≠ \`cust-a\`).`,
    },
    {
      heading: 'Định tuyến Per-VRF (Static, EIGRP, OSPF, BGP)',
      body: `Mỗi VRF có instance định tuyến riêng biệt:

**1. Static route trong VRF:**
\`\`\`
ip route vrf CUST-A 10.99.0.0 255.255.255.0 10.10.10.2
ipv6 route vrf CUST-A 2001:DB8:99::/48 2001:DB8:A::2
\`\`\`

**2. EIGRP Named Mode cho VRF:**
\`\`\`
router eigrp ENTERPRISE
 !
 address-family ipv4 unicast vrf CUST-A autonomous-system 100
  network 10.10.10.0 0.0.0.255
  eigrp router-id 1.1.1.1
 exit-address-family
\`\`\`
*(Classic EIGRP cũng hỗ trợ \`address-family ipv4 vrf CUST-A autonomous-system 100\` dưới \`router eigrp <AS>\`.)*

**3. OSPF cho VRF:**
Mỗi VRF cần một **OSPF process ID riêng**:
\`\`\`
router ospf 10 vrf CUST-A
 router-id 10.10.10.1
 network 10.10.10.0 0.0.0.255 area 0
\`\`\`
> **Lưu ý thi:** Nếu chạy OSPF trong VRF mà router là PE trong MPLS (hoặc đặt \`capability vrf-lite\` khi không phải MPLS PE), OSPF có cơ chế **Down-bit (DN)** và **Domain-Tag** để chống loop MPLS. Trong mạng **VRF-Lite thuần** kết nối nhiều router chạy OSPF VRF với nhau, nếu không thêm lệnh **\`capability vrf-lite\`** dưới \`router ospf 10 vrf CUST-A\`, router sẽ coi mình là MPLS PE và có thể **bỏ qua LSA Type 3/5/7 có DN bit set**!

**4. BGP cho VRF:**
\`\`\`
router bgp 65001
 address-family ipv4 vrf CUST-A
  neighbor 10.10.10.2 remote-as 65100
  network 10.10.10.0 mask 255.255.255.0
 exit-address-family
\`\`\``,
    },
    {
      heading: 'Giới thiệu Route Leaking giữa các VRF & Global Table',
      body: `Đôi khi hai VRF cần truy cập dịch vụ dùng chung (Shared Services: DNS, AD, Internet) hoặc giao tiếp với Global Routing Table (GRT):

### 1. Static Route Leaking (VRF ↔ Global)
\`\`\`
! Từ VRF CUST-A đi ra Global Table (tới 192.168.100.0/24 qua next-hop trong global)
ip route vrf CUST-A 192.168.100.0 255.255.255.0 172.16.1.2 global
!
! Từ Global Table đi vào VRF CUST-A (trỏ tới interface thuộc VRF + next-hop)
ip route 10.10.10.0 255.255.255.0 GigabitEthernet0/0.10 10.10.10.2
\`\`\`

### 2. Dynamic Route Leaking giữa 2 VRF bằng MP-BGP & Route-Target (RT)
Không cần chạy MPLS, chỉ cần khai báo **RD** và **route-target import/export** trong \`vrf definition\`, và bật \`router bgp\` với \`redistribute connected\` (hoặc định tuyến trong AF VRF):

\`\`\`
vrf definition CUST-A
 rd 65001:10
 address-family ipv4
  route-target export 65001:10
  route-target import 65001:99   ! nhận route từ SHARED
!
vrf definition SHARED
 rd 65001:99
 address-family ipv4
  route-target export 65001:99
  route-target import 65001:10   ! nhận route từ CUST-A
\`\`\`

> **Lưu ý thi:** Để route leaking giữa hai VRF hoạt động bằng RT import/export, bắt buộc phải cấu hình: (1) **RD** trên mỗi VRF, (2) **route-target export/import** khớp chéo nhau, và (3) có tiến trình **BGP** (\`router bgp <ASN>\`) với \`address-family ipv4 vrf <NAME>\` để tạo bảng BGP VPNv4 nội bộ.`,
    },
    {
      heading: 'VRF-Aware Services & Verification',
      body: `Mọi lệnh kiểm tra và dịch vụ quản trị mặc định chạy trong **Global Routing Table**. Khi thao tác với VRF phải chỉ rõ từ khoá \`vrf <NAME>\`:

- **Ping / Traceroute:** \`ping vrf CUST-A 10.10.10.2\`, \`traceroute vrf CUST-A 10.99.0.1\`
- **Telnet / SSH:** \`ssh -vrf CUST-A -l admin 10.10.10.2\`
- **Dịch vụ hạ tầng (VRF-aware):**
  - Syslog: \`logging host 10.10.10.50 vrf CUST-A\`
  - NTP: \`ntp server vrf CUST-A 10.10.10.51\`
  - TACACS/RADIUS: cấu hình trong \`aaa group server\` kèm \`ip vrf forwarding CUST-A\`
  - SNMP: \`snmp-server host 10.10.10.50 vrf CUST-A ...\`
  - DHCP pool: \`ip dhcp pool POOL-A\` → \`vrf CUST-A\`
  - IP SLA: \`vrf CUST-A\` trong cấu hình probe

> **Lưu ý thi:** Nếu kỹ sư ping \`10.10.10.2\` mà quên \`vrf CUST-A\`, router tra Global RIB → báo không có đường đi (hoặc đi nhầm sang VRF/mạng khác trùng IP).`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Interface mất IP ngay sau khi cấu hình VRF | Lệnh \`vrf forwarding\` tự xoá IP cũ trên interface | \`show ip interface brief\`, \`show vrf interfaces\` |
| Ping/traceroute tới host trong VRF báo fail | Quên thêm \`vrf <NAME>\` vào lệnh ping, hoặc gán sai tên VRF (phân biệt hoa/thường) | \`show vrf\`, \`ping vrf <NAME> <ip>\` |
| Không thể gán IPv4/IPv6 lên interface sau \`vrf forwarding\` | Chưa bật \`address-family ipv4\` (hoặc \`ipv6\`) bên trong \`vrf definition\` | \`show vrf detail <NAME>\` |
| Route OSPF có trong LSDB VRF nhưng không vào RIB | Thiếu \`capability vrf-lite\` (LSA có DN bit bị bỏ qua) | \`show ip ospf <pid> database\`, \`show running-config \| section router ospf\` |
| Route không leak được giữa hai VRF qua RT | Thiếu RD, sai cặp RT export/import, hoặc chưa bật \`router bgp\` + \`address-family ipv4 vrf\` | \`show vrf detail\`, \`show bgp vpnv4 unicast all\` |
| Static route leak sang Global không hoạt động | Quên từ khoá \`global\` ở cuối lệnh \`ip route vrf ...\` | \`show ip route vrf <NAME>\` |
| Thiết bị không gửi được Syslog/NTP/AAA qua VRF | Chưa cấu hình VRF-aware cho dịch vụ tương ứng | \`show running-config \| include logging\|ntp\|aaa\` |`,
    },
  ],
  keyCommands: [
    { cmd: 'vrf definition CUST-A', desc: 'Tạo VRF theo cú pháp mới hỗ trợ multi-AF (IPv4 & IPv6)' },
    { cmd: 'vrf forwarding CUST-A', desc: 'Gán interface vào VRF (sẽ xoá IP hiện tại trên interface)' },
    { cmd: 'show vrf [detail | interfaces]', desc: 'Liệt kê VRF, RD, RT, AF đang bật và các interface thuộc VRF' },
    { cmd: 'show ip route vrf CUST-A', desc: 'Xem bảng định tuyến IPv4 của riêng VRF CUST-A' },
    { cmd: 'show ipv6 route vrf CUST-A', desc: 'Xem bảng định tuyến IPv6 của riêng VRF CUST-A' },
    { cmd: 'ping vrf CUST-A 10.10.10.2', desc: 'Kiểm tra kết nối ICMP trong bối cảnh VRF CUST-A' },
    { cmd: 'show ip cef vrf CUST-A', desc: 'Xem bảng CEF/FIB của VRF' },
    { cmd: 'router ospf 10 vrf CUST-A', desc: 'Khởi tạo tiến trình OSPF riêng cho VRF' },
    { cmd: 'capability vrf-lite', desc: 'Tắt kiểm tra DN-bit/Domain-Tag của OSPF trên router VRF-Lite' },
    { cmd: 'show bgp vpnv4 unicast vrf CUST-A', desc: 'Kiểm tra bảng BGP nội bộ khi cấu hình route leaking bằng RT' },
  ],
  quiz: [
    {
      q: 'Interface GigabitEthernet0/1 đang có IP 10.1.1.1/24. Kỹ sư gõ lệnh "vrf forwarding CORP" dưới interface này. Điều gì xảy ra ngay lập tức?',
      options: ['IP 10.1.1.1/24 được tự động chuyển sang VRF CORP', 'IOS xoá địa chỉ IP khỏi interface và phải cấu hình lại', 'Interface chuyển sang trạng thái err-disabled', 'Báo lỗi vì phải xoá IP trước'],
      answer: 1,
      explain: 'Khi gán hoặc đổi VRF bằng vrf forwarding, IOS tự động gỡ bỏ cấu hình IPv4/IPv6 trên interface; cần nhập lại IP sau đó.',
    },
    {
      q: 'Khi gõ "ip address 10.1.1.1 255.255.255.0" trên interface đã gán "vrf forwarding CORP", router báo lỗi "% CORP does not have IPv4 address family enabled". Nguyên nhân?',
      options: ['Thiếu lệnh ip routing', 'Chưa khai báo "address-family ipv4" bên trong "vrf definition CORP"', 'Chưa cấu hình RD cho VRF', 'Phải dùng lệnh ip vrf forwarding'],
      answer: 1,
      explain: 'Với cú pháp mới "vrf definition", bắt buộc phải kích hoạt rõ address-family ipv4 (và/hoặc ipv6) trước khi gán IP tương ứng.',
    },
    {
      q: 'Tại sao cần lệnh "capability vrf-lite" dưới "router ospf 10 vrf CUST-A" trong mô hình VRF-Lite thuần (không MPLS)?',
      options: ['Để bật OSPF authentication', 'Để tắt kiểm tra DN-bit và Domain-Tag vốn dành cho MPLS PE, tránh việc router bỏ qua LSA Type 3/5/7', 'Để cho phép dùng chung 1 process ID cho nhiều VRF', 'Để tự động leak route sang Global Table'],
      answer: 1,
      explain: 'Mặc định OSPF VRF hành xử như MPLS PE và kiểm tra DN-bit chống loop. Trên CE/VRF-Lite router cần "capability vrf-lite" để bỏ qua cơ chế kiểm tra PE này.',
    },
    {
      q: 'Hai router R1 và R2 kết nối qua 1 cáp Ethernet vật lý duy nhất và cần truyền tải traffic độc lập cho 2 VRF (VRF-A và VRF-B) theo mô hình VRF-Lite. Cách triển khai chuẩn?',
      options: ['Gán cả 2 VRF vào cùng một interface vật lý', 'Tạo hai subinterface 802.1Q (ví dụ G0/0.10 cho VRF-A, G0/0.20 cho VRF-B)', 'Bật OSPF chung trên Global Table', 'Dùng secondary IP address'],
      answer: 1,
      explain: 'Một interface (hoặc subinterface) chỉ thuộc tối đa 1 VRF. Để đi chung 1 link vật lý cần phân tách bằng VLAN subinterface 802.1Q (hoặc GRE tunnel).',
    },
    {
      q: 'Kỹ sư muốn tạo static route trong VRF CUST-A đi tới subnet 192.168.50.0/24 nằm ở Global Routing Table qua next-hop 172.16.1.2 (thuộc Global). Lệnh đúng?',
      options: ['ip route vrf CUST-A 192.168.50.0 255.255.255.0 172.16.1.2', 'ip route vrf CUST-A 192.168.50.0 255.255.255.0 172.16.1.2 global', 'ip route global 192.168.50.0 255.255.255.0 172.16.1.2 vrf CUST-A', 'ip route 192.168.50.0 255.255.255.0 vrf CUST-A'],
      answer: 1,
      explain: 'Từ khoá "global" ở cuối lệnh chỉ định next-hop 172.16.1.2 được tra cứu trong Global Routing Table.',
    },
    {
      q: 'Những thành phần nào BẮT BUỘC phải có khi cấu hình dynamic route leaking giữa hai VRF trên cùng một router bằng Route-Target? (Chọn 3)',
      options: ['Route Distinguisher (RD) trên mỗi VRF', 'Route-Target (export và import) khớp giữa hai VRF', 'Tiến trình BGP với address-family ipv4 vrf tương ứng', 'MPLS LDP bật trên interface', 'OSPF area 0'],
      answer: [0, 1, 2],
      explain: 'Route leaking bằng RT không cần MPLS, nhưng bắt buộc có RD, RT import/export và tiến trình BGP cục bộ để xử lý bảng VPNv4.',
    },
    {
      q: 'Kỹ sư cấu hình VRF tên "Finance", sau đó trên interface gõ "vrf forwarding finance". Điều gì xảy ra?',
      options: ['Interface được gán vào VRF Finance bình thường', 'IOS báo lỗi VRF "finance" không tồn tại vì tên VRF phân biệt hoa/thường', 'IOS tự động tạo thêm VRF finance', 'Router reboot'],
      answer: 1,
      explain: 'Tên VRF trong Cisco IOS là case-sensitive ("Finance" khác "finance").',
    },
    {
      q: 'Lệnh nào hiển thị nhanh danh sách tất cả VRF cùng các interface đã được gán vào từng VRF?',
      options: ['show ip route', 'show vrf', 'show ip protocols', 'show interfaces status'],
      answer: 1,
      explain: 'Lệnh "show vrf" (hoặc "show vrf interfaces") liệt kê tên VRF, RD, giao thức AF và danh sách interface tương ứng.',
    },
    {
      q: 'Trên một router VRF-Lite, hai VRF khác nhau (CUST-A và CUST-B) có thể cùng sử dụng OSPF process ID 10 được không?',
      options: ['Có, OSPF tự phân tách theo VRF', 'Không, mỗi VRF cần một OSPF process ID riêng biệt', 'Chỉ được nếu dùng Area 0', 'Chỉ được khi bật capability vrf-lite'],
      answer: 1,
      explain: 'Trong IOS, mỗi VRF yêu cầu một OSPF process ID riêng (ví dụ router ospf 10 vrf CUST-A, router ospf 20 vrf CUST-B).',
    },
    {
      q: 'Router cần gửi log tới Syslog server 10.10.10.50 nằm trong VRF MGMT. Cấu hình đúng?',
      options: ['logging host 10.10.10.50', 'logging host 10.10.10.50 vrf MGMT', 'vrf logging 10.10.10.50', 'syslog vrf MGMT 10.10.10.50'],
      answer: 1,
      explain: 'Mặc định syslog dùng Global Routing Table; phải thêm "vrf <NAME>" để gửi log qua VRF MGMT.',
    },
  ],
};
