export default {
  id: 'encor-ospf',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'OSPFv2 & OSPFv3: Neighbor, DR/BDR, Network Types, LSA & Areas',
  summary: 'Trạng thái neighbor OSPF, bầu chọn DR/BDR, các kiểu mạng, các loại LSA (1–7), phân vùng Area, tính Cost, Timers và OSPFv3.',
  order: 7,
  sections: [
    {
      heading: 'OSPF Neighbor States và điều kiện hình thành Adjacency',
      body: `**OSPF** (Open Shortest Path First – RFC 2328 cho v2, RFC 5340 cho v3) là giao thức **Link-State** dùng thuật toán **SPF (Dijkstra)**, chạy trên **IP protocol 89**, **AD = 110**.
- Địa chỉ multicast: **224.0.0.5** (AllSPFRouters) & **224.0.0.6** (AllDRouters); IPv6 là **FF02::5** và **FF02::6**.

**7 trạng thái Neighbor OSPF:**
| Trạng thái | Diễn biến |
|---|---|
| **1. Down** | Chưa nhận Hello từ neighbor |
| **2. Init** | Đã nhận Hello nhưng chưa thấy Router ID của chính mình trong gói Hello đó |
| **3. 2-Way** | Đã thấy Router ID của mình trong Hello → giao tiếp 2 chiều OK; **bầu DR/BDR tại đây** (DROTHER với nhau dừng ở 2-Way) |
| **4. ExStart** | Thỏa thuận Master/Slave (Router ID cao hơn làm Master) và số thứ tự DD sequence |
| **5. Exchange** | Trao đổi gói **DBD (Database Description)** tóm tắt LSDB |
| **6. Loading** | Gửi **LSR** (yêu cầu LSA thiếu), nhận **LSU** (chứa LSA), xác nhận **LSAck** |
| **7. Full** | LSDB đã đồng bộ hoàn toàn |

*(Trạng thái **Attempt** chỉ xuất hiện trên mạng NBMA cấu hình neighbor tĩnh).*

**Điều kiện bắt buộc để lên FULL Adjacency:**
1. Cùng **Area ID** và cùng **Area type** (Stub/NSSA flag khớp).
2. Cùng **Hello interval** và **Dead interval** (khác EIGRP!).
3. Cùng **Subnet mask** (trên mạng multi-access) và cùng **Authentication**.
4. **Router ID phải duy nhất** (khác nhau).
5. **MTU phải khớp** (nếu lệch MTU → kẹt ở trạng thái **ExStart/Exchange**; khắc phục tạm bằng \`ip ospf mtu-ignore\`).
6. Không bật \`passive-interface\` và không lệch Network Type gây mất bầu DR/BDR.

> **Lưu ý thi:** Kẹt ở **INIT** → thường do ACL chặn chiều về hoặc lỗi layer 1/2 một chiều. Kẹt ở **2-WAY** → bình thường giữa 2 DROTHER, hoặc lỗi cả 2 bên đều đặt \`priority 0\`. Kẹt ở **EXSTART/EXCHANGE** → 99% do **lệch MTU**.`
    },
    {
      heading: 'Bầu chọn DR/BDR và các OSPF Network Types',
      body: `Trên mạng multi-access (Ethernet), OSPF bầu **DR (Designated Router)** và **BDR (Backup DR)** để giảm số lượng adjacency từ *n(n-1)/2* xuống còn tuyến tính.

**Quy tắc bầu chọn DR/BDR:**
1. **OSPF Interface Priority** cao nhất (mặc định **1**, phạm vi 0–255; **priority = 0** là không bao giờ tham gia bầu DR/BDR).
2. Hòa priority → **Router ID cao nhất** (ưu tiên: cấu hình tay \`router-id\` → IP cao nhất trên Loopback up → IP cao nhất trên interface vật lý up).
3. **Không có tính preempt (Non-preemptive)**: Router mới có priority cao hơn cắm vào sẽ **không** cướp quyền DR/BDR cho đến khi DR/BDR hiện tại chết hoặc chạy \`clear ip ospf process\`.

**Bảng so sánh OSPF Network Types:**
| Network Type | Mặc định trên | Hello / Dead | Bầu DR/BDR? | Tự tìm neighbor? | Đổi Next-Hop? |
|---|---|---|---|---|---|
| **Broadcast** | Ethernet | 10s / 40s | Có | Có (224.0.0.5) | Không |
| **Point-to-Point** | Serial (HDLC/PPP), GRE | 10s / 40s | **Không** | Có (224.0.0.5) | Không |
| **Non-Broadcast (NBMA)** | Frame Relay vật lý | 30s / 120s | Có | Không (cấu hình \`neighbor\`) | Không |
| **Point-to-Multipoint** | Cấu hình tay | 30s / 120s | **Không** | Có | Có |
| **Loopback** | Interface Loopback | N/A | Không | N/A | Quảng bá /32 |

\`\`\`
interface GigabitEthernet0/0
 ip ospf network point-to-point    ! Bỏ bầu DR/BDR trên link 2 router → hội tụ nhanh hơn
 ip ospf priority 100
 ip ospf hello-interval 5
 ip ospf dead-interval 20
\`\`\`

> **Lưu ý thi:** Nếu một đầu là **Broadcast** và đầu kia là **Point-to-Point**, hai router **vẫn lên FULL** (vì cùng timer 10/40s) nhưng **KHÔNG cài route vào RIB** do sai cấu trúc LSA (Network LSA vs Router LSA). Interface Loopback mặc định quảng bá là **/32**; muốn quảng bá đúng mask thật phải đổi sang \`ip ospf network point-to-point\`.`
    },
    {
      heading: 'Các loại LSA (Type 1–7) và Thiết kế Multi-Area',
      body: `**Phân vùng OSPF:** Mọi area không phải backbone đều phải kết nối trực tiếp tới **Area 0 (Backbone)** qua **ABR (Area Border Router)** để tránh routing loop giữa các area.

| LSA Type | Tên | Ai tạo ra? | Phạm vi flood | Ký hiệu trong RIB |
|---|---|---|---|---|
| **Type 1** | Router LSA | Mọi router | Trong cùng 1 Area | \`O\` |
| **Type 2** | Network LSA | **DR** trên multi-access | Trong cùng 1 Area | \`O\` |
| **Type 3** | Summary LSA | **ABR** | Sang các Area khác | \`O IA\` |
| **Type 4** | ASBR Summary LSA | **ABR** | Sang Area khác (chỉ đường tới ASBR) | (Hỗ trợ tính E1/E2) |
| **Type 5** | External LSA | **ASBR** (redistribution) | Toàn bộ OSPF domain (trừ Stub/NSSA) | \`O E2\` (mặc định) / \`O E1\` |
| **Type 7** | NSSA External LSA | ASBR trong **NSSA** | Chỉ trong NSSA (ABR dịch sang Type 5) | \`O N2\` / \`O N1\` |

**So sánh các loại Special Area:**
| Loại Area | Chặn LSA | Default Route tự động? |
|---|---|---|
| **Standard** | Không | Không |
| **Stub** | Type 4, 5 | Có (Type 3 từ ABR) |
| **Totally Stubby** *(Cisco)* | Type 3, 4, 5 | Có (Type 3 từ ABR) |
| **NSSA** | Type 4, 5 (dùng Type 7 thay thế) | Không (cần \`default-information-originate\`) |
| **Totally NSSA** *(Cisco)* | Type 3, 4, 5 | Có (Type 3 từ ABR) |

**Thứ tự ưu tiên chọn đường OSPF (trước khi xét Cost):**
\`O (Intra-Area) > O IA (Inter-Area) > O E1 > O E2 > O N1 > O N2\`

> **Lưu ý thi:** **O E2** (mặc định) chỉ tính **external cost** (mặc định 20), không cộng internal cost; **O E1** cộng cả external + internal cost. Nếu 2 đường O E2 cùng external cost thì mới so tiếp internal cost tới ASBR.`
    },
    {
      heading: 'Tính toán Cost, Summarization và Cấu hình OSPFv2 / OSPFv3',
      body: `**Công thức tính OSPF Cost:**
\`Cost = Reference Bandwidth / Interface Bandwidth\` (làm tròn xuống, tối thiểu = 1).
- Reference Bandwidth mặc định là **100 Mbps** → FastEthernet (100M), GigabitEthernet (1G) và 10G đều có **Cost = 1**!
- **Khắc phục**: tăng \`auto-cost reference-bandwidth <Mbps>\` đồng nhất trên **tất cả** router trong domain (ví dụ \`100000\` cho mạng có link 100G). Hoặc đặt tay \`ip ospf cost <n>\` trên từng cổng.

**Summarization trong OSPF** (chỉ làm được ở biên giới, khác EIGRP):
- **Inter-area summary** trên **ABR**: \`area <id> range <net> <mask>\` (gom LSA Type 1/2 thành 1 Type 3).
- **External summary** trên **ASBR**: \`summary-address <net> <mask>\` (gom LSA Type 5).

\`\`\`
! Cấu hình OSPFv2
router ospf 1
 router-id 1.1.1.1
 auto-cost reference-bandwidth 10000
 passive-interface default
 no passive-interface GigabitEthernet0/0
 area 1 stub no-summary
 area 1 range 10.1.0.0 255.255.252.0
 network 10.0.12.0 0.0.0.3 area 0
!
! Hoặc bật trực tiếp trên interface (ưu tiên hơn lệnh network)
interface GigabitEthernet0/1
 ip ospf 1 area 1
\`\`\`

**OSPFv3 (cho IPv6 và Address Families):**
- Không dùng lệnh \`network\`; bật trực tiếp trên interface bằng \`ipv6 ospf <pid> area <id>\` (hoặc \`ospfv3 <pid> ipv4/ipv6 area <id>\` trong OSPFv3 AF).
- Giao tiếp qua **Link-Local address (FE80::/10)**, nên không cần cùng global subnet.
- **Vẫn bắt buộc có Router ID dạng 32-bit** (IPv4 format) — nếu router không có IPv4 nào, **phải cấu hình tay \`router-id\`** thì OSPFv3 mới chạy được.
- Xác thực trong OSPFv3 dùng **IPsec** (AH/ESP) thay vì trường auth trong header OSPF.

\`\`\`
ipv6 unicast-routing
ipv6 router ospf 1
 router-id 1.1.1.1
!
interface GigabitEthernet0/0
 ipv6 address 2001:db8:12::1/64
 ipv6 ospf 1 area 0
\`\`\``
    }
  ],
  keyCommands: [
    { cmd: 'show ip ospf neighbor', desc: 'Xem Neighbor ID, Priority, State (FULL/2WAY), DR/BDR, Dead Time' },
    { cmd: 'show ip ospf interface brief', desc: 'Xem nhanh Area, Cost, State, số neighbor trên từng cổng OSPF' },
    { cmd: 'show ip ospf database', desc: 'Xem bảng LSDB phân theo từng loại LSA (Type 1, 2, 3, 4, 5, 7)' },
    { cmd: 'show ip route ospf', desc: 'Xem các route OSPF (O, O IA, O E1/E2, O N1/N2) trong RIB' },
    { cmd: 'auto-cost reference-bandwidth <Mbps>', desc: 'Đổi băng thông tham chiếu để tính Cost chính xác cho link ≥ 1G' },
    { cmd: 'ip ospf network point-to-point', desc: 'Đổi network type (bỏ bầu DR/BDR hoặc quảng bá đúng mask Loopback)' },
    { cmd: 'ip ospf priority <0-255>', desc: 'Chỉnh độ ưu tiên bầu DR/BDR (0 = không tham gia bầu)' },
    { cmd: 'ip ospf mtu-ignore', desc: 'Bỏ qua kiểm tra MTU khi thiết lập adjacency (xử lý kẹt ExStart)' },
    { cmd: 'area <id> stub [no-summary]', desc: 'Cấu hình Stub hoặc Totally Stubby Area (thêm no-summary trên ABR)' },
    { cmd: 'area <id> range <net> <mask>', desc: 'Summarization liên vùng (Inter-Area) trên ABR' },
    { cmd: 'ipv6 ospf <pid> area <id>', desc: 'Bật OSPFv3 trực tiếp trên interface IPv6' }
  ],
  quiz: [
    { q: 'Hai router OSPF kẹt mãi ở trạng thái EXSTART/EXCHANGE và liên tục reset. Nguyên nhân phổ biến nhất là gì?', options: ['Khác Area ID', 'Khác Hello/Dead timer', 'Lệch kích thước MTU giữa hai interface', 'Một bên có priority bằng 0'], answer: 2, explain: 'Trong pha ExStart/Exchange, OSPF kiểm tra MTU trong gói DBD. Nếu MTU lệch nhau, quá trình trao đổi DBD thất bại và kẹt ở ExStart.' },
    { q: 'Thứ tự ưu tiên chọn đường trong OSPF (từ cao xuống thấp) là gì?', options: ['O > O E1 > O IA > O E2', 'O > O IA > O E1 > O E2', 'O IA > O > O E1 > O E2', 'Dựa hoàn toàn vào Cost thấp nhất bất kể loại route'], answer: 1, explain: 'OSPF luôn ưu tiên Intra-Area (O) > Inter-Area (O IA) > External Type 1 (O E1) > External Type 2 (O E2) trước khi so sánh Cost.' },
    { q: 'Loại LSA nào do ABR tạo ra để quảng bá mạng từ một Area sang các Area khác?', options: ['LSA Type 1 (Router)', 'LSA Type 2 (Network)', 'LSA Type 3 (Summary)', 'LSA Type 5 (External)'], answer: 2, explain: 'ABR tổng hợp/chuyển tiếp thông tin liên vùng dưới dạng LSA Type 3 (Summary LSA), hiển thị là O IA trong bảng định tuyến.' },
    { q: 'Hai router nối trực tiếp qua link Ethernet: R1 đặt network type là Broadcast, R2 đặt là Point-to-Point. Điều gì xảy ra?', options: ['Không thể lên neighbor do khác Hello timer', 'Lên trạng thái FULL nhưng không cài được route của nhau vào RIB', 'Hoạt động hoàn toàn bình thường', 'Kẹt ở trạng thái 2-Way'], answer: 1, explain: 'Broadcast và Point-to-Point cùng timer 10/40s nên vẫn lên FULL, nhưng một bên gửi Network LSA (DR) còn bên kia không, khiến SPF không dựng được cây định tuyến đúng.' },
    { q: 'Trong mạng Ethernet có 4 router (R1–R4), R1 là DR (priority 1), R2 là BDR (priority 1). Ta cấu hình "ip ospf priority 200" trên R4. Điều gì xảy ra ngay sau đó?', options: ['R4 lập tức trở thành DR', 'R4 lập tức trở thành BDR', 'Không có gì thay đổi cho đến khi DR/BDR hiện tại lỗi hoặc reset OSPF process', 'Cả 4 router bị rớt neighbor'], answer: 2, explain: 'Bầu chọn DR/BDR trong OSPF không có tính preemptive; R4 chỉ có thể lên DR/BDR khi DR/BDR hiện tại down hoặc process OSPF được reset.' },
    { q: 'Với Reference Bandwidth mặc định (100 Mbps), OSPF Cost của cổng FastEthernet (100M), GigabitEthernet (1G) và TenGigabitEthernet (10G) lần lượt là bao nhiêu?', options: ['10, 1, 1', '1, 1, 1', '100, 10, 1', '19, 4, 2'], answer: 1, explain: 'Mặc định 100M/100M = 1, 100M/1000M = 0.1 làm tròn tối thiểu = 1, 100M/10000M = 1. Do đó cần chỉnh auto-cost reference-bandwidth.' },
    { q: 'Loại Area nào chặn cả LSA Type 3, Type 4 và Type 5, đồng thời ABR tự động bơm một default route Type 3 vào?', options: ['Stub Area', 'Totally Stubby Area', 'NSSA', 'Backbone Area 0'], answer: 1, explain: 'Totally Stubby Area (cấu hình "area X stub no-summary" trên ABR) chặn LSA 3, 4, 5 và tự tạo default route 0.0.0.0/0.' },
    { q: 'Hai phát biểu nào đúng về OSPFv3? (Chọn 2)', options: ['Vẫn yêu cầu Router ID định dạng 32-bit (IPv4)', 'Sử dụng địa chỉ Link-Local làm next-hop và nguồn gửi gói OSPF', 'Cấu hình bằng lệnh network dưới router ospfv3', 'Dùng MD5 trong OSPF header để xác thực'], answer: [0, 1], explain: 'OSPFv3 vẫn cần Router ID 32-bit, chạy trên Link-Local, bật trực tiếp trên interface và dùng IPsec để xác thực.' },
    { q: 'Hai router DROTHER trên cùng một VLAN Ethernet sẽ dừng ở trạng thái neighbor nào với nhau?', options: ['Init', '2-Way', 'ExStart', 'Full'], answer: 1, explain: 'DROTHER chỉ lên FULL với DR và BDR; giữa hai DROTHER với nhau chỉ duy trì trạng thái 2-Way.' },
    { q: 'Để cấu hình summarization cho các route thuộc Area 1 quảng bá sang Area 0, ta thực hiện lệnh nào và ở đâu?', options: ['"summary-address" trên ASBR', '"area 1 range" trên ABR', '"ip summary-address ospf" trên interface của mọi router', '"area 0 range" trên router nội bộ Area 1'], answer: 1, explain: 'Inter-area summarization thực hiện trên ABR bằng lệnh "area <source-area> range <network> <mask>".' }
  ]
};
