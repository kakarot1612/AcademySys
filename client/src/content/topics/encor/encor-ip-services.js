export default {
  id: 'encor-ip-services',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'IP Services: NTP, NAT/PAT, FHRP (HSRP/VRRP/GLBP) & Multicast',
  summary: 'Đồng bộ thời gian NTP, biên dịch địa chỉ NAT/PAT, dự phòng Gateway với HSRP/VRRP/GLBP và định tuyến Multicast (IGMP, PIM Dense/Sparse Mode).',
  order: 10,
  sections: [
    {
      heading: 'NTP (Network Time Protocol)',
      body: `**NTP** (RFC 5905) đồng bộ thời gian chính xác trên toàn mạng (rất quan trọng cho Syslog, chứng chỉ PKI, Kerberos, điều tra sự cố), chạy trên **UDP port 123**.

**Phân cấp Stratum (0–15):**
- **Stratum 0**: Nguồn đồng hồ chuẩn vật lý (đồng hồ nguyên tử, GPS) — không kết nối trực tiếp mạng IP.
- **Stratum 1**: NTP Server kết nối trực tiếp Stratum 0.
- **Stratum 2..15**: Mỗi hop đồng bộ xa nguồn chuẩn tăng Stratum lên 1. **Stratum 16** = chưa đồng bộ (unsynchronized).
- Nếu không có nguồn ngoài, router có thể tự làm nguồn bằng \`ntp master <stratum>\` (mặc định stratum 8).

\`\`\`
ntp server 192.168.100.10 prefer
ntp source Loopback0
!
! Xác thực NTP (tùy chọn)
ntp authenticate
ntp authentication-key 1 md5 SecretNTPKey
ntp trusted-key 1
ntp server 192.168.100.10 key 1
!
show ntp status
show ntp associations
\`\`\`

> **Lưu ý thi:** Trong \`show ntp associations\`, ký hiệu **\`*\`** là nguồn đang đồng bộ (sys.peer), **\`+\`** là ứng viên tốt (candidate), **\`~\`** là cấu hình tĩnh. **NTP authentication xác thực Server với Client** (client xác minh server uy tín, không phải ngược lại).`
    },
    {
      heading: 'NAT và PAT (Network / Port Address Translation)',
      body: `**4 thuật ngữ địa chỉ NAT (cần phân biệt cực kỹ trong đề thi):**
| Thuật ngữ | Ý nghĩa |
|---|---|
| **Inside Local** | IP riêng (private) của host bên trong mạng nội bộ |
| **Inside Global** | IP công cộng (public) đại diện cho host nội bộ khi ra Internet |
| **Outside Global** | IP công cộng thật của máy chủ ngoài Internet |
| **Outside Local** | IP của máy chủ ngoài khi nhìn từ bên trong (thường trùng Outside Global) |

**3 loại NAT chính:**
- **Static NAT**: ánh xạ cố định 1-to-1 (dùng cho server nội bộ cần truy cập từ Internet).
- **Dynamic NAT**: ánh xạ 1-to-1 lấy động từ một **NAT Pool** (hết IP trong pool là rớt).
- **PAT (NAT Overload)**: ánh xạ nhiều-to-1 bằng cách phân biệt **TCP/UDP port nguồn** (hỗ trợ ~64,000 phiên trên 1 IP công cộng).

\`\`\`
interface GigabitEthernet0/0
 ip nat inside
interface GigabitEthernet0/1
 ip nat outside
!
! Static NAT
ip nat inside source static 192.168.10.50 203.0.113.50
!
! PAT (Overload trên IP cổng outside)
access-list 1 permit 192.168.10.0 0.0.0.255
ip nat inside source list 1 interface GigabitEthernet0/1 overload
!
! PAT dùng Pool
ip nat pool PUB_POOL 203.0.113.10 203.0.113.14 netmask 255.255.255.248
ip nat inside source list 1 pool PUB_POOL overload
\`\`\`

> **Lưu ý thi:** Thứ tự xử lý gói tin (Order of Operations): **Inside → Outside**: Định tuyến (Routing) trước, rồi mới **NAT**. **Outside → Inside**: **NAT** trước, rồi mới định tuyến (Routing).`
    },
    {
      heading: 'FHRP: HSRP, VRRP và GLBP',
      body: `**FHRP (First Hop Redundancy Protocol)** cung cấp Default Gateway ảo (Virtual IP & Virtual MAC) có tính dự phòng cho các host trong LAN.

**Bảng so sánh chi tiết HSRP, VRRP và GLBP:**
| Tiêu chí | HSRP (v1 / v2) | VRRP (v2 / v3) | GLBP |
|---|---|---|---|
| Chuẩn | Cisco proprietary | Chuẩn mở (IETF RFC 5798) | Cisco proprietary |
| Vai trò | **Active** / Standby | **Master** / Backup | **AVG** (Active Virtual Gateway) & tối đa 4 **AVF** (Forwarder) |
| Load Balancing | Không (chỉ Active forward; muốn chia tải phải dùng nhiều group) | Không (chỉ Master forward) | **Có sẵn** (AVG trả lời ARP bằng Virtual MAC luân phiên của các AVF) |
| Priority mặc định | **100** (cao hơn thắng) | **100** (cao hơn thắng) | **100** (cao hơn thắng) |
| Preempt mặc định | **Tắt** (phải gõ \`preempt\`) | **Bật** mặc định | **Tắt** mặc định (AVG); Bật cho AVF |
| Hello / Hold | 3s / 10s | 1s / ~3.6s | 3s / 10s |
| Multicast IP | v1: \`224.0.0.2\` / v2: **\`224.0.0.102\`** | \`224.0.0.18\` (IP proto 112) | \`224.0.0.102\` (UDP 3222) |
| Virtual MAC | v1: \`0000.0c07.acXX\` / v2: **\`0000.0c9f.fXXX\`** | \`0000.5e00.01XX\` | \`0007.b400.XXYY\` (YY = AVF#) |
| Dùng IP thật làm VIP | Không | **Có** (Router sở hữu IP thật tự có priority 255) | Không |

\`\`\`
! Cấu hình HSRPv2 kèm Object Tracking
track 1 interface GigabitEthernet0/1 line-protocol
!
interface GigabitEthernet0/0
 ip address 10.1.1.2 255.255.255.0
 standby version 2
 standby 10 ip 10.1.1.1
 standby 10 priority 110
 standby 10 preempt
 standby 10 track 1 decrement 20
\`\`\`

> **Lưu ý thi:** Nhớ phân biệt **HSRPv1 vs HSRPv2**: v2 hỗ trợ group 0–4095 (v1 chỉ 0–255), multicast \`224.0.0.102\` (v1 là \`224.0.0.2\`), virtual MAC \`0000.0c9f.fXXX\`, và hỗ trợ IPv6. **VRRP bật preempt mặc định**, còn HSRP thì **tắt**!`
    },
    {
      heading: 'Multicast cơ bản: Địa chỉ, IGMP và PIM',
      body: `**IPv4 Multicast** dùng dải **Class D: \`224.0.0.0 – 239.255.255.255\`** (\`224.0.0.0/4\`):
- \`224.0.0.0/24\`: Link-local (không bao giờ được route, TTL=1, vd OSPF 224.0.0.5, EIGRP 224.0.0.10).
- \`232.0.0.0/8\`: **SSM** (Source-Specific Multicast).
- \`239.0.0.0/8\`: **Administratively Scoped** (dùng riêng nội bộ doanh nghiệp, tương tự RFC 1918).
- **Ánh xạ IP Multicast sang MAC**: tiền tố cố định **\`01:00:5E\`** + 1 bit \`0\` + **23 bit cuối** của IP Multicast (32 địa chỉ IP multicast cùng chia sẻ 1 địa chỉ MAC).

**IGMP (Internet Group Management Protocol)** — giữa **Host và Router**:
- **IGMPv1**: Host gửi Membership Report để join; không có bản tin Leave (chờ timeout).
- **IGMPv2** *(phổ biến)*: thêm bản tin **Leave Group** và cơ chế bầu **IGMP Querier** (IP thấp nhất).
- **IGMPv3**: hỗ trợ **SSM** (host chỉ định rõ muốn nhận từ Source IP nào: \`(S, G)\`).
- **IGMP Snooping** trên Switch L2: nghe lén gói IGMP để chỉ đẩy multicast ra các port có host đăng ký, thay vì flood ra toàn VLAN.

**PIM (Protocol Independent Multicast)** — giữa **các Router** (bật bằng \`ip multicast-routing\`):
- **RPF Check (Reverse Path Forwarding)**: chống loop multicast — router chỉ chấp nhận gói multicast nếu nó đến đúng cổng có đường **unicast ngắn nhất quay về Source (hoặc RP)** trong bảng định tuyến. Nếu sai cổng → **DROP**.
- **PIM Dense Mode (PIM-DM)**: mô hình **Push** (*Flood and Prune*) — flood khắp mạng rồi cắt tỉa các nhánh không có người nhận (ít dùng trong thực tế).
- **PIM Sparse Mode (PIM-SM)**: mô hình **Pull** — chỉ gửi traffic khi có yêu cầu Join.
  - Dùng **RP (Rendezvous Point)** làm điểm hẹn trung gian tạo **Shared Tree \`(*, G)\`** từ RP tới người nhận.
  - Sau khi nhận gói đầu tiên, Last-Hop Router (LHR) có thể chuyển sang **SPT (Shortest Path Tree) \`(S, G)\`** trực tiếp từ Source tới Receiver để tối ưu đường đi (SPT Switchover).
  - Các cách chỉ định RP: Static RP (\`ip pim rp-address <ip>\`), **Auto-RP** (Cisco), **BSR** (Bootstrap Router – chuẩn mở), **Anycast RP**.

\`\`\`
ip multicast-routing
ip pim rp-address 10.0.0.1
!
interface GigabitEthernet0/0
 ip pim sparse-mode
!
show ip mroute
show ip pim neighbor
show ip igmp groups
\`\`\`

> **Lưu ý thi:** Nhớ phân biệt: **\`(*, G)\`** = Shared Tree (qua RP), **\`(S, G)\`** = Source Tree / SPT (trực tiếp từ Source). **RPF Check** sử dụng bảng định tuyến **unicast** (RIB) để kiểm tra chiều ngược lại về Source/RP.`
    }
  ],
  keyCommands: [
    { cmd: 'show ntp status / show ntp associations', desc: 'Kiểm tra trạng thái đồng bộ NTP, stratum và server đang sync (*)' },
    { cmd: 'show ip nat translations', desc: 'Xem bảng ánh xạ Inside/Outside Local & Global đang hoạt động' },
    { cmd: 'show ip nat statistics', desc: 'Xem số lượng phiên NAT, hits/misses, trạng thái NAT pool' },
    { cmd: 'show standby brief', desc: 'Xem nhanh nhóm HSRP, Priority, State (Active/Standby), Virtual IP' },
    { cmd: 'show vrrp brief', desc: 'Xem trạng thái VRRP (Master/Backup), Priority và Virtual IP' },
    { cmd: 'show glbp brief', desc: 'Xem AVG, các AVF (Forwarder), Virtual IP và Virtual MAC của GLBP' },
    { cmd: 'standby version 2', desc: 'Chuyển HSRP sang phiên bản 2 (group 0–4095, multicast 224.0.0.102)' },
    { cmd: 'ip multicast-routing', desc: 'Bật định tuyến IPv4 Multicast toàn cục trên router' },
    { cmd: 'ip pim sparse-mode', desc: 'Bật PIM Sparse Mode (và IGMP) trên interface' },
    { cmd: 'show ip mroute', desc: 'Xem bảng định tuyến multicast (*, G) và (S, G), Incoming/Outgoing interface' },
    { cmd: 'show ip rpf <source-ip>', desc: 'Kiểm tra kết quả RPF check cho một địa chỉ nguồn multicast' }
  ],
  quiz: [
    { q: 'Trong NAT, địa chỉ IP công cộng đại diện cho một máy trạm nội bộ khi đi ra ngoài Internet được gọi là gì?', options: ['Inside Local', 'Inside Global', 'Outside Local', 'Outside Global'], answer: 1, explain: 'Inside Global là địa chỉ IP công cộng (đã được biên dịch) đại diện cho thiết bị nội bộ khi nhìn từ bên ngoài.' },
    { q: 'Thứ tự xử lý gói tin (Order of Operations) khi một gói tin đi từ Inside sang Outside qua router có cấu hình NAT là gì?', options: ['NAT trước, rồi kiểm tra Routing table', 'Kiểm tra Routing table trước, rồi mới thực hiện NAT', 'Chỉ thực hiện NAT mà không tra bảng định tuyến', 'Thực hiện song song'], answer: 1, explain: 'Chiều Inside → Outside: Routing trước rồi mới NAT. Chiều Outside → Inside: NAT trước rồi mới Routing.' },
    { q: 'So sánh HSRP, VRRP và GLBP, hai phát biểu nào sau đây là ĐÚNG? (Chọn 2)', options: ['VRRP bật tính năng Preempt theo mặc định', 'GLBP hỗ trợ cân bằng tải chủ động giữa các gateway trong cùng một group', 'HSRP là chuẩn mở của IETF', 'VRRP dùng địa chỉ multicast 224.0.0.102'], answer: [0, 1], explain: 'VRRP bật preempt mặc định (và là chuẩn mở, multicast 224.0.0.18). GLBP cân bằng tải qua cơ chế AVG/AVF.' },
    { q: 'Địa chỉ Virtual MAC "0000.0c9f.f00a" thuộc giao thức FHRP nào và số nhóm (group) là bao nhiêu?', options: ['HSRPv1, group 10', 'HSRPv2, group 10', 'VRRP, group 10', 'GLBP, group 10'], answer: 1, explain: 'HSRPv2 sử dụng định dạng MAC 0000.0c9f.fXXX; 00a (hex) = 10 (decimal).' },
    { q: 'Trong NTP, giá trị Stratum bằng 16 có ý nghĩa gì?', options: ['Đồng hồ nguyên tử kết nối trực tiếp', 'Nguồn đồng bộ chính xác nhất', 'Thiết bị chưa được đồng bộ thời gian (unsynchronized)', 'NTP Server có độ ưu tiên cao nhất'], answer: 2, explain: 'Stratum hợp lệ từ 1 đến 15; Stratum 16 báo hiệu thiết bị chưa đồng bộ được thời gian.' },
    { q: 'Cơ chế nào giúp PIM ngăn chặn routing loop đối với gói tin Multicast?', options: ['Split Horizon', 'RPF (Reverse Path Forwarding) Check dựa trên bảng định tuyến Unicast', 'Spanning Tree Protocol', 'AS_PATH'], answer: 1, explain: 'Router thực hiện RPF Check: gói multicast chỉ được chấp nhận nếu đến đúng interface mà bảng định tuyến unicast dùng để đi ngược về Source/RP.' },
    { q: 'Trong PIM Sparse Mode, ký hiệu "(*, G)" trong lệnh "show ip mroute" đại diện cho cây phân phối nào?', options: ['Source Tree / Shortest Path Tree (SPT)', 'Shared Tree đi qua Rendezvous Point (RP)', 'Cây Spanning Tree', 'Đường đi bị lỗi RPF'], answer: 1, explain: '(*, G) đại diện cho Shared Tree với gốc là RP; (S, G) đại diện cho Shortest Path Tree trực tiếp từ Source S.' },
    { q: 'Tính năng nào trên Switch Layer 2 giúp tránh việc flood gói tin Multicast ra tất cả các cổng trong cùng một VLAN?', options: ['PIM Sparse Mode', 'IGMP Snooping', 'DHCP Snooping', 'PortFast'], answer: 1, explain: 'IGMP Snooping cho phép switch nghe lén bản tin IGMP giữa host và router để chỉ forward multicast tới đúng các cổng có host đăng ký.' },
    { q: 'Phiên bản IGMP nào hỗ trợ Source-Specific Multicast (SSM), cho phép host chỉ định chính xác nguồn phát muốn nhận?', options: ['IGMPv1', 'IGMPv2', 'IGMPv3', 'PIM-DM'], answer: 2, explain: 'IGMPv3 bổ sung khả năng lọc theo địa chỉ nguồn (Include/Exclude source), là nền tảng cho SSM (232.0.0.0/8).' },
    { q: 'Một router HSRPv2 có priority 110 và cấu hình "standby 10 track 1 decrement 20". Khi object 1 bị down và router dự phòng có priority mặc định (100) kèm preempt, điều gì xảy ra?', options: ['Priority giảm xuống 90, router dự phòng chiếm quyền Active', 'Priority giảm xuống 90 nhưng không đổi Active', 'Priority giảm xuống 80 và tắt HSRP', 'Không có gì xảy ra vì decrement mặc định là 10'], answer: 0, explain: 'Priority mới = 110 − 20 = 90 < 100. Vì router dự phòng có preempt bật nên nó sẽ chiếm quyền Active.' }
  ]
};
