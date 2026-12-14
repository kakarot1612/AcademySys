export default {
  id: 'encor-virtualization',
  exam: 'ENCOR',
  domain: 'Virtualization',
  title: 'Ảo hóa',
  summary: 'Hypervisor, VM, container, VRF, GRE và IPsec tunnel, LISP và VXLAN.',
  order: 2,
  sections: [
    {
      heading: 'Hypervisor, VM, container và NFV',
      body: `**Hypervisor** (Virtual Machine Monitor) chia sẻ tài nguyên phần cứng cho nhiều **virtual machine (VM)**, mỗi VM có OS riêng.

| Loại | Mô tả | Ví dụ |
|---|---|---|
| **Type 1 (bare-metal / native)** | Chạy trực tiếp trên phần cứng | VMware ESXi, Microsoft Hyper-V, KVM, Xen |
| **Type 2 (hosted)** | Chạy như ứng dụng trên OS host | VMware Workstation, VirtualBox, Fusion |

**Container** (Docker, LXC): chia sẻ **kernel** của host OS, nhẹ hơn VM, khởi động nhanh, chỉ đóng gói ứng dụng + thư viện. Orchestration: Kubernetes.

**Virtual switching**: vSwitch (VMware vSwitch/vDS, Open vSwitch) kết nối vNIC của VM với NIC vật lý, hỗ trợ VLAN tagging.

**NFV (Network Functions Virtualization)**: chạy chức năng mạng dưới dạng phần mềm (**VNF**) trên phần cứng x86 chuẩn: CSR 1000v / Catalyst 8000V (router), ASAv / FTDv (firewall), vWLC. Kiến trúc ETSI NFV gồm: NFVI, VNF, MANO.

> **Lưu ý thi:** Type 1 hiệu năng và bảo mật tốt hơn → dùng trong data center. Container **không** có guest OS riêng.`
    },
    {
      heading: 'VRF và VRF-Lite',
      body: `**VRF (Virtual Routing and Forwarding)** tạo nhiều bảng định tuyến độc lập trên cùng một router → cho phép **chồng lấn địa chỉ IP** (overlapping) giữa các khách hàng/phòng ban, cô lập traffic L3.

- **VRF-Lite**: dùng VRF không có MPLS; mỗi VRF cần interface/sub-interface riêng giữa các router.
- Một interface chỉ thuộc **một** VRF. Khi gán \`vrf forwarding\`, địa chỉ IP trên interface bị **xóa** → phải cấu hình lại IP.
- Routing protocol chạy theo từng VRF (\`router ospf 10 vrf RED\`, address-family trong EIGRP named/BGP).

\`\`\`
vrf definition RED
 address-family ipv4
 exit-address-family
!
interface GigabitEthernet0/1.10
 encapsulation dot1Q 10
 vrf forwarding RED
 ip address 10.1.1.1 255.255.255.0
!
router ospf 10 vrf RED
 network 10.1.1.0 0.0.0.255 area 0
!
ip route vrf RED 0.0.0.0 0.0.0.0 10.1.1.254
\`\`\`

Lệnh kiểm tra: \`show vrf\`, \`show ip route vrf RED\`, \`ping vrf RED 10.1.1.2\`.

> **Lưu ý thi:** \`ip vrf\` là cú pháp cũ (chỉ IPv4); \`vrf definition\` hỗ trợ đa address-family (IPv4/IPv6). Nhớ rằng ping thông thường dùng bảng global, phải chỉ định \`vrf\`.`
    },
    {
      heading: 'GRE tunnel',
      body: `**GRE (Generic Routing Encapsulation, IP protocol 47)** đóng gói nhiều loại gói (unicast, multicast, broadcast, non-IP) trong IP → cho phép chạy routing protocol qua tunnel. GRE **không mã hóa**.

Overhead: 24 byte (20 byte IP mới + 4 byte GRE header) → tunnel MTU thường đặt 1476 hoặc thấp hơn.

\`\`\`
interface Tunnel0
 ip address 172.16.0.1 255.255.255.252
 tunnel source GigabitEthernet0/0
 tunnel destination 203.0.113.2
 ! tunnel mode gre ip  (mặc định)
 ip mtu 1400
 ip tcp adjust-mss 1360
 keepalive 5 3
\`\`\`

Tunnel interface **up/up** khi: có tunnel source (interface up/có IP) và có route tới tunnel destination. (Không phụ thuộc đầu xa, trừ khi bật keepalive.)

**Recursive routing**: lỗi *"Tunnel0 temporarily disabled due to recursive routing"* xảy ra khi route tới tunnel destination lại học qua chính tunnel (ví dụ quảng bá mạng underlay vào routing protocol trên tunnel). Khắc phục: không quảng bá địa chỉ underlay qua tunnel, dùng static route cho destination, hoặc lọc route.

> **Lưu ý thi:** GRE hỗ trợ multicast → chạy được OSPF/EIGRP; IPsec thuần (crypto map) không hỗ trợ multicast → dùng **GRE over IPsec** hoặc **VTI**.`
    },
    {
      heading: 'IPsec',
      body: `**IPsec** cung cấp **confidentiality** (mã hóa: AES), **integrity** (SHA, HMAC), **authentication** (PSK, RSA certificates), **anti-replay**.

| Thành phần | Mô tả |
|---|---|
| **IKE (ISAKMP)** | Thương lượng SA và trao đổi khóa (Diffie-Hellman). UDP 500, NAT-T UDP 4500 |
| **IKEv1** | Phase 1: Main mode (6 msg) / Aggressive mode (3 msg); Phase 2: Quick mode |
| **IKEv2** | Ít message hơn (4 msg), hỗ trợ EAP, NAT-T, dead peer detection tích hợp |
| **AH (protocol 51)** | Integrity + authentication, **không mã hóa**, không tương thích NAT |
| **ESP (protocol 50)** | Mã hóa + integrity + authentication |

**Chế độ:**
- **Tunnel mode**: đóng gói toàn bộ gói IP gốc, thêm IP header mới (site-to-site).
- **Transport mode**: chỉ bảo vệ payload, giữ IP header gốc (GRE over IPsec thường dùng transport để tiết kiệm overhead).

**Các phương pháp cấu hình site-to-site:**
- **Crypto map** (policy-based): dùng ACL "interesting traffic".
- **GRE over IPsec** (tunnel protection): hỗ trợ multicast/routing protocol.
- **Static VTI** (\`tunnel mode ipsec ipv4\`): route-based, interface tunnel IPsec thuần, hỗ trợ routing protocol.
- **DMVPN**: mGRE + NHRP + IPsec cho hub-and-spoke/spoke-to-spoke động.

\`\`\`
crypto isakmp policy 10
 encryption aes 256
 hash sha256
 authentication pre-share
 group 14
crypto isakmp key Cisco123 address 203.0.113.2
crypto ipsec transform-set TS esp-aes 256 esp-sha256-hmac
 mode transport
crypto ipsec profile PROF
 set transform-set TS
interface Tunnel0
 tunnel protection ipsec profile PROF
\`\`\`

Kiểm tra: \`show crypto isakmp sa\` (QM_IDLE = phase 1 OK), \`show crypto ipsec sa\` (bộ đếm encaps/decaps).`
    },
    {
      heading: 'LISP',
      body: `**LISP (Locator/ID Separation Protocol)** tách địa chỉ IP thành hai không gian:
- **EID (Endpoint Identifier)**: địa chỉ của host.
- **RLOC (Routing Locator)**: địa chỉ của router LISP trên underlay.

| Thành phần | Vai trò |
|---|---|
| **ITR (Ingress Tunnel Router)** | Nhận gói từ host, tra ánh xạ EID→RLOC, đóng gói LISP (UDP 4341) |
| **ETR (Egress Tunnel Router)** | Nhận gói LISP, giải đóng gói; **đăng ký** EID prefix với Map Server |
| **xTR** | Vừa ITR vừa ETR |
| **Map Server (MS)** | Nhận Map-Register từ ETR, lưu database ánh xạ |
| **Map Resolver (MR)** | Nhận Map-Request từ ITR, chuyển tới MS/ETR |
| **PITR / PETR** | Proxy cho giao tiếp với site non-LISP |

**Luồng hoạt động:** ETR gửi **Map-Register** → MS. ITR nhận gói tới EID chưa biết → gửi **Map-Request** tới MR → MR chuyển cho MS → MS chuyển tới ETR → ETR trả **Map-Reply** trực tiếp cho ITR → ITR lưu map-cache và đóng gói.

Port: data plane **UDP 4341**, control plane **UDP 4342**.

> **Lưu ý thi:** Map-Reply được gửi bởi **ETR** (hoặc MS nếu proxy-reply). LISP là control plane của SD-Access.`
    },
    {
      heading: 'VXLAN',
      body: `**VXLAN (Virtual Extensible LAN)** đóng gói frame L2 trong **UDP (port 4789)** → mở rộng L2 qua mạng L3 (MAC-in-UDP).

- **VNI (VXLAN Network Identifier)**: 24 bit → khoảng **16 triệu** segment (so với 4094 VLAN).
- **VTEP (VXLAN Tunnel Endpoint)**: thiết bị đóng/giải đóng gói, có interface NVE.
- Overhead: **50 byte** (outer Ethernet 14 + IP 20 + UDP 8 + VXLAN 8) → underlay nên dùng MTU ≥ 1550 (thường jumbo 9000).

**Control plane / học MAC:**
- **Flood-and-learn** với multicast underlay (BUM traffic qua multicast group).
- **Ingress replication** (head-end) unicast.
- **MP-BGP EVPN**: control plane chuẩn trong data center.
- **LISP**: trong SD-Access.

**VXLAN-GPO** (Group Policy Option) trong SD-Access mang thêm **SGT** 16 bit trong header.

| | VLAN | VXLAN |
|---|---|---|
| ID | 12 bit (4094) | 24 bit (16M) |
| Phạm vi | Một miền L2 | Qua mạng L3 |
| Loop prevention | STP | Routing underlay (ECMP) |

> **Lưu ý thi:** VXLAN UDP **4789**, LISP data **4341**. SD-Access: LISP control + VXLAN data + SGT policy.`
    }
  ],
  keyCommands: [
    { cmd: 'vrf definition <name>', desc: 'Tạo VRF (hỗ trợ đa address-family)' },
    { cmd: 'vrf forwarding <name>', desc: 'Gán interface vào VRF (xóa IP hiện có)' },
    { cmd: 'show vrf', desc: 'Liệt kê VRF và interface' },
    { cmd: 'show ip route vrf <name>', desc: 'Bảng định tuyến của một VRF' },
    { cmd: 'ping vrf <name> <ip>', desc: 'Ping trong ngữ cảnh VRF' },
    { cmd: 'interface Tunnel0 / tunnel source / tunnel destination', desc: 'Cấu hình GRE tunnel' },
    { cmd: 'tunnel mode ipsec ipv4', desc: 'Chuyển tunnel thành static VTI' },
    { cmd: 'tunnel protection ipsec profile <name>', desc: 'Bảo vệ tunnel bằng IPsec' },
    { cmd: 'show interface tunnel 0', desc: 'Trạng thái và thông số tunnel' },
    { cmd: 'show crypto isakmp sa', desc: 'Trạng thái IKE phase 1 SA' },
    { cmd: 'show crypto ipsec sa', desc: 'IPsec SA và bộ đếm encrypt/decrypt' },
    { cmd: 'show lisp site', desc: 'Xem EID đã đăng ký trên Map Server' },
    { cmd: 'show nve peers', desc: 'Xem VTEP peer của VXLAN' }
  ],
  quiz: [
    { q: 'Hypervisor nào sau đây là Type 1?', options: ['VirtualBox', 'VMware Workstation', 'VMware ESXi', 'Parallels Desktop'], answer: 2, explain: 'ESXi chạy trực tiếp trên phần cứng (bare-metal). Các lựa chọn còn lại là Type 2.' },
    { q: 'Đặc điểm nào phân biệt container với VM?', options: ['Container có guest OS riêng', 'Container chia sẻ kernel của host OS', 'Container cần hypervisor Type 2', 'Container không chạy được trên Linux'], answer: 1, explain: 'Container dùng chung kernel host, nhẹ và khởi động nhanh hơn VM.' },
    { q: 'Điều gì xảy ra khi áp lệnh "vrf forwarding RED" lên interface đã có IP?', options: ['IP được giữ nguyên', 'IP bị xóa và phải cấu hình lại', 'Interface bị shutdown', 'Lệnh bị từ chối'], answer: 1, explain: 'IOS xóa địa chỉ IP khi đổi VRF của interface; phải nhập lại IP.' },
    { q: 'GRE header thêm bao nhiêu byte overhead (kể cả IP header mới)?', options: ['20', '24', '50', '58'], answer: 1, explain: 'GRE: 20 byte IP mới + 4 byte GRE = 24 byte.' },
    { q: 'Nguyên nhân thông báo "Tunnel0 temporarily disabled due to recursive routing" là gì?', options: ['Sai pre-shared key', 'Route tới tunnel destination được học qua chính tunnel', 'MTU quá lớn', 'Keepalive không được cấu hình'], answer: 1, explain: 'Recursive routing xảy ra khi đường tới tunnel destination trỏ vào chính tunnel interface.' },
    { q: 'Hai giải pháp nào cho phép chạy OSPF giữa hai site qua IPsec? (Chọn 2)', options: ['Crypto map thuần', 'GRE over IPsec', 'Static VTI', 'AH transport mode không tunnel'], answer: [1, 2], explain: 'Crypto map không hỗ trợ multicast. GRE over IPsec và VTI cung cấp tunnel interface hỗ trợ routing protocol.' },
    { q: 'Giao thức IPsec nào cung cấp mã hóa?', options: ['AH', 'ESP', 'IKE', 'GRE'], answer: 1, explain: 'ESP (protocol 50) cung cấp mã hóa; AH chỉ integrity/authentication.' },
    { q: 'Trong LISP, thành phần nào gửi Map-Register tới Map Server?', options: ['ITR', 'ETR', 'Map Resolver', 'PITR'], answer: 1, explain: 'ETR đăng ký EID prefix của site với Map Server bằng Map-Register.' },
    { q: 'VXLAN dùng port UDP đích nào?', options: ['4341', '4342', '4789', '500'], answer: 2, explain: 'VXLAN dùng UDP 4789 (IANA). LISP dùng 4341/4342.' },
    { q: 'VNI của VXLAN dài bao nhiêu bit?', options: ['12', '16', '24', '32'], answer: 2, explain: 'VNI 24 bit cho khoảng 16 triệu segment.' },
    { q: 'Hai lợi ích của VRF-Lite là gì? (Chọn 2)', options: ['Cho phép địa chỉ IP chồng lấn giữa các VRF', 'Mã hóa traffic giữa các VRF', 'Cô lập bảng định tuyến trên cùng router', 'Bắt buộc dùng MPLS label'], answer: [0, 2], explain: 'VRF-Lite tách bảng định tuyến, cho phép trùng địa chỉ; không mã hóa và không cần MPLS.' },
    { q: 'Lệnh nào xác nhận IKE phase 1 đã thiết lập thành công (trạng thái QM_IDLE)?', options: ['show crypto ipsec sa', 'show crypto isakmp sa', 'show crypto map', 'show interface tunnel0'], answer: 1, explain: 'show crypto isakmp sa hiển thị trạng thái ISAKMP SA; QM_IDLE nghĩa là phase 1 đã up.' }
  ]
};
