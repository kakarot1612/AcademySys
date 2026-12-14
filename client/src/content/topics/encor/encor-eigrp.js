export default {
  id: 'encor-eigrp',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'EIGRP: DUAL, Metric, FD/RD/FS & Named Mode',
  summary: 'Kiến trúc EIGRP, thiết lập neighbor, thuật toán DUAL (FD, RD, Successor, Feasible Successor), metric Classic/Wide, Unequal-Cost Load Balancing và Named Mode.',
  order: 6,
  sections: [
    {
      heading: 'Tổng quan EIGRP và điều kiện thiết lập Neighbor',
      body: `**EIGRP** (Enhanced Interior Gateway Routing Protocol – RFC 7868) là giao thức định tuyến **Advanced Distance Vector** (thường gọi là Hybrid):
- Chạy trực tiếp trên **IP protocol 88** (không dùng TCP/UDP), có cơ chế truyền tin cậy riêng **RTP** (Reliable Transport Protocol).
- Địa chỉ multicast: **224.0.0.10** (IPv4) và **FF02::A** (IPv6).
- **Administrative Distance (AD)**: Internal = **90**, External = **170**, Summary = **5**.

**5 loại gói tin EIGRP:**
| Loại gói | Giao thức truyền | Mục đích |
|---|---|---|
| **Hello** | Unreliable (Multicast) | Khám phá và duy trì neighbor (5s/15s trên LAN; 60s/180s trên link ≤ T1 1.544 Mbps) |
| **Update** | Reliable (RTP) | Gửi thông tin route (chỉ gửi thay đổi – partial/bounded update) |
| **Query** | Reliable (RTP) | Hỏi neighbor khi mất route và không có Feasible Successor |
| **Reply** | Reliable (RTP) | Trả lời gói Query |
| **ACK** | Unreliable (Unicast) | Xác nhận đã nhận Update, Query, Reply (Hello không có dữ liệu) |

**Điều kiện để hai router trở thành EIGRP Neighbor:**
1. Cùng **Autonomous System (AS) number**.
2. Cùng giá trị **K-values** (mặc định K1=1, K2=0, K3=1, K4=0, K5=0).
3. Cùng **primary subnet** (chung dải mạng trên interface kết nối).
4. Khớp **Authentication** (nếu bật).
5. Không bật \`passive-interface\` trên cổng kết nối.

> **Lưu ý thi:** **Hello và Hold timers KHÔNG cần phải khớp** giữa hai router EIGRP! Mỗi router gửi Hold time của chính nó trong gói Hello cho neighbor dùng. Router ID trùng nhau vẫn lên neighbor được (nhưng sẽ gây lỗi lọc route external).`
    },
    {
      heading: 'Thuật toán DUAL: FD, RD, Successor và Feasible Successor',
      body: `**DUAL** (Diffusing Update Algorithm) giúp EIGRP hội tụ cực nhanh và đảm bảo **không bao giờ có loop**.

**Các khái niệm cốt lõi:**
- **Reported Distance (RD)** / **Advertised Distance (AD)**: metric từ **neighbor** tới mạng đích (do neighbor báo sang).
- **Feasible Distance (FD)**: tổng metric tốt nhất từ **router cục bộ** tới mạng đích (FD = RD + cost tới neighbor).
- **Successor**: neighbor có **FD thấp nhất** → được đưa vào bảng định tuyến (RIB).
- **Feasibility Condition (FC)**: điều kiện chống loop để một đường dự phòng được công nhận:
  **\`RD của đường dự phòng < FD của Successor hiện tại\`** (phải **nhỏ hơn hẳn**, không bằng).
- **Feasible Successor (FS)**: neighbor dự phòng thỏa mãn Feasibility Condition → lưu sẵn trong **Topology Table**.

**Quy trình hội tụ DUAL:**
1. Nếu Successor hỏng và **có FS** → chuyển sang FS **tức thì** (không gửi Query, route giữ trạng thái **Passive**).
2. Nếu Successor hỏng và **không có FS** → route chuyển trạng thái **Active**, router gửi **Query** tới mọi neighbor để tìm đường mới.
3. Nếu sau **Active Timer (3 phút)** không nhận đủ Reply → xảy ra lỗi **SIA (Stuck in Active)**. EIGRP hiện đại dùng **SIA-Query / SIA-Reply** ở giây thứ 90 để kiểm tra neighbor còn sống không trước khi reset adjacency.

> **Lưu ý thi:** Trong \`show ip eigrp topology\`, trạng thái **P (Passive)** là **tốt** (ổn định), còn **A (Active)** là **xấu** (đang đi tìm đường lại). Lệnh \`show ip eigrp topology\` chỉ hiện Successor và FS; thêm \`all-links\` để xem mọi đường kể cả không thỏa FC.`
    },
    {
      heading: 'Tính toán Metric: Classic vs Wide Metric',
      body: `Mặc định EIGRP chỉ dùng **Bandwidth** (K1=1) và **Delay** (K3=1).

**Classic Metric (32-bit):**
\`Metric = 256 × ( (10^7 / Min_BW_kbps) + (Sum_Delay_usec / 10) )\`
- \`Min_BW_kbps\`: băng thông **thấp nhất** dọc toàn tuyến (tính bằng Kbps).
- \`Sum_Delay_usec\`: **tổng delay** của tất cả các interface chiều đi ra (egress) dọc tuyến (tính bằng chục microsecond).
- **Hạn chế**: Với link > 10 Gbps (như 40G/100G), \`10^7 / BW\` bị làm tròn xuống 0 → Classic metric không phân biệt được tốc độ cao.

**Wide Metric (64-bit – dùng trong EIGRP Named Mode):**
- Tăng độ phân giải lên **65536** (thay vì 256) và hỗ trợ link tới **655 Tbps** (dùng K1..K6, thêm K6 cho jitter/energy).
- Khi đưa vào RIB (chỉ hỗ trợ 32-bit), EIGRP chia Wide Metric cho \`metric rib-scale\` (mặc định **128**).

**Lưu ý khi chỉnh Metric:**
- Không nên sửa \`bandwidth\` chỉ để chỉnh route vì \`bandwidth\` còn ảnh hưởng QoS, SNMP, OSPF.
- Nên chỉnh **\`delay\`** trên interface (đơn vị chục microsecond) hoặc dùng **\`offset-list\`** để điều hướng traffic EIGRP.

> **Lưu ý thi:** Giá trị \`delay\` mặc định: GigabitEthernet = 10 µs (nhập \`delay 1\` = 10 µs), FastEthernet = 100 µs, Serial = 20000 µs.`
    },
    {
      heading: 'Unequal-Cost Load Balancing (Variance) và Summarization',
      body: `EIGRP là giao thức IGP duy nhất hỗ trợ **Unequal-Cost Load Balancing** nhờ lệnh **\`variance <1-128>\`** (mặc định = 1, tức chỉ Equal-Cost).

**Hai điều kiện bắt buộc để một đường dự phòng được dùng trong Unequal-Cost Load Balancing:**
1. Đường đó **phải là Feasible Successor** (thỏa \`RD < FD của Successor\`).
2. Metric của đường đó phải thỏa: **\`Metric_đường_dự_phòng ≤ FD_Successor × Variance\`**.

**Ví dụ:** Successor có FD = 1000. Đường B là FS có metric = 2400.
- Nếu \`variance 2\` → 1000 × 2 = 2000 < 2400 → chưa đủ.
- Nếu \`variance 3\` → 1000 × 3 = 3000 ≥ 2400 → cả 2 đường đều vào RIB, lưu lượng chia tỉ lệ nghịch với metric (≈ 2:1 hoặc theo \`traffic-share balanced\`).
- Số đường tối đa song song điều chỉnh bằng \`maximum-paths <n>\` (mặc định 4).

**Summarization & Stub:**
- EIGRP hỗ trợ **manual summarization tại bất kỳ interface nào** (do không có khái niệm area). Khi summary được cấu hình, router tự tạo một route **Null0** với **AD = 5** để chống routing loop.
- **EIGRP Stub** (\`eigrp stub connected summary\`) ngăn router hub gửi **Query** xuống các branch router → giới hạn Query domain và chống SIA.

\`\`\`
! Classic Mode
router eigrp 100
 eigrp router-id 1.1.1.1
 network 10.0.0.0 0.0.255.255
 passive-interface GigabitEthernet0/1
 variance 2
 maximum-paths 4
!
interface GigabitEthernet0/0
 ip summary-address eigrp 100 10.1.0.0 255.255.252.0
\`\`\``
    },
    {
      heading: 'EIGRP Named Mode (Cấu trúc hiện đại)',
      body: `**EIGRP Named Mode** gộp toàn bộ cấu hình EIGRP (IPv4, IPv6, thông số interface, topology) vào **một khối thống nhất** dưới \`router eigrp <VIRTUAL-INSTANCE-NAME>\` và tự động bật **Wide Metrics (64-bit)**.

**Ba phân cấp cấu hình trong Named Mode:**
1. **\`address-family ipv4 | ipv6 unicast autonomous-system <AS>\`**: khai báo AS, \`network\`, \`eigrp router-id\`.
2. **\`af-interface <if | default>\`**: mọi lệnh trước đây nằm dưới interface (như \`passive-interface\`, \`hello-interval\`, \`summary-address\`, \`authentication\`, \`split-horizon\`).
3. **\`topology base\`**: mọi lệnh ảnh hưởng bảng định tuyến/topology (như \`variance\`, \`maximum-paths\`, \`redistribute\`, \`distribute-list\`, \`auto-summary\`).

\`\`\`
router eigrp CORP_EIGRP
 !
 address-family ipv4 unicast autonomous-system 100
  eigrp router-id 1.1.1.1
  network 10.0.0.0 0.0.255.255
  !
  af-interface default
   passive-interface
  exit-af-interface
  !
  af-interface GigabitEthernet0/0
   no passive-interface
   hello-interval 5
   hold-time 15
   summary-address 10.1.0.0 255.255.252.0
  exit-af-interface
  !
  topology base
   variance 2
   maximum-paths 4
  exit-af-topology
 exit-address-family
\`\`\`

> **Lưu ý thi:** Router chạy Named Mode **tương thích hoàn toàn** và lên neighbor bình thường với router chạy Classic Mode cùng AS (Named Mode tự quy đổi metric khi trao đổi). Tên virtual-instance (\`CORP_EIGRP\`) chỉ có ý nghĩa **local**, không cần khớp giữa hai router.`
    }
  ],
  keyCommands: [
    { cmd: 'show ip eigrp neighbors', desc: 'Xem danh sách neighbor, Hold time, SRTT, Q Cnt (Q Cnt > 0 lâu là dấu hiệu nghẽn)' },
    { cmd: 'show ip eigrp topology', desc: 'Xem Successor, Feasible Successor, FD và RD trong topology table' },
    { cmd: 'show ip eigrp topology all-links', desc: 'Xem toàn bộ các đường học được, kể cả đường không thỏa Feasibility Condition' },
    { cmd: 'show ip eigrp interfaces detail', desc: 'Xem thông số Hello interval, xác thực, số peer trên từng cổng' },
    { cmd: 'show ip route eigrp', desc: 'Xem các route EIGRP (D = internal, D EX = external) trong RIB' },
    { cmd: 'show ip protocols', desc: 'Kiểm tra AS number, K-values, Router ID, passive interfaces, variance' },
    { cmd: 'router eigrp <NAME>', desc: 'Khởi tạo EIGRP Named Mode (hỗ trợ Wide Metrics và cấu hình tập trung)' },
    { cmd: 'variance <1-128>', desc: 'Bật Unequal-Cost Load Balancing cho các Feasible Successor' },
    { cmd: 'ip summary-address eigrp <as> <net> <mask>', desc: 'Cấu hình manual summary trên interface (Classic mode)' },
    { cmd: 'eigrp stub [connected] [summary]', desc: 'Cấu hình EIGRP Stub để giới hạn phạm vi gói Query' }
  ],
  quiz: [
    { q: 'Hai router EIGRP không thể thiết lập neighbor. Hai nguyên nhân nào sau đây có thể gây ra lỗi này? (Chọn 2)', options: ['Khác Hello/Hold timers', 'Khác K-values', 'Khác AS number', 'Khác tên EIGRP Named Mode virtual-instance'], answer: [1, 2], explain: 'EIGRP yêu cầu khớp AS number và K-values. Hello/Hold timer và tên Named Mode virtual-instance không cần khớp.' },
    { q: 'Trong EIGRP, điều kiện Feasibility Condition để một tuyến dự phòng trở thành Feasible Successor là gì?', options: ['RD của đường dự phòng ≤ FD của Successor', 'RD của đường dự phòng < FD của Successor', 'FD của đường dự phòng < RD của Successor', 'RD của đường dự phòng = FD của Successor'], answer: 1, explain: 'Feasibility Condition yêu cầu Reported Distance (RD) của đường dự phòng phải nhỏ hơn hẳn (<) Feasible Distance (FD) của Successor hiện tại.' },
    { q: 'Successor tới mạng 10.5.0.0/16 có FD = 2000. Router học thêm 2 đường khác: Path B (FD = 3500, RD = 1800) và Path C (FD = 3000, RD = 2100). Với lệnh "variance 2", đường nào được đưa vào bảng định tuyến?', options: ['Chỉ Successor', 'Successor và Path B', 'Successor và Path C', 'Cả 3 đường'], answer: 1, explain: 'Path C có RD (2100) ≥ FD Successor (2000) nên không phải FS → loại. Path B là FS (RD 1800 < 2000) và có FD 3500 ≤ 2000×2 = 4000 → được chọn.' },
    { q: 'Trong lệnh "show ip eigrp topology", ký hiệu "P" trước một prefix có ý nghĩa gì?', options: ['Primary route đang bị lỗi', 'Passive – route đang ổn định', 'Pending – đang chờ Reply từ neighbor', 'Poisoned – route đang bị xóa'], answer: 1, explain: 'P (Passive) nghĩa là route ổn định. A (Active) mới là trạng thái router đang gửi Query tìm đường.' },
    { q: 'Giá trị Administrative Distance (AD) mặc định của EIGRP Internal, External và Summary lần lượt là bao nhiêu?', options: ['90, 170, 5', '90, 110, 5', '100, 170, 1', '90, 120, 5'], answer: 0, explain: 'EIGRP Internal AD = 90, External AD = 170, Summary route (Null0) AD = 5.' },
    { q: 'EIGRP sử dụng giao thức tầng vận chuyển và địa chỉ multicast IPv4 nào?', options: ['UDP port 520, 224.0.0.9', 'IP protocol 89, 224.0.0.5', 'IP protocol 88, 224.0.0.10', 'TCP port 179, 224.0.0.10'], answer: 2, explain: 'EIGRP chạy trực tiếp trên IP protocol 88 (dùng RTP nội bộ) và multicast 224.0.0.10 (IPv6 là FF02::A).' },
    { q: 'Trong EIGRP Named Mode, lệnh "variance 2" và "passive-interface" lần lượt được cấu hình ở sub-mode nào?', options: ['af-interface và topology base', 'topology base và af-interface', 'Cả hai ở address-family', 'Cả hai ở topology base'], answer: 1, explain: 'Thông số ảnh hưởng bảng định tuyến (variance, redistribute) nằm trong topology base; thông số cổng (passive-interface, hello-interval, summary-address) nằm trong af-interface.' },
    { q: 'Lý do chính khiến EIGRP Named Mode giới thiệu Wide Metrics (64-bit) là gì?', options: ['Để giảm kích thước gói Hello', 'Để phân biệt chính xác các liên kết tốc độ cao (trên 10 Gbps)', 'Để tương thích với OSPF', 'Để thay thế hoàn toàn thuật toán DUAL'], answer: 1, explain: 'Classic metric 32-bit bị tràn/làm tròn với link > 10 Gbps; Wide Metric 64-bit hỗ trợ chính xác băng thông cao tới hàng trăm Tbps.' },
    { q: 'Cơ chế nào giúp ngăn chặn lỗi Stuck in Active (SIA) bằng cách giới hạn phạm vi lan truyền gói Query xuống các router chi nhánh?', options: ['Passive-interface', 'EIGRP Stub', 'Split Horizon', 'Variance'], answer: 1, explain: 'Router cấu hình EIGRP Stub báo cho hub biết nó là stub nên hub sẽ không gửi gói Query xuống đó khi mất tuyến.' },
    { q: 'Khi cấu hình manual summary trên interface EIGRP, router tự động cài đặt một route trỏ về Null0 nhằm mục đích gì?', options: ['Tăng băng thông tổng hợp', 'Ngăn chặn routing loop đối với các subnet con không tồn tại trong dải summary', 'Bỏ qua kiểm tra Feasibility Condition', 'Tắt gửi gói Hello trên interface đó'], answer: 1, explain: 'Route summary trỏ về Null0 (AD 5) sẽ drop các gói tin gửi tới subnet con không tồn tại trong mạng, tránh bị đẩy ngược lại theo default route gây loop.' }
  ]
};
