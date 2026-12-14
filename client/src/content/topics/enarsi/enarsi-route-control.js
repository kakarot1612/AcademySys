export default {
  id: 'enarsi-route-control',
  exam: 'ENARSI',
  domain: 'Layer 3 Technologies',
  title: 'Route control (Prefix-list, Route-map, PBR, Offset-list)',
  summary: 'Lọc và điều khiển định tuyến với prefix-list, route-map, distribute-list, chỉnh Administrative Distance, Policy-Based Routing (PBR), offset-list và giới thiệu uRPF.',
  order: 5,
  sections: [
    {
      heading: 'Prefix-List vs Access-List trong lọc route',
      body: `**IP Prefix-List** là công cụ chuẩn để khớp cả **địa chỉ mạng** lẫn **độ dài prefix (subnet mask)** — điều mà standard ACL không làm chính xác được.

Cú pháp: \`ip prefix-list <NAME> [seq <N>] {permit|deny} <network/len> [ge <min>] [le <max>]\`

Quy tắc quan trọng: \`len < ge <= le <= 32\` (nếu không có \`ge/le\`, khớp **chính xác** \`/len\`).

| Prefix-list | Ý nghĩa |
|---|---|
| \`0.0.0.0/0\` | Khớp **duy nhất** default route |
| \`0.0.0.0/0 le 32\` | Khớp **mọi** prefix (permit any) |
| \`0.0.0.0/0 ge 32\` | Khớp mọi host route (/32) |
| \`10.0.0.0/8 ge 24 le 26\` | Mọi subnet thuộc 10.0.0.0/8 có mask /24, /25 hoặc /26 |
| \`172.16.0.0/16 le 24\` | Mọi subnet thuộc 172.16.0.0/16 có mask từ /16 đến /24 |

\`\`\`
ip prefix-list ALLOW-BRANCH seq 10 deny 10.1.1.0/24
ip prefix-list ALLOW-BRANCH seq 20 permit 10.0.0.0/8 ge 24 le 24
ip prefix-list ALLOW-BRANCH seq 30 permit 0.0.0.0/0
\`\`\`

- Sequence tăng mặc định theo bước 5 (5, 10, 15...).
- Luôn có **implicit deny any** ở cuối.
- **Extended ACL trong lọc route** (BGP / distribute-list): phần *source* là network, phần *destination* là subnet mask (khó đọc, ít dùng ngoài bài thi cũ; ưu tiên prefix-list).

> **Lưu ý thi:** Câu hỏi hay gặp nhất là phân biệt \`0.0.0.0/0\` (chỉ default route) với \`0.0.0.0/0 le 32\` (mọi route).`,
    },
    {
      heading: 'Route-Map & Distribute-List',
      body: `**Route-Map** hoạt động như câu lệnh \`if (match) then (set)\` theo thứ tự sequence tăng dần (mặc định bước 10), có **implicit deny** ở cuối.

Logic đánh giá điều kiện \`match\`:
- **Cùng một dòng** \`match\` (ví dụ \`match ip address ACL1 ACL2\` hoặc \`match tag 10 20\`): toán tử **OR**.
- **Khác dòng** \`match\` (ví dụ \`match ip address prefix-list P1\` và \`match tag 10\`): toán tử **AND**.
- Một mệnh đề \`permit\` **không có lệnh match** → khớp tất cả.

\`\`\`
route-map FILTER-IN deny 10
 match ip address prefix-list BLOCK-NET
route-map FILTER-IN permit 20
 match ip address prefix-list PREFER-NET
 set metric 50
 set tag 200
route-map FILTER-IN permit 30
\`\`\`

**Distribute-List** lọc route vào/ra khỏi giao thức định tuyến:

| Giao thức | Hướng \`in\` | Hướng \`out\` |
|---|---|---|
| **EIGRP / RIP** (Distance Vector) | Lọc route trước khi đưa vào topology/RIB | Lọc route trước khi quảng bá ra neighbor |
| **OSPF** (Link-State) | **Chỉ lọc từ LSDB vào RIB cục bộ** (LSA vẫn flood sang router khác!) | **Chỉ áp dụng trên ASBR** cho route redistribute (không lọc LSA Type 1/2/3) |

\`\`\`
! Lọc route EIGRP nhận từ GigabitEthernet0/0 bằng prefix-list
router eigrp 100
 distribute-list prefix ALLOW-BRANCH in GigabitEthernet0/0
!
! Lọc route từ OSPF LSDB vào RIB cục bộ bằng route-map
router ospf 1
 distribute-list route-map OSPF-RIB-FILTER in
\`\`\`

> **Lưu ý thi:** \`distribute-list ... in\` trong OSPF **không ngăn router downstream nhận LSA**! Nếu router B chặn prefix vào RIB nhưng vẫn flood LSA sang router C, gói tin từ C gửi về B sẽ bị **blackhole** (drop tại B). Để lọc LSA thực sự trong OSPF phải dùng \`area X filter-list\` (trên ABR) hoặc \`summary-address ... not-advertise\` (trên ASBR).`,
    },
    {
      heading: 'Offset-List & Chỉnh Administrative Distance',
      body: `**Offset-List** (chỉ dùng cho Distance Vector: **EIGRP** và **RIP**) cộng thêm một giá trị vào metric của route khớp standard ACL (hoặc mọi route nếu ACL = 0) theo hướng \`in\` hoặc \`out\`.

\`\`\`
access-list 10 permit 10.20.0.0 0.0.255.255
router eigrp 100
 offset-list 10 in 50000 GigabitEthernet0/1
\`\`\`

- Giá trị offset trong EIGRP được cộng trực tiếp vào **delay** (nên ảnh hưởng cả FD và RD).
- Dùng để điều hướng traffic (path manipulation) mà không đổi bandwidth/delay cho toàn bộ interface.

**Chỉnh Administrative Distance (AD)** cho từng nguồn quảng bá hoặc từng prefix:

\`\`\`
! Tăng AD lên 120 cho các prefix khớp ACL 20 học từ neighbor 10.1.12.2 trong OSPF
router ospf 1
 distance 120 10.1.12.2 0.0.0.0 20
!
! Lưu ý: trong OSPF, tham số thứ 2 là OSPF Router-ID của router quảng bá LSA, KHÔNG phải IP interface!
! Trong EIGRP/RIP, tham số thứ 2 là IP nguồn của gói Update.
\`\`\`

- AD = **255** nghĩa là **không tin cậy → không bao giờ cài route vào RIB** (một cách lọc route ở tầng RIB).
- Trong EIGRP, lệnh \`distance <AD> <src-ip> <wildcard> <ACL>\` **chỉ áp dụng cho EIGRP internal routes**, không áp dụng cho EIGRP external (phải dùng \`distance eigrp <int> <ext>\`).`,
    },
    {
      heading: 'Policy-Based Routing (PBR) & Giới thiệu uRPF',
      body: `**PBR** cho phép định tuyến gói tin dựa trên chính sách (IP nguồn, port, protocol, kích thước gói, DSCP...) **trước khi** router tra bảng định tuyến thông thường.

\`\`\`
ip access-list extended WEB-FROM-VLAN10
 permit tcp 10.10.10.0 0.0.0.255 any eq 80 443
!
route-map PBR-WEB permit 10
 match ip address WEB-FROM-VLAN10
 set ip next-hop verify-availability 192.168.1.2 10 track 1
 set ip default next-hop 192.168.2.2
!
interface GigabitEthernet0/0
 ip policy route-map PBR-WEB
!
! Đối với traffic do CHÍNH router tạo ra (local traffic):
ip local policy route-map PBR-LOCAL
\`\`\`

**Khác biệt sống còn giữa \`set ip next-hop\` và \`set ip default next-hop\`:**
- \`set ip next-hop\`: kiểm tra PBR **trước**, nếu next-hop reachable thì đẩy đi ngay (bỏ qua RIB).
- \`set ip default next-hop\`: tra **RIB trước**; chỉ dùng PBR next-hop nếu RIB **không có route cụ thể** (tức chỉ có default route hoặc không có route).
- Nếu mệnh đề route-map là **\`deny\`** trong PBR: **không drop gói tin**, mà bỏ qua PBR và chuyển về định tuyến bình thường theo RIB! (Muốn drop gói tin bằng PBR phải dùng \`set interface Null0\` trong mệnh đề \`permit\`.)
- PBR áp dụng ở chiều **inbound** trên interface nhận traffic (hoặc \`ip local policy\` cho traffic tự sinh).

**Unicast Reverse Path Forwarding (uRPF — giới thiệu):**
Kiểm tra IP **nguồn** của gói tin đi vào interface dựa trên bảng **CEF** để chống IP spoofing:
- **Strict mode** (\`ip verify unicast source reachable-via rx\`): nguồn phải có trong FIB **và** interface đi ra tốt nhất phải trùng đúng interface nhận gói. (Dễ gây drop nếu có **asymmetric routing**!)
- **Loose mode** (\`ip verify unicast source reachable-via any\`): nguồn chỉ cần tồn tại trong FIB (qua bất kỳ interface nào, trừ Null0).`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Prefix-list không khớp subnet mong muốn | Nhầm \`0.0.0.0/0\` với \`0.0.0.0/0 le 32\`, sai \`ge/le\`, thiếu permit cuối | \`show ip prefix-list detail <name>\` (xem hit count) |
| Route-map chặn hết route hoặc không set thuộc tính | Quên mệnh đề \`permit\` cuối; đặt 2 điều kiện khác dòng (AND) thay vì cùng dòng (OR) | \`show route-map <name>\` |
| OSPF distribute-list in đã chặn nhưng traffic vẫn bị đen (blackhole) | Distribute-list chỉ lọc RIB cục bộ, LSA vẫn flood sang router khác | \`show ip ospf database\`, \`show ip route\` trên các router lân cận |
| Lệnh \`distance\` trong OSPF không có tác dụng | Nhập IP interface thay vì **OSPF Router-ID** của router quảng bá LSA | \`show ip ospf database router\`, \`show ip protocols\` |
| PBR không khớp traffic | Áp nhầm interface (phải áp chiều **inbound** trên interface nhận traffic), hoặc traffic do router tự sinh (cần \`ip local policy\`), hoặc ACL sai | \`show ip policy\`, \`show route-map\`, \`debug ip policy\` |
| PBR gửi gói tới next-hop bị chết gây mất mạng | Không dùng \`verify-availability\` kết hợp IP SLA / object tracking | \`show track\`, \`show route-map\` |
| Gói tin hợp lệ bị drop khi bật uRPF | Dùng Strict mode (\`rx\`) trong mạng có asymmetric routing hoặc thiếu CEF | \`show ip interface <if>\` (xem verification drops), \`show ip cef\` |`,
    },
  ],
  keyCommands: [
    { cmd: 'ip prefix-list P1 seq 10 permit 10.0.0.0/8 ge 24 le 26', desc: 'Tạo prefix-list khớp các subnet /24 đến /26 trong 10.0.0.0/8' },
    { cmd: 'show ip prefix-list detail', desc: 'Xem chi tiết prefix-list và số lần khớp (hit count)' },
    { cmd: 'show route-map [name]', desc: 'Xem các mệnh đề match/set và bộ đếm khớp của route-map' },
    { cmd: 'distribute-list prefix P1 in GigabitEthernet0/0', desc: 'Lọc route nhận vào trên interface bằng prefix-list' },
    { cmd: 'offset-list 10 in 50000 GigabitEthernet0/1', desc: 'Cộng thêm offset vào metric của route EIGRP/RIP' },
    { cmd: 'ip policy route-map PBR-MAP', desc: 'Áp dụng PBR chiều inbound trên interface' },
    { cmd: 'ip local policy route-map PBR-LOCAL', desc: 'Áp dụng PBR cho traffic do chính router khởi tạo' },
    { cmd: 'show ip policy', desc: 'Xem interface nào đang áp dụng PBR route-map nào' },
    { cmd: 'debug ip policy', desc: 'Theo dõi từng gói tin khớp hoặc bị bỏ qua bởi PBR' },
    { cmd: 'ip verify unicast source reachable-via rx', desc: 'Bật uRPF Strict mode trên interface' },
  ],
  quiz: [
    {
      q: 'Prefix-list "ip prefix-list TEST permit 10.0.0.0/8 ge 24 le 25" sẽ khớp với những prefix nào? (Chọn 2)',
      options: ['10.1.0.0/16', '10.1.2.0/24', '10.1.2.128/25', '10.1.2.0/26', '10.0.0.0/8'],
      answer: [1, 2],
      explain: 'Prefix phải nằm trong 10.0.0.0/8 và có độ dài mask từ 24 đến 25 → chỉ /24 và /25 khớp.',
    },
    {
      q: 'Mệnh đề "ip prefix-list ONLY-DEF permit 0.0.0.0/0" khớp với những route nào?',
      options: ['Mọi route IPv4', 'Chỉ duy nhất default route 0.0.0.0/0', 'Mọi host route /32', 'Không khớp route nào'],
      answer: 1,
      explain: 'Không có ge/le nghĩa là khớp chính xác độ dài /0 → chỉ default route. Muốn khớp mọi route phải dùng "0.0.0.0/0 le 32".',
    },
    {
      q: 'Trên router OSPF R2 (nằm giữa R1 và R3), kỹ sư cấu hình "distribute-list prefix BLOCK-10 in" để chặn 10.1.1.0/24 từ R1. Điều gì xảy ra trên R2 và R3?',
      options: ['Cả R2 và R3 đều không có 10.1.1.0/24 trong RIB', 'R2 không cài 10.1.1.0/24 vào RIB nhưng vẫn flood LSA sang R3, khiến R3 cài route qua R2 và gây blackhole', 'LSA bị chặn ngay tại R2', 'OSPF neighbor giữa R2 và R3 bị reset'],
      answer: 1,
      explain: 'Trong OSPF, distribute-list in chỉ chặn cài từ LSDB vào RIB cục bộ; LSA vẫn được flood bình thường sang neighbor.',
    },
    {
      q: 'Trong một mệnh đề route-map PBR: "route-map PBR deny 10 / match ip address 101". Điều gì xảy ra với gói tin khớp ACL 101?',
      options: ['Gói tin bị drop', 'Gói tin bỏ qua PBR và được định tuyến bình thường theo bảng định tuyến (RIB)', 'Gói tin bị gửi tới Null0', 'Router gửi ICMP Unreachable'],
      answer: 1,
      explain: 'Mệnh đề deny trong PBR không drop gói tin mà đưa gói tin trở về quá trình định tuyến thông thường (normal routing).',
    },
    {
      q: 'Sự khác nhau giữa "set ip next-hop" và "set ip default next-hop" trong PBR là gì?',
      options: ['Không có khác biệt', 'set ip next-hop ghi đè RIB trước; set ip default next-hop chỉ áp dụng nếu RIB không có route cụ thể tới đích', 'set ip default next-hop luôn được ưu tiên hơn', 'set ip next-hop chỉ dùng cho traffic local'],
      answer: 1,
      explain: 'set ip next-hop kiểm tra PBR trước khi tra RIB; set ip default next-hop tra RIB trước và chỉ can thiệp khi không có route cụ thể trong RIB.',
    },
    {
      q: 'Kỹ sư test PBR bằng lệnh ping ngay trên chính router đã áp "ip policy route-map PBR-WEB" trên G0/0, nhưng ping không đi theo đường PBR. Tại sao?',
      options: ['ICMP không hỗ trợ PBR', 'Traffic do chính router sinh ra không đi qua interface inbound PBR, cần lệnh "ip local policy route-map"', 'Phải bật CEF', 'Thiếu verify-availability'],
      answer: 1,
      explain: 'Interface-level PBR chỉ xử lý transit traffic đi vào interface đó. Traffic tự sinh trên router cần "ip local policy route-map".',
    },
    {
      q: 'Trong route-map sau, điều kiện để một route khớp sequence 10 là gì?\nroute-map RM permit 10\n match ip address prefix-list P1\n match tag 100 200',
      options: ['Khớp P1 HOẶC có tag 100 HOẶC có tag 200', 'Khớp P1 VÀ có tag là 100 hoặc 200', 'Khớp P1 VÀ có cả hai tag 100 và 200', 'Không bao giờ khớp'],
      answer: 1,
      explain: 'Cùng một dòng match (tag 100 200) là OR; hai dòng match khác nhau (prefix-list và tag) là AND.',
    },
    {
      q: 'Kỹ sư muốn tăng AD của route 10.5.5.0/24 học từ OSPF neighbor (IP interface 10.1.12.2, OSPF Router-ID 2.2.2.2) lên 130. Lệnh đúng dưới "router ospf 1"?',
      options: ['distance 130 10.1.12.2 0.0.0.0 ACL-5', 'distance 130 2.2.2.2 0.0.0.0 ACL-5', 'distance ospf 130 2.2.2.2', 'offset-list ACL-5 in 130'],
      answer: 1,
      explain: 'Trong OSPF, tham số địa chỉ nguồn của lệnh distance là OSPF Router-ID của router phát sinh LSA (Advertising Router), không phải IP interface.',
    },
    {
      q: 'Lệnh "offset-list" hỗ trợ những giao thức định tuyến nào? (Chọn 2)',
      options: ['OSPF', 'EIGRP', 'RIP', 'BGP', 'IS-IS'],
      answer: [1, 2],
      explain: 'Offset-list chỉ hoạt động với các giao thức Distance Vector là EIGRP và RIP.',
    },
    {
      q: 'Sau khi bật "ip verify unicast source reachable-via rx" trên cổng WAN kết nối đa hướng (multihomed), một số kết nối hợp lệ bị drop. Nguyên nhân và cách khắc phục?',
      options: ['Strict uRPF drop gói do asymmetric routing; chuyển sang Loose mode (reachable-via any)', 'Cần tắt CEF', 'uRPF không hỗ trợ IPv4', 'Cần thêm default route tới Null0'],
      answer: 0,
      explain: 'Strict uRPF yêu cầu đường về nguồn phải đúng interface nhận gói; trong mạng multihomed có định tuyến bất đối xứng, cần dùng Loose mode (any).',
    },
  ],
};
