export default {
  id: 'enarsi-ospf',
  exam: 'ENARSI',
  domain: 'Layer 3 Technologies',
  title: 'OSPF nâng cao & troubleshooting',
  summary: 'LSA type 1-7, các loại area (stub, totally stubby, NSSA), virtual link, summarization, authentication, network type mismatch và OSPFv3 — tập trung troubleshooting.',
  order: 2,
  sections: [
    {
      heading: 'Adjacency: điều kiện & các trạng thái',
      body: `Trạng thái neighbor: **Down → Init → 2-Way → ExStart → Exchange → Loading → Full**. Trên segment broadcast, DROther–DROther dừng ở **2-WAY** (bình thường).

Tham số **phải khớp** trong Hello:

| Tham số | Lỗi khi sai |
|---|---|
| Area ID | Không lên neighbor, log *mismatched area ID* |
| Hello / Dead interval | Không lên neighbor |
| Subnet + mask (trừ point-to-point) | Không lên neighbor |
| Authentication type + key | Không lên neighbor |
| Stub area flag (E-bit / N-bit) | Không lên neighbor |
| **MTU** | Kẹt ở **EXSTART/EXCHANGE** (kiểm tra trong DBD) |
| Router ID duy nhất | Log *duplicate router-id*, adjacency lỗi |
| Network type tương thích | Có thể Full nhưng không có route / next-hop sai |

Các trạng thái "kẹt" và ý nghĩa:
- **Init**: nhận Hello của neighbor nhưng không thấy RID của mình trong đó → traffic một chiều (ACL chặn 224.0.0.5 một phía, Layer 2 một chiều).
- **2-Way** giữa hai DROther: bình thường. Giữa router với DR: bất thường. Nếu cả hai có priority 0 → không có DR → kẹt 2-Way.
- **ExStart/Exchange**: MTU mismatch (\`ip ospf mtu-ignore\` là workaround), hoặc trùng RID.
- **Loading**: LSA request bị hỏng/bị drop (hiếm, liên quan MTU hoặc LSA corrupt).

Passive interface: không gửi Hello nhưng prefix vẫn được quảng bá.

> **Lưu ý thi:** DR/BDR election **không preempt**. Thay đổi priority chỉ có tác dụng sau khi \`clear ip ospf process\` hoặc DR hiện tại down.`,
    },
    {
      heading: 'LSA types & area types',
      body: `| LSA | Tên | Tạo bởi | Phạm vi | Mã route |
|---|---|---|---|---|
| 1 | Router | Mọi router | Trong area | O |
| 2 | Network | DR | Trong area | O |
| 3 | Summary | ABR | Liên area | O IA |
| 4 | ASBR Summary | ABR | Liên area (chỉ đường tới ASBR) | — |
| 5 | AS External | ASBR | Toàn OSPF domain (trừ stub/NSSA) | O E1 / O E2 |
| 7 | NSSA External | ASBR trong NSSA | Chỉ trong NSSA; ABR dịch 7→5 | O N1 / O N2 |

**Area types:**

| Area | Type 3 | Type 4/5 | Type 7 | Default route |
|---|---|---|---|---|
| Normal | Có | Có | Không | Không tự động |
| Stub | Có | **Không** | Không | ABR tự inject 0.0.0.0 (type 3) |
| Totally stubby | **Không** (trừ default) | Không | Không | ABR inject default (type 3) |
| NSSA | Có | Không | Có | **Không tự động** — cần \`area X nssa default-information-originate\` |
| Totally NSSA | Không | Không | Có | ABR tự inject default (type 3) |

\`\`\`
! Stub: cấu hình trên MỌI router trong area
router ospf 1
 area 10 stub
! Totally stubby: thêm no-summary trên ABR
 area 10 stub no-summary
! NSSA / Totally NSSA
 area 20 nssa
 area 20 nssa no-summary
 area 20 nssa default-information-originate
\`\`\`

- Mọi router trong area phải đồng ý stub/NSSA flag, nếu không neighbor không lên.
- Area 0 không thể là stub. Virtual link không thể đi qua stub/NSSA.
- E2 (mặc định): metric không đổi trong domain. E1: cộng thêm cost nội bộ. Ưu tiên: **O > O IA > E1 > E2** (N1/N2 tương tự E1/E2).
- Lệnh \`default-information-originate\` cần route default trong RIB, trừ khi thêm \`always\`.

> **Lưu ý thi:** Router trong NSSA không thấy route O E2 nhưng có thể có O N2. Nếu ABR NSSA có nhiều ABR, chỉ ABR có RID cao nhất dịch type 7 → type 5.`,
    },
    {
      heading: 'Network types & lỗi mismatch',
      body: `| Network type | DR/BDR | Hello/Dead | Neighbor | Mặc định trên |
|---|---|---|---|---|
| broadcast | Có | 10/40 | Tự động (multicast) | Ethernet |
| non-broadcast | Có | 30/120 | Lệnh \`neighbor\` | Frame Relay physical |
| point-to-point | Không | 10/40 | Tự động | Serial HDLC/PPP, GRE tunnel |
| point-to-multipoint | Không | 30/120 | Tự động | — (cấu hình tay), quảng bá /32 host route |
| point-to-multipoint non-broadcast | Không | 30/120 | Lệnh \`neighbor\` | — |
| loopback | — | — | — | Loopback (quảng bá /32) |

Mismatch phổ biến:
- **broadcast ↔ point-to-point**: timer giống nhau (10/40) nên **lên FULL**, nhưng một bên chờ DR còn bên kia không → LSA không nhất quán, route không được cài vào RIB. \`show ip ospf database\` thấy LSA nhưng thiếu route.
- **broadcast ↔ non-broadcast**: timer khác → không lên neighbor.
- Loopback quảng bá /32 dù cấu hình /24 → dùng \`ip ospf network point-to-point\` trên loopback để quảng bá đúng mask.

\`\`\`
interface GigabitEthernet0/0
 ip ospf network point-to-point
 ip ospf hello-interval 10
 ip ospf priority 0
\`\`\`

> **Lưu ý thi:** DMVPN phase 2/3 với OSPF: dùng **broadcast** (hub làm DR, spoke priority 0) hoặc **point-to-multipoint** (phase 3/hub summary). Phase 1 có thể dùng point-to-multipoint. Tunnel mặc định là point-to-point → chỉ một neighbor, flapping khi có nhiều spoke.`,
    },
    {
      heading: 'Virtual link & summarization',
      body: `**Virtual link** nối area không tiếp giáp area 0 (hoặc nối area 0 bị chia đôi) qua một **transit area** (không được là stub/NSSA). Cấu hình trên hai ABR, tham chiếu **router-id** của nhau:

\`\`\`
! ABR1 (RID 1.1.1.1) và ABR2 (RID 2.2.2.2), transit area 1
R1(config-router)# area 1 virtual-link 2.2.2.2
R2(config-router)# area 1 virtual-link 1.1.1.1
! Nếu area 0 dùng authentication, virtual link cũng cần
R1(config-router)# area 1 virtual-link 2.2.2.2 message-digest-key 1 md5 cisco
\`\`\`

Kiểm tra: \`show ip ospf virtual-links\` (state phải UP, adjacency FULL). Virtual link thuộc **area 0**, nên area 0 authentication áp dụng cho nó.

**Summarization:**

| Loại | Vị trí | Lệnh |
|---|---|---|
| Inter-area (LSA 3) | ABR | \`area 1 range 10.1.0.0 255.255.252.0 [not-advertise] [cost X]\` |
| External (LSA 5/7) | ASBR (hoặc ABR NSSA khi dịch 7→5) | \`summary-address 172.16.0.0 255.255.0.0 [not-advertise]\` |

- Cả hai tạo route **Null0** (discard route) trên router tổng hợp.
- \`area range\` phải được cấu hình trên ABR và area ID là area **chứa** các subnet con.
- Filtering: \`area X filter-list prefix NAME in|out\` (lọc LSA 3 trên ABR), \`distribute-list ... in\` chỉ lọc vào RIB (LSA vẫn trong LSDB).

> **Lưu ý thi:** \`distribute-list in\` trên router OSPF không chặn LSA lan truyền — các router phía sau vẫn có route. Muốn chặn quảng bá liên area phải lọc type 3 trên ABR.`,
    },
    {
      heading: 'Authentication & OSPFv3',
      body: `**OSPFv2 authentication:** type 0 (none), type 1 (plain text), type 2 (MD5), và HMAC-SHA (key chain, IOS 15.4+).

\`\`\`
! MD5 trên interface
interface GigabitEthernet0/0
 ip ospf authentication message-digest
 ip ospf message-digest-key 1 md5 cisco123
! Hoặc bật cho cả area
router ospf 1
 area 0 authentication message-digest
! HMAC-SHA với key chain
key chain OSPF
 key 1
  key-string S3cret
  cryptographic-algorithm hmac-sha-256
interface GigabitEthernet0/0
 ip ospf authentication key-chain OSPF
\`\`\`

\`debug ip ospf adj\` hiển thị *Mismatched Authentication type* hoặc *Mismatched Authentication Key*. Lệnh interface ghi đè cấu hình area.

**OSPFv3** (RFC 5340):
- Chạy trực tiếp trên IPv6, dùng link-local làm nguồn và next-hop; multicast FF02::5 (all routers), FF02::6 (DR).
- Cấu hình per-interface; router-id 32-bit bắt buộc (nếu không có IPv4).
- LSA mới: **type 8 (Link)**, **type 9 (Intra-Area-Prefix)**; type 3 đổi tên Inter-Area-Prefix, type 4 Inter-Area-Router. Prefix tách khỏi LSA 1/2.
- Authentication dựa trên **IPsec** (AH/ESP) hoặc trailer authentication (RFC 7166).
- **Address-family OSPFv3** cho phép chở cả IPv4 và IPv6 (mỗi AF một instance).

\`\`\`
ipv6 unicast-routing
router ospfv3 1
 router-id 1.1.1.1
 address-family ipv6 unicast
 exit-address-family
interface GigabitEthernet0/0
 ipv6 address 2001:DB8:12::1/64
 ospfv3 1 ipv6 area 0
 ! hoặc kiểu cũ: ipv6 ospf 1 area 0
 ospfv3 authentication ipsec spi 256 sha1 0123456789ABCDEF0123456789ABCDEF01234567
\`\`\`

Kiểm tra: \`show ospfv3 neighbor\`, \`show ipv6 ospf neighbor\`, \`show ospfv3 database\`, \`show ipv6 route ospf\`.`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân | Lệnh kiểm tra |
|---|---|---|
| Không có neighbor | Area, hello/dead, subnet, auth, stub flag mismatch; passive; ACL chặn 224.0.0.5/6 | \`show ip ospf interface\`, \`debug ip ospf hello\`, \`debug ip ospf adj\` |
| Kẹt INIT | Hello một chiều (ACL, L2) | \`show ip ospf neighbor\`, \`show access-lists\` |
| Kẹt EXSTART/EXCHANGE | MTU mismatch, trùng RID | \`show interface\` (MTU), \`show ip ospf\` |
| Kẹt 2-WAY với DR | Cả hai priority 0 / không có DR | \`show ip ospf interface\` (Priority, DR) |
| FULL nhưng thiếu route | Network type mismatch (broadcast vs p2p), distribute-list in, route khác AD tốt hơn | \`show ip ospf database\`, \`show ip ospf interface\`, \`show ip protocols\` |
| Thiếu route inter-area | Area không nối area 0, area range/filter-list trên ABR, virtual link down | \`show ip ospf border-routers\`, \`show ip ospf virtual-links\` |
| Thiếu route external | Area là stub/totally stub, NSSA ABR không dịch, ASBR không có type 4 | \`show ip ospf database external\`, \`show ip ospf database nssa-external\` |
| Không có default route trong NSSA | Thiếu \`nssa default-information-originate\` | \`show ip ospf database summary 0.0.0.0\` |
| Loopback hiện /32 | Network type loopback | \`ip ospf network point-to-point\` |
| Path chọn sai | Cost (reference-bandwidth không đồng nhất), E1/E2, IA vs intra | \`show ip ospf interface brief\`, \`auto-cost reference-bandwidth\` |

> **Lưu ý thi:** \`auto-cost reference-bandwidth\` phải đồng nhất trên toàn domain, nếu không chọn đường không tối ưu (không làm mất neighbor).`,
    },
  ],
  keyCommands: [
    { cmd: 'show ip ospf neighbor [detail]', desc: 'Trạng thái neighbor, DR/BDR, dead time' },
    { cmd: 'show ip ospf interface [brief]', desc: 'Area, network type, cost, timers, priority, auth' },
    { cmd: 'show ip ospf database [router|network|summary|external|nssa-external]', desc: 'Xem LSDB theo loại LSA' },
    { cmd: 'show ip ospf border-routers', desc: 'Đường tới ABR/ASBR' },
    { cmd: 'show ip ospf virtual-links', desc: 'Trạng thái virtual link' },
    { cmd: 'show ip ospf', desc: 'Router ID, area type, SPF, reference bandwidth' },
    { cmd: 'show ip protocols', desc: 'Network, passive, distance, distribute-list' },
    { cmd: 'debug ip ospf adj', desc: 'Lỗi adjacency: auth, MTU, DBD' },
    { cmd: 'debug ip ospf hello', desc: 'Mismatch hello/dead, area, mask, stub flag' },
    { cmd: 'area 1 range 10.1.0.0 255.255.252.0', desc: 'Summarize inter-area trên ABR' },
    { cmd: 'summary-address 172.16.0.0 255.255.0.0', desc: 'Summarize external trên ASBR' },
    { cmd: 'area 1 virtual-link 2.2.2.2', desc: 'Tạo virtual link qua transit area 1' },
    { cmd: 'ip ospf network point-to-point', desc: 'Đổi network type' },
    { cmd: 'show ospfv3 neighbor', desc: 'Neighbor OSPFv3' },
  ],
  quiz: [
    {
      q: 'R1 và R2 kẹt ở trạng thái EXSTART. Nguyên nhân phổ biến nhất?',
      options: ['Hello timer mismatch', 'MTU mismatch trên interface', 'Area ID mismatch', 'Authentication mismatch'],
      answer: 1,
      explain: 'MTU được kiểm tra trong DBD → kẹt ExStart/Exchange. Hello/area/auth mismatch thì không vượt qua Init/2-Way.',
    },
    {
      q: 'R1 thấy R2 ở trạng thái INIT, trong khi R2 không thấy R1. Nguyên nhân khả dĩ?',
      options: ['MTU mismatch', 'ACL trên R1 chặn gói OSPF đi ra hoặc R2 chặn gói vào', 'Network type mismatch', 'Router-id trùng'],
      answer: 1,
      explain: 'INIT nghĩa là nhận Hello của neighbor nhưng neighbor chưa thấy mình — giao tiếp một chiều.',
    },
    {
      q: 'R1 (Gi0/0, ip ospf network point-to-point) và R2 (Gi0/0, mặc định broadcast) nối nhau. Kết quả?',
      options: ['Không lên neighbor do timer khác', 'Lên FULL nhưng route có thể không được cài đặt đúng', 'Kẹt ExStart', 'Hoạt động bình thường hoàn toàn'],
      answer: 1,
      explain: 'Cả hai dùng 10/40 nên lên FULL, nhưng một bên mong đợi DR (LSA type 2) còn bên kia không → SPF không xây được đường, thiếu route.',
    },
    {
      q: 'Area 20 là NSSA. Router trong area 20 không có default route. Cần cấu hình gì trên ABR?',
      options: ['area 20 stub', 'area 20 nssa default-information-originate', 'default-information-originate always', 'area 20 range 0.0.0.0 0.0.0.0'],
      answer: 1,
      explain: 'NSSA thường không tự sinh default route; dùng nssa default-information-originate (sinh type 7 default) hoặc nssa no-summary (type 3 default).',
    },
    {
      q: 'Loại LSA nào KHÔNG tồn tại trong totally stubby area? (Chọn 2)',
      options: ['Type 1', 'Type 3 (trừ default route)', 'Type 5', 'Type 2'],
      answer: [1, 2],
      explain: 'Totally stubby chặn type 3 (trừ default), 4, 5. Type 1/2 luôn có trong area.',
    },
    {
      q: 'Area 2 chỉ nối với area 1, không nối area 0. Giải pháp và điều kiện đúng?',
      options: ['Virtual link qua area 1, area 1 không được là stub/NSSA', 'Virtual link qua area 1, cấu hình bằng IP interface', 'Cấu hình area 2 thành stub', 'Dùng area range'],
      answer: 0,
      explain: 'Virtual link cấu hình bằng router-id của ABR đối diện, transit area không được là stub/NSSA.',
    },
    {
      q: 'Hai router trên Ethernet đều đặt ip ospf priority 0. Trạng thái neighbor sẽ là?',
      options: ['FULL', '2-WAY', 'EXSTART', 'DOWN'],
      answer: 1,
      explain: 'Không router nào đủ điều kiện làm DR/BDR, nên không hình thành adjacency đầy đủ; dừng ở 2-WAY.',
    },
    {
      q: 'Kỹ sư cấu hình "distribute-list 10 in" trên R2 để chặn 10.1.1.0/24. R3 nằm sau R2 (cùng area). R3 có route 10.1.1.0/24 không?',
      options: ['Không, LSA bị chặn', 'Có, vì distribute-list in chỉ lọc vào RIB của R2, LSA vẫn được flood', 'Chỉ nếu R3 là ABR', 'Có, nhưng next-hop là Null0'],
      answer: 1,
      explain: 'Distribute-list in trong OSPF không ảnh hưởng LSDB/flooding, chỉ lọc route vào RIB local.',
    },
    {
      q: 'Loopback 10.10.10.1/24 được quảng bá vào OSPF nhưng router khác thấy 10.10.10.1/32. Sửa thế nào?',
      options: ['ip ospf network point-to-point trên loopback', 'area range trên ABR', 'Thêm lệnh network với wildcard 0.0.0.255', 'ip ospf cost 1'],
      answer: 0,
      explain: 'Network type loopback luôn quảng bá host route /32; đổi sang point-to-point để quảng bá đúng mask.',
    },
    {
      q: 'OSPFv3 sử dụng loại LSA mới nào để mang prefix IPv6 trong area và thông tin link-local? (Chọn 2)',
      options: ['Type 8 Link LSA', 'Type 9 Intra-Area-Prefix LSA', 'Type 6 Group Membership LSA', 'Type 11 Opaque'],
      answer: [0, 1],
      explain: 'OSPFv3 tách prefix khỏi LSA 1/2: Link LSA (8) có link-local và prefix trên link; Intra-Area-Prefix LSA (9) mang prefix trong area.',
    },
    {
      q: 'Area 0 dùng MD5 authentication (area 0 authentication message-digest). Virtual link qua area 1 không lên. Nguyên nhân?',
      options: ['Area 1 phải là NSSA', 'Virtual link thuộc area 0 nên cũng cần cấu hình authentication', 'Virtual link không hỗ trợ MD5', 'Cần network type point-to-multipoint'],
      answer: 1,
      explain: 'Virtual link là một phần của area 0; authentication area 0 áp dụng nên phải cấu hình key trên virtual link.',
    },
    {
      q: 'Thứ tự ưu tiên route OSPF tới cùng một prefix (cùng mask)?',
      options: ['E1 > E2 > IA > Intra', 'Intra-area > Inter-area > E1 > E2', 'Inter-area > Intra-area > E2 > E1', 'Chọn theo cost thấp nhất bất kể loại'],
      answer: 1,
      explain: 'OSPF luôn ưu tiên loại path: O > O IA > E1/N1 > E2/N2, sau đó mới so cost.',
    },
  ],
};
