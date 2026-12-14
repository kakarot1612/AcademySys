export default {
  id: 'enarsi-ipv6',
  exam: 'ENARSI',
  domain: 'Layer 3 Technologies',
  title: 'IPv6, Định tuyến IPv6 & First-Hop Security',
  summary: 'Địa chỉ IPv6, NDP, SLAAC/DHCPv6 (flags A/O/M), OSPFv3/EIGRPv6/MP-BGP, IPv6 First-Hop Security (RA Guard, DHCPv6 Guard, ND Inspection, Source Guard) và troubleshooting.',
  order: 8,
  sections: [
    {
      heading: 'Địa chỉ IPv6, NDP & Cấp phát động (SLAAC vs DHCPv6)',
      body: `**Các loại địa chỉ IPv6 cốt lõi:**
- **Global Unicast (GUA)**: \`2000::/3\` (thực tế thường dùng \`2001:DB8::/32\` trong tài liệu/thi).
- **Unique Local (ULA)**: \`FC00::/7\` (thường dùng \`FD00::/8\`, tương đương private IPv4).
- **Link-Local (LLA)**: \`FE80::/10\` — tự sinh trên mọi interface bật IPv6, **không định tuyến ra ngoài link**, dùng làm nguồn/next-hop cho OSPFv3, EIGRPv6 và Default Gateway của host.
- **Multicast**: \`FF00::/8\` — quan trọng: \`FF02::1\` (All Nodes), \`FF02::2\` (All Routers), \`FF02::5 / ::6\` (OSPFv3), \`FF02::A\` (EIGRPv6), \`FF02::1:2\` (All DHCPv6 Relay/Servers), và **Solicited-Node Multicast** \`FF02::1:FFxx:xxxx\` (dùng cho NDP NS & DAD).

**NDP (Neighbor Discovery Protocol — ICMPv6 Type 133–136)** thay thế ARP và ICMP Router Discovery:
- **RS (133) / RA (134)**: host hỏi prefix & default gateway; router quảng bá prefix, MTU và 3 cờ cấu hình **A, O, M**:
- **NS (135) / NA (136)**: phân giải IPv6 → MAC và **DAD (Duplicate Address Detection)**.

| Chế độ cấp phát | Cờ A (Autonomous) | Cờ O (Other) | Cờ M (Managed) | Cơ chế hoạt động |
|---|---|---|---|---|
| **SLAAC thuần** (mặc định) | **1** | 0 | 0 | Host tự ghép prefix từ RA + Interface ID (EUI-64 hoặc random). Gateway = LLA của router gửi RA. |
| **Stateless DHCPv6** | **1** | **1** | 0 | Host tự tạo IP qua SLAAC, nhưng hỏi DHCPv6 server để lấy **DNS, domain-name** (\`ipv6 nd other-config-flag\`). |
| **Stateful DHCPv6** | **0** | 0 (hoặc 1) | **1** | Host nhận **cả IPv6 lẫn DNS** từ DHCPv6 server (\`ipv6 nd managed-config-flag\` + \`ipv6 nd prefix ... no-autoconfig\`). **Lưu ý:** Default Gateway **vẫn lấy từ RA**! |

\`\`\`
interface GigabitEthernet0/0
 ipv6 address 2001:DB8:10::1/64
 ipv6 nd managed-config-flag                 ! bật cờ M = 1
 ipv6 nd prefix 2001:DB8:10::/64 no-autoconfig  ! tắt cờ A = 0
 ipv6 dhcp relay destination 2001:DB8:99::10
\`\`\`

> **Lưu ý thi:** Ngay cả khi dùng **Stateful DHCPv6**, host vẫn **bắt buộc nhận Router Advertisement (RA)** để biết **Default Gateway** (DHCPv6 không có option cấp default gateway như DHCPv4 Option 3)! Nếu cấu hình \`ipv6 nd ra suppress\` trên interface LAN → host mất default gateway!`,
    },
    {
      heading: 'Định tuyến IPv6: OSPFv3, EIGRPv6 & MP-BGP',
      body: `**Điều kiện tiên quyết trên mọi router Cisco:** bắt buộc bật \`ipv6 unicast-routing\` ở global config (nếu quên, router không forward gói IPv6 và không gửi RA!).

### 1. OSPFv3 (Classic & Address-Family)
- Dùng **Link-Local** làm nguồn gói và next-hop, IP protocol 89, multicast \`FF02::5 / FF02::6\`.
- Không dùng lệnh \`network\`, bật trực tiếp trên interface. Cần **32-bit Router-ID** thủ công nếu router không có địa chỉ IPv4.
- **OSPFv3 Address-Family** (\`router ospfv3 1\`) hỗ trợ đồng thời IPv4 và IPv6, cũng như xác thực **IPsec** hoặc **Trailer (RFC 7166)** trực tiếp.

\`\`\`
ipv6 unicast-routing
router ospfv3 1
 router-id 1.1.1.1
 address-family ipv6 unicast
 exit-address-family
!
interface GigabitEthernet0/0
 ipv6 address 2001:DB8:12::1/64
 ospfv3 1 ipv6 area 0
\`\`\`

### 2. EIGRP for IPv6 (Named Mode)
\`\`\`
router eigrp DUAL-STACK
 address-family ipv6 unicast autonomous-system 100
  eigrp router-id 1.1.1.1
  af-interface GigabitEthernet0/1
   passive-interface
  exit-af-interface
 exit-address-family
\`\`\`
*(Trong Named Mode, mọi interface có IPv6 tự động tham gia EIGRPv6; muốn loại bỏ phải dùng \`shutdown\` trong \`af-interface\`.)*

### 3. MP-BGP cho IPv6 Unicast
Mặc định IOS tự kích hoạt IPv4 unicast cho mọi neighbor → nên tắt bằng \`no bgp default ipv4-unicast\`, sau đó kích hoạt từng neighbor trong \`address-family ipv6 unicast\`.

\`\`\`
router bgp 65001
 bgp router-id 1.1.1.1
 no bgp default ipv4-unicast
 neighbor 2001:DB8:12::2 remote-as 65002
 !
 address-family ipv6 unicast
  neighbor 2001:DB8:12::2 activate
  network 2001:DB8:10::/64
 exit-address-family
\`\`\`

> **Lưu ý thi:** Nếu thiết lập BGP IPv6 qua **IPv4 transport** (hoặc ngược lại), next-hop IPv6 sẽ bị đặt là IPv4-mapped (\`::FFFF:x.x.x.x\`) → không hợp lệ! Bắt buộc dùng **route-map** với \`set ipv6 next-hop <global-ipv6>\` ở chiều \`out\` (hoặc \`in\`).`,
    },
    {
      heading: 'IPv6 First-Hop Security (FHS): RA Guard & DHCPv6 Guard',
      body: `Trong mạng LAN IPv6, kẻ tấn công có thể giả mạo Router Advertisement (Rogue RA) để làm Man-in-the-Middle hoặc giả mạo DHCPv6 Server. Switch Cisco Catalyst dùng bộ **IPv6 First-Hop Security (FHS)** để bảo vệ tầng Access:

### 1. IPv6 RA Guard
Chặn gói tin **Router Advertisement (ICMPv6 134)** và **Redirect (137)** đi vào từ các cổng nối host (untrusted), chỉ cho phép trên cổng nối router hợp lệ (\`device-role router\`).

\`\`\`
ipv6 nd raguard policy HOST-POLICY
 device-role host
!
ipv6 nd raguard policy ROUTER-POLICY
 device-role router
 trusted-port
!
interface GigabitEthernet0/1
 description Noi Host
 ipv6 nd raguard attach-policy HOST-POLICY
!
interface GigabitEthernet0/24
 description Noi Router Gateway
 ipv6 nd raguard attach-policy ROUTER-POLICY
\`\`\`

### 2. DHCPv6 Guard
Tương tự DHCP Snooping cho IPv4: chặn bản tin **DHCPv6 Advertise / Reply / Reconfigure** từ các cổng host, chỉ cho phép từ cổng nối DHCPv6 server hợp lệ (\`device-role server\`).

\`\`\`
ipv6 dhcp guard policy DHCP6-CLIENT
 device-role client
!
ipv6 dhcp guard policy DHCP6-SERVER
 device-role server
!
interface GigabitEthernet0/1
 ipv6 dhcp guard attach-policy DHCP6-CLIENT
\`\`\`

> **Lưu ý thi:** Không giống DHCP Snooping IPv4 (có khái niệm \`trust\` đơn giản), RA Guard và DHCPv6 Guard dùng mô hình **Policy** với \`device-role host/router\` hoặc \`device-role client/server\` gắn lên interface hoặc VLAN.`,
    },
    {
      heading: 'IPv6 ND Inspection, Binding Table & IPv6 Source Guard',
      body: `Để chống giả mạo địa chỉ IPv6 (IPv6 spoofing) và tấn công Neighbor Cache Poisoning, FHS xây dựng **IPv6 Binding Table** (lưu ánh xạ \`IPv6 — MAC — VLAN — Interface\`) thông qua **IPv6 Snooping** (học từ NDP & DHCPv6):

### 1. IPv6 ND Inspection (tương đương DAI trong IPv4)
Kiểm tra các gói **NS, NA, RS, RA, Redirect** đi vào cổng untrusted xem cặp IPv6 nguồn và MAC nguồn có khớp với Binding Table hay không.
\`\`\`
ipv6 nd inspection policy NDI-POL
 validate source-mac
 tracking enable
!
interface GigabitEthernet0/1
 ipv6 nd inspection attach-policy NDI-POL
\`\`\`

### 2. IPv6 Source Guard (tương đương IP Source Guard trong IPv4)
Lọc **mọi traffic dữ liệu IPv6** (data plane) đi vào cổng access, chỉ cho phép gói có địa chỉ IPv6 nguồn khớp với **Binding Table** (do IPv6 Snooping / DHCPv6 / ND Inspection thu thập).
\`\`\`
ipv6 source-guard policy SG-POL
 validate address
!
interface GigabitEthernet0/1
 ipv6 source-guard attach-policy SG-POL
\`\`\`

### So sánh nhanh IPv4 FHS vs IPv6 FHS
| Tính năng IPv4 | Tính năng IPv6 tương đương | Bảo vệ chống lại |
|---|---|---|
| DHCP Snooping | **DHCPv6 Guard** + **IPv6 Snooping** | Rogue DHCPv6 Server, xây dựng Binding Table |
| *(không có)* | **IPv6 RA Guard** | Rogue Router Advertisement (MITM) |
| Dynamic ARP Inspection (DAI) | **IPv6 ND Inspection** | NDP Spoofing / Cache Poisoning |
| IP Source Guard (IPSG) | **IPv6 Source Guard** | IPv6 Source Address Spoofing |`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Host không tự nhận được prefix SLAAC hoặc mất Default Gateway | Router quên \`ipv6 unicast-routing\`; bật \`ipv6 nd ra suppress\`; hoặc switch gắn nhầm **RA Guard \`device-role host\`** lên cổng nối router! | \`show ipv6 interface <if>\`, \`show ipv6 nd raguard policy\`, \`show running-config\` |
| Host nhận IP SLAAC nhưng không có DNS (hoặc vẫn lấy SLAAC thay vì Stateful DHCPv6) | Quên cờ O (\`ipv6 nd other-config-flag\`) hoặc quên cờ M (\`ipv6 nd managed-config-flag\`) + \`no-autoconfig\` | \`show ipv6 interface <if>\` (xem mục ND flags) |
| OSPFv3 / EIGRPv6 không lên neighbor trên router IPv6-only | Thiếu 32-bit **router-id** thủ công; interface chưa bật IPv6; ACL chặn ICMPv6/proto 89/88 | \`show ospfv3 neighbor\`, \`show ipv6 eigrp neighbors\`, \`show ipv6 protocols\` |
| MP-BGP IPv6 neighbor đã Established nhưng không trao đổi prefix IPv6 | Quên \`neighbor <ip> activate\` trong \`address-family ipv6 unicast\` hoặc next-hop không hợp lệ (IPv4-mapped) | \`show bgp ipv6 unicast summary\`, \`show bgp ipv6 unicast\` |
| Host mới cắm vào switch bị drop toàn bộ gói IPv6 | IPv6 Source Guard bật nhưng chưa có entry trong Binding Table (thiếu IPv6 Snooping hoặc bị RA/DHCPv6 Guard chặn nhầm) | \`show ipv6 neighbors binding\`, \`show ipv6 source-guard policy\` |
| Ping Link-Local \`FE80::x\` bị lỗi | Không chỉ rõ **output interface** (Link-Local chỉ có ý nghĩa trên từng link) | \`ping FE80::2\` → nhập interface khi được hỏi |`,
    },
  ],
  keyCommands: [
    { cmd: 'ipv6 unicast-routing', desc: 'Bật định tuyến IPv6 và cho phép router gửi gói RA (bắt buộc)' },
    { cmd: 'show ipv6 interface brief', desc: 'Xem trạng thái interface, địa chỉ Link-Local và Global Unicast' },
    { cmd: 'show ipv6 interface GigabitEthernet0/0', desc: 'Xem multicast group đã join, MTU và các cờ ND (A/O/M, RA interval)' },
    { cmd: 'show ipv6 neighbors', desc: 'Xem bảng NDP (tương đương show ip arp của IPv4)' },
    { cmd: 'show ospfv3 neighbor / show ipv6 ospf neighbor', desc: 'Xem trạng thái neighbor OSPFv3' },
    { cmd: 'show bgp ipv6 unicast summary', desc: 'Kiểm tra phiên MP-BGP IPv6 và số prefix nhận được' },
    { cmd: 'show ipv6 nd raguard policy [name]', desc: 'Kiểm tra cấu hình và cổng áp dụng IPv6 RA Guard' },
    { cmd: 'show ipv6 dhcp guard policy [name]', desc: 'Kiểm tra cấu hình và cổng áp dụng DHCPv6 Guard' },
    { cmd: 'show ipv6 neighbors binding', desc: 'Xem IPv6 Binding Table dùng cho ND Inspection & IPv6 Source Guard' },
    { cmd: 'show ipv6 source-guard policy [name]', desc: 'Kiểm tra trạng thái IPv6 Source Guard trên switch' },
  ],
  quiz: [
    {
      q: 'Quản trị viên muốn host trong VLAN 10 tự tạo địa chỉ IPv6 bằng SLAAC, nhưng lấy thông tin DNS server từ DHCPv6 server. Lệnh nào cần cấu hình trên interface gateway của router?',
      options: ['ipv6 nd managed-config-flag', 'ipv6 nd other-config-flag', 'ipv6 nd ra suppress', 'ipv6 dhcp server DNS-POOL'],
      answer: 1,
      explain: 'Cờ O (ipv6 nd other-config-flag) báo cho host biết hãy dùng SLAAC để tạo IP và hỏi Stateless DHCPv6 để lấy thêm DNS/domain.',
    },
    {
      q: 'Trong mạng triển khai Stateful DHCPv6 (cờ M=1, cờ A=0), host nhận được IPv6 và DNS từ DHCPv6 server nhưng không thể đi ra mạng khác vì thiếu Default Gateway. Nguyên nhân khả dĩ nhất?',
      options: ['DHCPv6 pool thiếu lệnh default-router', 'Interface router đang bật "ipv6 nd ra suppress" (hoặc switch chặn RA trên cổng nối router)', 'Thiếu cờ O', 'Thiếu ipv6 dhcp relay'],
      answer: 1,
      explain: 'DHCPv6 không cấp Default Gateway; ngay cả ở chế độ Stateful DHCPv6, host vẫn phải nhận gói Router Advertisement (RA) để lấy Link-Local của router làm Default Gateway.',
    },
    {
      q: 'Kỹ sư bật IPv6 RA Guard trên toàn bộ switch access với policy "device-role host". Ngay sau đó, toàn bộ PC trong VLAN không còn nhận được địa chỉ SLAAC và mất kết nối ngoài VLAN. Cách khắc phục?',
      options: ['Tắt ipv6 unicast-routing trên router', 'Gắn RA Guard policy với "device-role router" (trusted-port) lên cổng uplink nối tới router gateway', 'Đổi sang DHCPv6 Guard', 'Bật IPv6 Source Guard'],
      answer: 1,
      explain: 'Cổng nối tới router hợp lệ bị gắn policy host nên switch đã chặn toàn bộ RA từ router thật. Phải gắn policy device-role router lên cổng uplink.',
    },
    {
      q: 'Tính năng nào trong bộ IPv6 First-Hop Security đóng vai trò tương đương Dynamic ARP Inspection (DAI) ở IPv4?',
      options: ['IPv6 RA Guard', 'DHCPv6 Guard', 'IPv6 ND Inspection', 'IPv6 Source Guard'],
      answer: 2,
      explain: 'IPv6 ND Inspection kiểm tra tính hợp lệ của các bản tin Neighbor Discovery (NS/NA/RS/RA) đối chiếu với Binding Table, tương đương DAI.',
    },
    {
      q: 'Hai router thiết lập phiên MP-BGP IPv6 thành công (show bgp ipv6 unicast summary thấy State/PfxRcd không phải Idle/Active), nhưng lệnh "show bgp ipv6 unicast" trống rỗng dù đã khai báo lệnh network. Nguyên nhân phổ biến?',
      options: ['Thiếu neighbor <ip> activate trong address-family ipv6 unicast', 'Prefix trong lệnh network không khớp chính xác với bảng định tuyến IPv6 (show ipv6 route)', 'Quên ipv6 unicast-routing', 'Thiếu route-target'],
      answer: 1,
      explain: 'Giống IPv4 BGP, lệnh network trong MP-BGP chỉ quảng bá prefix nếu prefix và độ dài mask khớp CHÍNH XÁC với một route đang tồn tại trong RIB (show ipv6 route).',
    },
    {
      q: 'Khi cấu hình MP-BGP để trao đổi prefix IPv6 qua một phiên BGP neighbor chạy trên địa chỉ IPv4, vấn đề nào xảy ra nếu không có cấu hình bổ sung?',
      options: ['Phiên BGP không lên Established', 'Next-hop của route IPv6 bị đặt thành địa chỉ IPv4-mapped (::FFFF:x.x.x.x) không hợp lệ, cần route-map set ipv6 next-hop', 'Chỉ gửi được ULA', 'OSPFv3 bị tắt'],
      answer: 1,
      explain: 'Khi mang AF IPv6 trên transport IPv4, router không có địa chỉ IPv6 của peer nên tạo IPv4-mapped next-hop không dùng được; phải dùng route-map với "set ipv6 next-hop".',
    },
    {
      q: 'Những phát biểu nào ĐÚNG về OSPFv3? (Chọn 2)',
      options: ['Dùng địa chỉ Link-Local làm nguồn gói tin và next-hop', 'Bắt buộc có lệnh network dưới router ospfv3', 'Cần cấu hình router-id 32-bit thủ công nếu router chỉ chạy IPv6 (không có IPv4)', 'Chạy trên UDP port 521'],
      answer: [0, 2],
      explain: 'OSPFv3 dùng Link-Local, bật trực tiếp trên interface (không có lệnh network), và vẫn cần Router-ID 32-bit.',
    },
    {
      q: 'Lệnh nào trên Cisco IOS switch hiển thị bảng ánh xạ IPv6 – MAC – VLAN – Interface được thu thập bởi IPv6 Snooping / FHS?',
      options: ['show ipv6 arp', 'show ipv6 neighbors binding', 'show ipv6 dhcp binding', 'show mac address-table ipv6'],
      answer: 1,
      explain: 'Lệnh "show ipv6 neighbors binding" hiển thị toàn bộ IPv6 Binding Table dùng chung cho ND Inspection và IPv6 Source Guard.',
    },
    {
      q: 'Tính năng nào ngăn chặn host giả mạo địa chỉ IPv6 nguồn trong các gói dữ liệu (data plane) đi vào cổng access của switch?',
      options: ['IPv6 RA Guard', 'DHCPv6 Guard', 'IPv6 Source Guard', 'uRPF Loose mode'],
      answer: 2,
      explain: 'IPv6 Source Guard lọc lưu lượng dữ liệu dựa trên Binding Table để chặn gói tin có IPv6 nguồn giả mạo.',
    },
    {
      q: 'Quản trị viên gán IPv6 2001:DB8:1::1/64 cho G0/0 và 2001:DB8:2::1/64 cho G0/1 trên router. Router ping được cả hai PC ở hai mạng, nhưng hai PC không ping được nhau và không nhận được RA. Nguyên nhân?',
      options: ['Thiếu lệnh ipv6 cef', 'Quên lệnh "ipv6 unicast-routing" ở global configuration', 'Thiếu cấu hình Link-Local tĩnh', 'Hai mạng khác /64'],
      answer: 1,
      explain: 'Nếu không có "ipv6 unicast-routing", router chỉ hoạt động như một IPv6 host: không forward gói giữa các interface và không gửi Router Advertisement.',
    },
  ],
};
