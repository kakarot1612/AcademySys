export default {
  id: 'enarsi-redistribution',
  exam: 'ENARSI',
  domain: 'Layer 3 Technologies',
  title: 'Redistribution & chống routing loop',
  summary: 'Seed metric, Administrative Distance, mutual redistribution, route tagging với route-map, suboptimal routing, loop prevention và troubleshooting redistribution.',
  order: 4,
  sections: [
    {
      heading: 'Nguyên lý Redistribution & Seed Metric',
      body: `**Redistribution** đưa route từ giao thức định tuyến nguồn (hoặc connected/static) vào giao thức định tuyến đích. Điểm quan trọng nhất: router **chỉ redistribute các route đang nằm trong RIB** (routing table) thuộc giao thức nguồn, cộng thêm các interface **connected** mà giao thức nguồn đang chạy trên đó.

Vì mỗi giao thức dùng đơn vị metric khác nhau (hop count, composite BW/Delay, cost, MED), khi redistribute sang giao thức đích ta phải cung cấp **seed metric** (metric khởi tạo):

| Giao thức đích | Seed metric mặc định | Yêu cầu cấu hình |
|---|---|---|
| **EIGRP** | **Infinity** (không quảng bá!) | Bắt buộc cấu hình \`metric BW Delay Rel Load MTU\` hoặc \`default-metric\` (trừ khi redistribute từ static/connected hoặc EIGRP AS khác) |
| **OSPF** | **20** (Type E2) — riêng từ BGP là **1** | Luôn nhớ từ khoá **\`subnets\`** nếu không chỉ redistribute classful network! |
| **RIP** | **Infinity** (16 — không quảng bá!) | Bắt buộc cấu hình \`metric <1-15>\` hoặc \`default-metric\` |
| **BGP** | Giữ nguyên IGP metric vào **MED** | Mặc định chỉ redistribute **internal** OSPF routes (cần \`match internal external 1 external 2\` nếu muốn cả external) |
| **IS-IS** | **0** (internal) | Có thể tuỳ chỉnh với \`metric\` hoặc route-map |

\`\`\`
router eigrp 100
 redistribute ospf 1 metric 10000 100 255 1 1500
!
router ospf 1
 redistribute eigrp 100 subnets metric-type 1 tag 100
!
router bgp 65001
 redistribute ospf 1 match internal external 1 external 2
\`\`\`

> **Lưu ý thi:** Ba bẫy kinh điển nhất trong đề ENARSI:
> 1. Redistribute vào EIGRP quên \`metric\` → **không có route nào được đưa vào** (seed metric = infinity).
> 2. Redistribute vào OSPF quên \`subnets\` → chỉ có classful network (ví dụ 10.0.0.0/8), mất toàn bộ /24, /25...
> 3. Redistribute OSPF vào BGP không có \`match external\` → các route O E1/O E2 bị bỏ qua.`,
    },
    {
      heading: 'OSPF External Type E1 vs E2 & Forward Address',
      body: `Khi redistribute vào OSPF, mặc định tạo **LSA Type 5** (hoặc Type 7 trong NSSA) với metric-type **E2**:

| Thuộc tính | O E2 (mặc định) | O E1 |
|---|---|---|
| Cách tính cost | Chỉ tính **seed metric** (không cộng cost nội bộ tới ASBR) | **Seed metric + cost nội bộ** tới ASBR |
| Tie-breaker | Nếu cùng E2 metric → so sánh cost nội bộ tới ASBR | Tổng cost nhỏ hơn thắng |
| Độ ưu tiên | O > O IA > **O E1** > **O E2** > O N1 > O N2 | O E1 **luôn thắng** O E2 bất kể metric |

**Forward Address (FA) trong LSA Type 5:**
- Mặc định \`FA = 0.0.0.0\` → các router đi tới ASBR (dựa vào LSA Type 4).
- Nếu next-hop của route được redistribute nằm trên một interface **đang chạy OSPF** (không phải passive, không phải point-to-point/point-to-multipoint), ASBR đặt \`FA = IP next-hop\` để tránh suboptimal routing qua ASBR.
- **Bẫy troubleshooting:** Nếu FA khác \`0.0.0.0\`, router nhận LSA Type 5 **phải có route OSPF (intra/inter-area)** tới FA mới cài đặt external route vào RIB! Nếu mạng chứa FA bị lọc hoặc không quảng bá vào OSPF → LSA Type 5 vẫn có trong LSDB nhưng **không vào RIB**.`,
    },
    {
      heading: 'Mutual Redistribution, Suboptimal Routing & Routing Loops',
      body: `Khi có **từ 2 điểm redistribution trở lên** (multi-point mutual redistribution, ví dụ R2 và R3 đều redistribute hai chiều giữa OSPF và EIGRP), hai vấn đề nghiêm trọng xảy ra do chênh lệch **Administrative Distance (AD)**:

| Giao thức | AD mặc định |
|---|---|
| EIGRP Internal (D) | **90** |
| OSPF (O, O IA, O E1, O E2) | **110** |
| IS-IS | **115** |
| RIP | **120** |
| EIGRP External (D EX) | **170** |
| iBGP | **200** |

**Kịch bản kinh điển (OSPF ↔ EIGRP tại 2 router R2 & R3):**
1. Prefix \`10.1.1.0/24\` thuộc miền EIGRP (có thể là **D EX, AD 170** từ nguồn khác).
2. R2 học \`10.1.1.0/24\` qua EIGRP (AD 170) và redistribute sang OSPF → quảng bá tới R3 dưới dạng **O E2 (AD 110)**.
3. Trên R3, OSPF (AD **110**) thắng EIGRP external (AD **170**) → R3 cài route qua OSPF (suboptimal!).
4. R3 tiếp tục redistribute route OSPF đó ngược lại vào EIGRP → tạo **domain loop / route feedback**! Khi link gốc trong EIGRP đứt, R2 và R3 giữ route vòng qua nhau (count-to-infinity / routing loop).

**Kịch bản 2 (RIP AD 120 ↔ OSPF AD 110):**
- Prefix gốc trong RIP (AD 120) được R2 đưa vào OSPF (AD 110). R3 thấy OSPF (110) < RIP (120) → R3 bỏ route RIP, chọn đi vòng qua OSPF → redistribute ngược vào RIP → **routing loop**!`,
    },
    {
      heading: 'Kỹ thuật chống Loop: Route Tagging & Chỉnh AD',
      body: `Có 2 kỹ thuật chuẩn để xử lý triệt để mutual redistribution tại nhiều điểm:

### 1. Route Tagging với Route-Map (khuyến nghị)
Đánh dấu **tag** khi đưa route từ miền A sang miền B, và **deny** các route mang tag đó khi đưa từ miền B ngược về miền A.

\`\`\`
! Cấu hình giống nhau trên cả R2 và R3 (OSPF <-> EIGRP)
route-map OSPF-TO-EIGRP deny 10
 match tag 90
route-map OSPF-TO-EIGRP permit 20
 set tag 110
!
route-map EIGRP-TO-OSPF deny 10
 match tag 110
route-map EIGRP-TO-OSPF permit 20
 set tag 90
!
router eigrp 100
 redistribute ospf 1 metric 10000 100 255 1 1500 route-map OSPF-TO-EIGRP
!
router ospf 1
 redistribute eigrp 100 subnets route-map EIGRP-TO-OSPF
\`\`\`

> **Lưu ý:** Route tagging **ngăn route feedback (loop)**, nhưng **không tự giải quyết suboptimal routing** nếu AD của giao thức đích thấp hơn AD của giao thức nguồn (ví dụ D EX 170 vs OSPF 110).

### 2. Chỉnh Administrative Distance (giải quyết suboptimal routing)
Nâng AD của route external trong giao thức đích cao hơn AD của giao thức nguồn:

\`\`\`
! Trên R2 và R3: nâng AD của OSPF external lên 175 (> EIGRP external 170)
router ospf 1
 distance ospf external 175
!
! Hoặc chỉnh AD cho từng prefix cụ thể bằng lệnh distance <AD> <src-router-id> <wildcard> <ACL>
router ospf 1
 distance 175 0.0.0.0 255.255.255.255 EIGRP-PREFIXES
\`\`\`

- Trong EIGRP, lệnh \`distance eigrp <internal> <external>\` cho phép đổi AD internal (mặc định 90) và external (mặc định 170).
- Trong OSPF, \`distance ospf intra-area <x> inter-area <y> external <z>\` cho phép chỉnh riêng AD cho từng loại route.

> **Lưu ý thi:** Kết hợp **Route Tagging** (chặn loop) + **AD tuning** (chặn suboptimal routing) là mô hình hoàn chỉnh nhất cho bài thi ENARSI.`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Không thấy route nào được redistribute vào EIGRP/RIP | Quên seed metric (\`metric\` hoặc \`default-metric\`) | \`show running-config \| section router\`, \`show ip protocols\` |
| Chỉ thấy mạng classful trong OSPF sau redistribution | Quên từ khoá \`subnets\` trong lệnh \`redistribute ... subnets\` | \`show running-config \| section router ospf\` |
| Route O E1/O E2 không xuất hiện trong BGP | Quên \`match internal external 1 external 2\` khi redistribute OSPF vào BGP | \`show ip bgp\`, \`show running-config \| section router bgp\` |
| LSA Type 5 có trong OSPF LSDB nhưng không vào RIB | Forward Address (FA) khác 0.0.0.0 không reachable qua OSPF, hoặc router-id trùng, hoặc filter | \`show ip ospf database external <prefix>\`, \`show ip route <FA>\` |
| Connected subnet của interface chạy giao thức nguồn bị thiếu | Interface không nằm trong giao thức nguồn và quên \`redistribute connected\` hoặc bị route-map lọc | \`show ip route connected\`, \`show route-map\` |
| Suboptimal routing qua miền khác tại 2 điểm redistribute | AD của giao thức đích thấp hơn AD gốc (OSPF 110 < RIP 120 / D EX 170) | \`show ip route <prefix>\`, \`show ip protocols\` |
| Routing loop / traffic ping-pong giữa 2 ASBR | Mutual redistribution thiếu route tagging hoặc distribute-list chặn route feedback | \`traceroute\`, \`show ip route <prefix>\` (xem Tag), \`show route-map\` |
| Route bị mất một phần sau khi gắn route-map | Quên mệnh đề \`permit\` cuối cùng trong route-map (implicit deny all) | \`show route-map <name>\` (xem match counter) |`,
    },
  ],
  keyCommands: [
    { cmd: 'redistribute ospf 1 metric 10000 100 255 1 1500', desc: 'Redistribute OSPF vào EIGRP kèm seed metric bắt buộc' },
    { cmd: 'redistribute eigrp 100 subnets route-map E2O', desc: 'Redistribute EIGRP vào OSPF bao gồm cả subnet (classless)' },
    { cmd: 'redistribute ospf 1 match internal external 1 external 2', desc: 'Redistribute cả OSPF internal và external vào BGP' },
    { cmd: 'distance ospf external 175', desc: 'Tăng AD của OSPF external để tránh suboptimal routing với EIGRP external' },
    { cmd: 'distance eigrp 90 170', desc: 'Cấu hình AD cho EIGRP internal và external' },
    { cmd: 'show ip protocols', desc: 'Xem cấu hình redistribution, default-metric, AD và bộ lọc đang áp dụng' },
    { cmd: 'show ip route <prefix>', desc: 'Kiểm tra nguồn route, AD, metric, và giá trị Route Tag hiện tại' },
    { cmd: 'show ip ospf database external <prefix>', desc: 'Kiểm tra LSA Type 5, metric type (E1/E2), Tag và Forward Address' },
    { cmd: 'show ip eigrp topology <prefix/len>', desc: 'Xem chi tiết route EIGRP external, originating router và tag' },
    { cmd: 'show route-map <name>', desc: 'Xem điều kiện match/set và bộ đếm gói/route khớp của route-map' },
  ],
  quiz: [
    {
      q: 'Kỹ sư cấu hình "redistribute ospf 1" dưới "router eigrp 100" nhưng các router EIGRP không học được bất kỳ route OSPF nào. Nguyên nhân khả dĩ nhất?',
      options: ['Thiếu từ khoá subnets', 'Thiếu seed metric nên EIGRP gán metric infinity', 'EIGRP không hỗ trợ redistribute từ OSPF', 'AD của OSPF cao hơn EIGRP'],
      answer: 1,
      explain: 'Seed metric mặc định của EIGRP khi redistribute từ giao thức khác là infinity → không có route nào được quảng bá nếu không khai báo metric hoặc default-metric.',
    },
    {
      q: 'Sau khi cấu hình "redistribute eigrp 100" trên router OSPF, chỉ có mạng 10.0.0.0/8 xuất hiện trong OSPF, còn 172.16.10.0/24 và 192.168.1.0/25 đều mất. Nguyên nhân?',
      options: ['Thiếu seed metric', 'Thiếu từ khoá subnets trong lệnh redistribute', 'EIGRP đang bật auto-summary', 'OSPF area là stub'],
      answer: 1,
      explain: 'Không có từ khoá "subnets", OSPF chỉ redistribute các mạng classful và bỏ qua mọi subnet (classless).',
    },
    {
      q: 'Router R1 có hai đường tới 10.50.0.0/16 trong OSPF: một route O E1 với tổng cost 500, và một route O E2 với seed metric 20 (cost nội bộ tới ASBR là 10). R1 chọn route nào?',
      options: ['O E2 vì metric 20 nhỏ hơn 500', 'O E1 vì O E1 luôn được ưu tiên hơn O E2', 'Load balance cả hai', 'Không chọn route nào'],
      answer: 1,
      explain: 'Thứ tự ưu tiên chọn đường trong OSPF: O > O IA > O E1 > O E2. O E1 luôn thắng O E2 bất kể giá trị metric.',
    },
    {
      q: 'Trong mô hình mutual redistribution 2 điểm giữa EIGRP và OSPF, route 192.168.99.0/24 là EIGRP external (AD 170) từ một AS khác. Tại ASBR thứ hai, route này bị học lại qua OSPF (AD 110) gây suboptimal routing. Hai giải pháp kết hợp chuẩn để chống cả loop và suboptimal routing là gì? (Chọn 2)',
      options: ['Dùng route-map đánh tag và chặn route mang tag khi redistribute ngược lại', 'Tăng AD của OSPF external lên lớn hơn 170 (ví dụ distance ospf external 175)', 'Đổi OSPF metric-type thành E1', 'Bật split-horizon trên interface OSPF'],
      answer: [0, 1],
      explain: 'Route tagging ngăn route feedback/loop; tăng AD của OSPF external (> 170) giúp ASBR ưu tiên đường EIGRP gốc thay vì đi vòng qua OSPF.',
    },
    {
      q: 'Khi redistribute OSPF vào BGP bằng lệnh "redistribute ospf 1", loại route OSPF nào được đưa vào BGP mặc định?',
      options: ['Tất cả O, O IA, O E1, O E2', 'Chỉ OSPF internal (O và O IA)', 'Chỉ OSPF external (O E1 và O E2)', 'Không có route nào cho đến khi thêm subnets'],
      answer: 1,
      explain: 'Mặc định BGP chỉ redistribute OSPF internal routes (O, O IA). Muốn đưa cả external phải thêm "match internal external 1 external 2".',
    },
    {
      q: 'Trên router OSPF, lệnh "show ip ospf database external 10.9.9.0" thấy LSA Type 5 với Forward Address = 10.1.12.2, nhưng 10.9.9.0/24 không xuất hiện trong RIB. Nguyên nhân cần kiểm tra đầu tiên?',
      options: ['Seed metric quá lớn', 'Router không có route OSPF (intra/inter-area) tới địa chỉ Forward Address 10.1.12.2', 'Thiếu lệnh subnets trên router nhận', 'MTU mismatch'],
      answer: 1,
      explain: 'Khi LSA Type 5 có Forward Address khác 0.0.0.0, router phải có route OSPF (O hoặc O IA) tới FA thì mới cài external route vào bảng định tuyến.',
    },
    {
      q: 'Kỹ sư gắn route-map gồm một mệnh đề duy nhất: "route-map TAG deny 10 / match tag 110" vào lệnh redistribute. Kết quả?',
      options: ['Chỉ chặn các route có tag 110, cho qua các route còn lại', 'Chặn toàn bộ mọi route vì implicit deny ở cuối route-map', 'Gắn tag 110 cho mọi route', 'Báo lỗi cú pháp'],
      answer: 1,
      explain: 'Route-map luôn có implicit deny all ở cuối. Cần thêm một mệnh đề "route-map TAG permit 20" (không có match) để cho phép các route còn lại.',
    },
    {
      q: 'Tại sao khi cấu hình "redistribute eigrp 100 subnets" vào OSPF, các mạng connected của interface đang chạy EIGRP cũng xuất hiện trong OSPF dù không có lệnh "redistribute connected"?',
      options: ['OSPF luôn tự redistribute mọi mạng connected', 'IOS tự động bao gồm các interface connected đang tham gia giao thức nguồn khi redistribute giao thức đó', 'Do tính năng auto-summary', 'Chỉ xảy ra với Loopback'],
      answer: 1,
      explain: 'Khi redistribute giao thức X vào Y, IOS đưa vào cả các route trong RIB thuộc X lẫn các mạng connected trên interface đang bật X.',
    },
    {
      q: 'Trong mutual redistribution giữa RIP (AD 120) và OSPF (AD 110) tại hai router R2 và R3, vấn đề nào dễ xảy ra nhất cho các prefix gốc từ RIP?',
      options: ['Không thể redistribute vì RIP dùng hop count', 'R3 học prefix RIP qua OSPF (AD 110 < 120), ghi đè đường RIP gốc và redistribute ngược vào RIP gây loop', 'OSPF tự động nâng AD lên 130', 'RIP luôn thắng vì hop count nhỏ hơn cost'],
      answer: 1,
      explain: 'AD của OSPF (110) thấp hơn RIP (120) nên ASBR thứ hai sẽ ưu tiên đường OSPF thay vì RIP gốc, dẫn tới suboptimal routing và loop nếu không chặn.',
    },
    {
      q: 'Lệnh nào kiểm tra nhanh giá trị Route Tag của một prefix đang nằm trong bảng định tuyến IPv4?',
      options: ['show ip route summary', 'show ip route <prefix>', 'show ip cef summary', 'show ip interface brief'],
      answer: 1,
      explain: 'Lệnh "show ip route <prefix>" hiển thị chi tiết nguồn giao thức, AD, metric, thời gian và trường "Route tag <value>".',
    },
  ],
};
