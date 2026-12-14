export default {
  id: 'enarsi-eigrp',
  exam: 'ENARSI',
  domain: 'Layer 3 Technologies',
  title: 'EIGRP nâng cao & troubleshooting',
  summary: 'Điều kiện neighbor, K-values, stub, summarization, named mode, authentication, variance, split-horizon và EIGRP for IPv6 — kèm checklist troubleshooting.',
  order: 1,
  sections: [
    {
      heading: 'Neighbor adjacency & điều kiện hình thành',
      body: `EIGRP dùng **Hello** (multicast 224.0.0.10 / FF02::A, IP protocol 88) để phát hiện neighbor. Mặc định Hello 5s / Hold 15s trên LAN và link tốc độ cao; 60s / 180s trên multipoint NBMA tốc độ ≤ T1.

Các điều kiện **bắt buộc khớp** để thành neighbor:

| Tham số | Phải khớp? | Ghi chú |
|---|---|---|
| Autonomous System number | Có | Classic: \`router eigrp 100\`; named: \`address-family ipv4 autonomous-system 100\` |
| K-values | Có | Lỗi log: *K-value mismatch* |
| Primary subnet | Có | Nguồn Hello phải cùng subnet với primary IP của interface nhận |
| Authentication | Có | Key-chain, key ID, password, thuật toán (MD5 / HMAC-SHA-256) |
| Hello / Hold timer | **Không** | Có thể khác nhau, nhưng Hold quá nhỏ gây flapping |
| Router ID | Không cần khớp | Nhưng trùng RID gây lỗi với route external (EIGRP bỏ external route có RID trùng chính nó) |

Các nguyên nhân phổ biến khiến **không** lên neighbor:
- Interface là **passive-interface** (không gửi/nhận Hello).
- Lệnh \`network\` không bao phủ interface (wildcard sai).
- ACL chặn IP protocol 88 hoặc multicast 224.0.0.10.
- Interface down, hoặc Layer 2 lỗi (VLAN sai, trunk không cho phép VLAN).
- Dùng secondary address làm nguồn Hello không khớp primary.

Các bảng EIGRP:
- **Neighbor table**: \`show ip eigrp neighbors\` (Hold, Uptime, SRTT, RTO, Q Cnt, Seq).
- **Topology table**: \`show ip eigrp topology\` (Successor, Feasible Successor, FD, RD).
- **Routing table**: route best (D / D EX), AD internal 90, external 170, summary 5.

> **Lưu ý thi:** Q Cnt khác 0 kéo dài và neighbor bị reset với thông báo *retry limit exceeded* thường do mất unicast/multicast một chiều (MTU, ACL, NBMA thiếu broadcast trên frame-relay map).`,
    },
    {
      heading: 'Metric, K-values, DUAL, Feasibility Condition & Variance',
      body: `Classic metric (K1=K3=1, K2=K4=K5=0 mặc định):

**Metric = 256 × (10^7 / BW_min(kbps) + Σdelay(tens of µs))**

- **K1** = bandwidth, **K2** = load, **K3** = delay, **K4/K5** = reliability. Lệnh: \`metric weights 0 K1 K2 K3 K4 K5\` (TOS luôn = 0).
- **Wide metrics** (named mode) dùng 64-bit, hệ số 65536, tính được link > 10 Gbps; \`metric rib-scale\` (mặc định 128) dùng để đưa vào RIB 32-bit.

**DUAL**:
- **Feasible Distance (FD)**: metric tốt nhất từ router local tới đích.
- **Reported Distance (RD / AD)**: metric neighbor quảng bá.
- **Feasibility Condition (FC)**: RD của neighbor < FD hiện tại của successor → neighbor đó là **Feasible Successor** (loop-free backup, chuyển ngay không cần query).
- Nếu mất successor mà không có FS → route chuyển **Active**, gửi **Query**. Query chưa được trả lời trong 3 phút (active timer) → **Stuck-In-Active (SIA)**; IOS mới gửi SIA-Query ở 90s trước khi reset neighbor.

**Unequal-cost load balancing** với \`variance\`:

\`\`\`
router eigrp 100
 variance 2
 maximum-paths 4
 traffic-share balanced
\`\`\`

Một path được thêm vào RIB nếu: **path đó là Feasible Successor** VÀ **metric < variance × FD**. Path không thoả FC sẽ không bao giờ được dùng dù variance lớn.

> **Lưu ý thi:** Câu hỏi variance kinh điển: FD = 1000, path B có metric 1800 nhưng RD = 1200 (> FD) → không phải FS → **không** được load-balance dù variance 2.`,
    },
    {
      heading: 'Stub, summarization & giới hạn phạm vi Query',
      body: `**EIGRP stub** dùng cho router spoke: hub không gửi Query tới stub → giảm nguy cơ SIA, đồng thời stub không làm transit.

\`\`\`
router eigrp 100
 eigrp stub connected summary   ! mặc định
! các tuỳ chọn: connected | summary | static | redistributed | receive-only | leak-map
\`\`\`

| Tuỳ chọn | Stub quảng bá |
|---|---|
| connected | Mạng connected (được network cover) |
| summary | Route summary |
| static | Static redistribute |
| redistributed | Route redistribute |
| receive-only | Không quảng bá gì |
| leak-map | Cho phép quảng bá route học từ neighbor khác (thường dùng khi 2 stub nối nhau) |

> Lỗi điển hình: spoke cấu hình \`eigrp stub receive-only\` → hub không học LAN của spoke. Hoặc 2 router spoke cùng site đều stub → route học từ nhau không được quảng bá lên hub (cần leak-map).

**Manual summarization** (interface-level ở classic, af-interface ở named):

\`\`\`
interface GigabitEthernet0/1
 ip summary-address eigrp 100 10.1.0.0 255.255.252.0
\`\`\`

- Tạo route **Null0** với AD 5 trên router tổng hợp (ngăn loop).
- Các route con bị suppress; nếu không còn route con nào, summary biến mất.
- Summary cũng là ranh giới **Query**: Query cho subnet con dừng ở router nhận summary.
- \`auto-summary\` mặc định **tắt** từ IOS 15. Nếu bật, gây vấn đề **discontiguous network**.

> **Lưu ý thi:** Thấy route summary 10.1.0.0/22 → Null0 trên router nhưng traffic tới 10.1.3.0/24 bị drop → kiểm tra route con có thực sự tồn tại (summary nuốt mọi subnet không có route cụ thể hơn).`,
    },
    {
      heading: 'Named mode, authentication & split-horizon',
      body: `**Named EIGRP** gom mọi cấu hình vào một chỗ, hỗ trợ IPv4 + IPv6, wide metric, HMAC-SHA-256.

\`\`\`
router eigrp CCNP
 address-family ipv4 unicast autonomous-system 100
  network 10.0.0.0 0.255.255.255
  eigrp router-id 1.1.1.1
  eigrp stub connected
  af-interface default
   passive-interface
  exit-af-interface
  af-interface GigabitEthernet0/0
   no passive-interface
   authentication mode hmac-sha-256 Str0ngPass
   summary-address 10.1.0.0 255.255.252.0
   no split-horizon
  exit-af-interface
  topology base
   variance 2
   redistribute static metric 10000 100 255 1 1500
  exit-af-topology
\`\`\`

Ba khu vực con: **address-family** (neighbor, network, stub, router-id), **af-interface** (hello, hold, auth, summary, split-horizon, passive), **topology base** (variance, redistribute, distribute-list, maximum-paths, AD).

**Classic MD5 authentication:**

\`\`\`
key chain EIGRP-KEYS
 key 1
  key-string cisco123
  accept-lifetime 00:00:00 Jan 1 2024 infinite
  send-lifetime 00:00:00 Jan 1 2024 infinite
interface GigabitEthernet0/0
 ip authentication mode eigrp 100 md5
 ip authentication key-chain eigrp 100 EIGRP-KEYS
\`\`\`

- Router **gửi** bằng key ID nhỏ nhất đang hợp lệ (send-lifetime), và kiểm tra key ID trong gói nhận. Key ID và key-string phải khớp.
- Khoảng trắng thừa sau key-string là lỗi hay gặp. Thời gian (NTP) sai khiến lifetime không hợp lệ.
- \`debug eigrp packets\` hiển thị *authentication mismatch* / *missing authentication*.

**Split horizon** mặc định bật: không quảng bá route ra interface mà nó được học. Trong DMVPN phase 1/hub-spoke trên mGRE/multipoint, hub phải tắt: \`no ip split-horizon eigrp 100\` (classic) hoặc \`no split-horizon\` trong af-interface. DMVPN phase 2 cần thêm \`no ip next-hop-self eigrp 100\`.`,
    },
    {
      heading: 'EIGRP for IPv6',
      body: `EIGRPv6 dùng link-local làm nguồn Hello/next-hop, multicast **FF02::A**. Không có lệnh \`network\` — bật trực tiếp trên interface (classic) hoặc mọi interface có IPv6 được tự động bật (named).

\`\`\`
ipv6 unicast-routing
ipv6 router eigrp 100
 eigrp router-id 1.1.1.1      ! bắt buộc nếu không có IPv4 address nào
 no shutdown                  ! IOS cũ mặc định shutdown
interface GigabitEthernet0/0
 ipv6 address 2001:DB8:12::1/64
 ipv6 eigrp 100
\`\`\`

Named mode: \`address-family ipv6 unicast autonomous-system 100\` — mọi interface có IPv6 tự tham gia; dùng af-interface + \`shutdown\` để loại trừ.

Kiểm tra: \`show ipv6 eigrp neighbors\`, \`show ipv6 eigrp topology\`, \`show ipv6 route eigrp\`, \`show eigrp address-family ipv6 neighbors\`.

> **Lưu ý thi:** EIGRPv6 không lên neighbor trên router chỉ chạy IPv6 → thiếu router-id (32-bit). Neighbor ổn nhưng route không có → quên \`ipv6 unicast-routing\` hoặc interface chưa \`ipv6 eigrp 100\`. Neighbor IPv6 không cần cùng global prefix, nhưng cần cùng AS, K-values, auth.`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Không có neighbor | Sai AS, passive-interface, network không cover, ACL chặn proto 88, khác subnet | \`show ip eigrp interfaces\`, \`show ip protocols\`, \`show running-config\` (section eigrp), \`show ip interface\` |
| Log *K-value mismatch* | \`metric weights\` khác nhau | \`show ip protocols\` |
| Log *not on common subnet* | Mask/IP sai, secondary address | \`show ip interface brief\`, \`debug eigrp packets hello\` |
| Neighbor flapping / retry limit exceeded | Unicast một chiều, MTU, Hold timer quá nhỏ, NBMA thiếu broadcast | \`show ip eigrp neighbors detail\` (Q Cnt), \`show interface\` |
| Có neighbor nhưng thiếu route | Stub receive-only, distribute-list, split-horizon (hub DMVPN), summary che route, route con không tồn tại | \`show ip eigrp topology all-links\`, \`show ip protocols\` |
| Route có trong topology nhưng không trong RIB | Route khác AD thấp hơn (OSPF 110 < EIGRP external 170?), không thoả FC với variance | \`show ip route x.x.x.x\`, \`show ip eigrp topology x.x.x.x/y\` |
| Route external bị bỏ | Trùng router-id với router redistribute | \`show ip eigrp topology x/y\` (Originating router) |
| SIA | Query không được trả lời: link chậm, router quá tải, mạng lớn không có stub/summary | \`show ip eigrp topology active\`, log DUAL-3-SIA |
| Auth fail | Key ID/key-string sai, lifetime hết hạn, khác thuật toán | \`show key chain\`, \`debug eigrp packets\` |

Quy trình chuẩn: **Layer 1/2 → IP/subnet → EIGRP enabled đúng interface → tham số neighbor → topology table → RIB → forwarding (CEF)**.`,
    },
  ],
  keyCommands: [
    { cmd: 'show ip eigrp neighbors [detail]', desc: 'Neighbor, Hold, Uptime, SRTT, Q Cnt' },
    { cmd: 'show ip eigrp interfaces [detail]', desc: 'Interface nào đang chạy EIGRP, hello/hold, auth, split-horizon' },
    { cmd: 'show ip eigrp topology [all-links]', desc: 'Successor/FS, FD/RD (all-links hiện cả path không thoả FC)' },
    { cmd: 'show ip eigrp topology 10.1.1.0/24', desc: 'Chi tiết một prefix: metric thành phần, originating router' },
    { cmd: 'show ip protocols', desc: 'AS, K-values, network, passive, distance, variance, filter' },
    { cmd: 'show ip route eigrp', desc: 'Route EIGRP trong RIB (D, D EX)' },
    { cmd: 'show eigrp address-family ipv4 neighbors', desc: 'Neighbor trong named mode' },
    { cmd: 'show ipv6 eigrp neighbors', desc: 'Neighbor EIGRPv6 (link-local)' },
    { cmd: 'show key chain', desc: 'Kiểm tra key ID, key-string, lifetime' },
    { cmd: 'debug eigrp packets hello', desc: 'Debug Hello: K-value mismatch, auth, subnet' },
    { cmd: 'debug eigrp fsm', desc: 'Theo dõi DUAL finite state machine' },
    { cmd: 'show ip eigrp topology active', desc: 'Route đang active/SIA' },
    { cmd: 'eigrp stub connected summary', desc: 'Cấu hình router stub' },
    { cmd: 'ip summary-address eigrp 100 10.1.0.0 255.255.252.0', desc: 'Manual summary trên interface (classic)' },
  ],
  quiz: [
    {
      q: 'R1 và R2 nối trực tiếp, cùng AS 100, cùng subnet nhưng không lên EIGRP neighbor. Log R1: "%DUAL-5-NBRCHANGE: ... K-value mismatch". Nguyên nhân?',
      options: ['Hello timer khác nhau', 'Lệnh metric weights khác nhau giữa hai router', 'Router ID trùng nhau', 'Hold timer khác nhau'],
      answer: 1,
      explain: 'K-values phải khớp để thành neighbor. Hello/Hold timer không cần khớp; router-id trùng chỉ ảnh hưởng route external.',
    },
    {
      q: 'Những tham số nào PHẢI khớp để hai router EIGRP thành neighbor? (Chọn 3)',
      options: ['AS number', 'Hello timer', 'K-values', 'Authentication', 'Router ID'],
      answer: [0, 2, 3],
      explain: 'AS, K-values, authentication (và primary subnet) phải khớp. Timers và router-id không cần khớp.',
    },
    {
      q: 'Route 10.5.5.0/24: Successor FD = 2000. Path qua R3 có metric 3500, RD = 1800. Path qua R4 có metric 3000, RD = 2500. Cấu hình variance 2. Path nào được cài vào RIB?',
      options: ['Chỉ successor', 'Successor và R3', 'Successor và R4', 'Cả ba path'],
      answer: 1,
      explain: 'R3: RD 1800 < FD 2000 (FS) và 3500 < 2×2000 → được dùng. R4: RD 2500 > FD → không phải FS → bị loại dù 3000 < 4000.',
    },
    {
      q: 'Hub nhận được LAN của Spoke1 nhưng Spoke2 không thấy LAN của Spoke1 qua mạng DMVPN hub-and-spoke chạy EIGRP. Khắc phục trên hub?',
      options: ['Cấu hình eigrp stub trên hub', 'Tắt split-horizon trên tunnel interface của hub', 'Tăng hello interval', 'Bật auto-summary'],
      answer: 1,
      explain: 'Split horizon ngăn hub quảng bá lại route học từ Tunnel0 ra chính Tunnel0. Cần no ip split-horizon eigrp <AS> (hoặc no split-horizon trong af-interface).',
    },
    {
      q: 'Spoke cấu hình "eigrp stub receive-only". Hệ quả?',
      options: ['Spoke không nhận route từ hub', 'Hub không học được bất kỳ prefix nào từ spoke', 'Spoke không thành neighbor với hub', 'Hub vẫn gửi Query tới spoke'],
      answer: 1,
      explain: 'receive-only: stub không quảng bá route nào. Neighbor vẫn lên, hub không gửi Query tới stub.',
    },
    {
      q: 'Router chỉ chạy IPv6, đã cấu hình "ipv6 router eigrp 10" và "ipv6 eigrp 10" trên interface nhưng không có neighbor nào. Nguyên nhân khả dĩ nhất?',
      options: ['Thiếu lệnh network', 'Thiếu eigrp router-id vì không có địa chỉ IPv4', 'EIGRPv6 không dùng link-local', 'Phải dùng named mode'],
      answer: 1,
      explain: 'EIGRPv6 cần router-id 32-bit; nếu không có IPv4 address nào thì phải cấu hình eigrp router-id thủ công. EIGRPv6 không dùng lệnh network.',
    },
    {
      q: 'Sau khi cấu hình "ip summary-address eigrp 100 172.16.0.0 255.255.248.0" trên R1, route nào xuất hiện trong routing table của R1?',
      options: ['172.16.0.0/21 via neighbor, AD 90', '172.16.0.0/21 is a summary, Null0, AD 5', '172.16.0.0/16 Null0', 'Không có route mới'],
      answer: 1,
      explain: 'Router thực hiện summary tạo discard route tới Null0 với AD 5 để tránh routing loop.',
    },
    {
      q: 'Hai router đã cấu hình MD5 key chain với cùng key-string "cisco" nhưng R1 dùng key 1, R2 dùng key 2. Kết quả?',
      options: ['Neighbor lên bình thường', 'Neighbor không lên do key ID khác nhau', 'Neighbor lên nhưng không trao đổi route', 'Chỉ R1 thấy R2'],
      answer: 1,
      explain: 'Với MD5, key ID trong gói gửi đi phải khớp với key ID tồn tại (và cùng key-string) ở phía nhận.',
    },
    {
      q: 'Neighbor EIGRP liên tục reset với thông báo "retry limit exceeded", show ip eigrp neighbors thấy Q Cnt khác 0. Nguyên nhân phổ biến? (Chọn 2)',
      options: ['Multicast đi được nhưng unicast (reliable) bị chặn/mất', 'K-value mismatch', 'Vấn đề MTU khiến gói Update lớn bị drop', 'Sai AS number'],
      answer: [0, 2],
      explain: 'Hello multicast vẫn đến (neighbor được tạo), nhưng Update/ACK unicast reliable bị mất → hết retry → reset. K-value hay sai AS thì neighbor không hề lên.',
    },
    {
      q: 'Route external redistribute từ R5 không xuất hiện trong topology table của R1, dù các route internal đều có. Debug cho thấy R1 bỏ qua route. Nguyên nhân?',
      options: ['R1 và R5 có cùng EIGRP router-id', 'Thiếu seed metric', 'Variance chưa cấu hình', 'R1 là stub'],
      answer: 0,
      explain: 'EIGRP bỏ route external có originating router-id trùng với router-id của chính nó (cơ chế chống loop).',
    },
    {
      q: 'Trong named EIGRP, lệnh variance và redistribute được cấu hình ở chế độ nào?',
      options: ['address-family', 'af-interface', 'topology base', 'router eigrp global'],
      answer: 2,
      explain: 'topology base chứa variance, redistribute, distribute-list, maximum-paths, distance.',
    },
    {
      q: 'Mục đích chính của EIGRP stub trong mạng hub-and-spoke lớn là gì?',
      options: ['Tăng tốc hội tụ bằng cách bỏ DUAL', 'Hub không gửi Query tới spoke, giảm phạm vi Query và nguy cơ SIA', 'Mã hoá traffic', 'Cho phép unequal-cost load balancing'],
      answer: 1,
      explain: 'Stub giới hạn phạm vi Query và ngăn spoke trở thành transit.',
    },
  ],
};
