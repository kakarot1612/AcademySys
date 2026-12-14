export default {
  id: 'encor-bgp',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'BGP: eBGP/iBGP, Neighbor States, Path Selection & Network Statement',
  summary: 'Nguyên lý eBGP và iBGP, 6 trạng thái phiên BGP, thuật toán chọn đường tốt nhất (Best Path Selection), lệnh network và xử lý Next-Hop.',
  order: 8,
  sections: [
    {
      heading: 'Tổng quan BGP và So sánh eBGP vs iBGP',
      body: `**BGP-4** (Border Gateway Protocol – RFC 4271) là giao thức định tuyến **Path Vector** duy nhất được dùng giữa các Autonomous System (AS) trên Internet.
- Chạy trên **TCP port 179** → tin cậy, không có multicast discovery, bắt buộc khai báo neighbor thủ công.
- Hỗ trợ 2-byte AS (1–65535; Private AS: **64512–65534**) và 4-byte AS (Private: 4200000000–4294967294).
- **Keepalive / Hold timer** mặc định: **60s / 180s** (khi lệch timer giữa 2 peer, BGP chọn giá trị **nhỏ hơn** trong hai bên).

**So sánh eBGP và iBGP:**
| Đặc điểm | eBGP (External BGP) | iBGP (Internal BGP) |
|---|---|---|
| Quan hệ AS | Khác AS | **Cùng AS** |
| Administrative Distance (AD) | **20** | **200** |
| TTL mặc định của gói BGP | **1** (cần \`ebgp-multihop\` nếu nối qua Loopback/nhiều hop) | **255** |
| Thay đổi Next-Hop | Tự đổi thành IP của chính mình | **Giữ nguyên** Next-Hop gốc (dùng \`next-hop-self\` trên biên AS) |
| Chống Loop | **AS_PATH**: drop route nếu thấy AS của chính mình trong AS_PATH | **iBGP Split Horizon**: không quảng bá route học từ iBGP sang iBGP khác |
| Yêu cầu topology | Thường nối trực tiếp | Phải **Full-Mesh**, hoặc dùng **Route Reflector (RR)** / **Confederation** |

> **Lưu ý thi:** Vì iBGP không đổi Next-Hop, router bên trong AS có thể không biết đường tới subnet WAN của eBGP peer → route bị đánh dấu không hợp lệ (không có dấu \`>\`). Khắc phục bằng \`neighbor <ip> next-hop-self\` trên edge router.`
    },
    {
      heading: '6 trạng thái Neighbor BGP (FSM) và các loại bản tin',
      body: `**4 loại bản tin BGP:**
1. **OPEN**: thiết lập phiên (chứa BGP version 4, My AS, Hold Time, BGP Router ID, Capabilities).
2. **UPDATE**: quảng bá route mới kèm Path Attributes hoặc thu hồi route (Withdrawn Routes).
3. **KEEPALIVE**: gửi định kỳ (mặc định 60s) để duy trì phiên.
4. **NOTIFICATION**: báo lỗi nghiêm trọng và **ngắt ngay** phiên TCP.

**6 trạng thái BGP Finite State Machine (FSM):**
| Trạng thái | Ý nghĩa |
|---|---|
| **1. Idle** | Chưa bắt đầu kết nối TCP (hoặc chưa có route tới IP neighbor, hoặc bị shutdown) |
| **2. Connect** | Đang chờ hoàn tất TCP 3-way handshake |
| **3. Active** | TCP handshake thất bại, router đang chủ động thử kết nối TCP lại |
| **4. OpenSent** | TCP đã lên; đã gửi bản tin OPEN và đang chờ OPEN từ đầu kia |
| **5. OpenConfirm** | Đã nhận OPEN hợp lệ; đã gửi KEEPALIVE và chờ KEEPALIVE xác nhận |
| **6. Established** | Phiên BGP hoàn tất! Bắt đầu trao đổi bản tin UPDATE |

**Lỗi phổ biến khi kẹt ở Idle / Active:**
- Không có IP reachability (thiếu route IGP/static tới IP neighbor).
- Lệch \`update-source\` (một đầu dùng Loopback, đầu kia dùng IP cổng vật lý).
- eBGP dùng Loopback nhưng quên \`neighbor <ip> ebgp-multihop <n>\` (hoặc \`disable-connected-check\` nếu nối trực tiếp 1 hop).
- Firewall/ACL chặn **TCP port 179**, sai AS number, hoặc sai mật khẩu MD5.

> **Lưu ý thi:** Trạng thái **Active** trong BGP là **XẤU** (đang cố kết nối TCP nhưng không được). Trong \`show ip bgp summary\`, cột \`State/PfxRcd\` hiện **con số** (kể cả \`0\`) nghĩa là đã **Established**; hiện chữ (\`Idle\`, \`Active\`) nghĩa là phiên chưa lên.`
    },
    {
      heading: 'Path Attributes và Thuật toán BGP Best Path Selection',
      body: `BGP không dùng bandwidth/delay như IGP mà chọn đường dựa trên các **Path Attributes (PA)**:
- **Well-known Mandatory** (mọi UPDATE đều phải có): \`ORIGIN\`, \`AS_PATH\`, \`NEXT_HOP\`.
- **Well-known Discretionary**: \`LOCAL_PREF\`, \`ATOMIC_AGGREGATE\`.
- **Optional Transitive**: \`AGGREGATOR\`, \`COMMUNITY\`.
- **Optional Non-transitive**: \`MED\`, \`ORIGINATOR_ID\`, \`CLUSTER_LIST\`.

**Thứ tự 10 bước BGP Best Path Selection trên Cisco IOS (Mẹo nhớ: *N WLLA OMNI*):**
*(Trước tiên: **Next-Hop phải reachable** trong RIB; nếu không, bỏ qua tuyến đó).*
1. **Weight** (Cisco proprietary) — **Cao nhất** (chỉ có ý nghĩa cục bộ trên router, mặc định: 32768 cho route local, 0 cho route học được).
2. **Local Preference (LOCAL_PREF)** — **Cao nhất** (mặc định 100; truyền trong toàn AS qua iBGP → điều hướng **outbound traffic** rời khỏi AS).
3. **Locally Originated** — ưu tiên route tự sinh ra (\`network\`, \`aggregate\`, \`redistribute\`, Next-Hop \`0.0.0.0\`).
4. **AS_PATH** — **Ngắn nhất** (ít AS hop nhất).
5. **Origin Type** — Thấp nhất theo thứ tự: **\`i\` (IGP) > \`e\` (EGP) > \`?\` (Incomplete / redistributed)**.
6. **MED (Multi-Exit Discriminator)** — **Thấp nhất** (mặc định 0; gửi sang AS lân cận để gợi ý lối vào → điều hướng **inbound traffic**; mặc định chỉ so sánh giữa các route từ **cùng 1 AS lân cận**).
7. **eBGP hơn iBGP** (ưu tiên đường học từ eBGP hơn iBGP).
8. **IGP Metric tới BGP Next-Hop** — **Thấp nhất** (hot-potato routing).
9. **Đường cũ nhất (Oldest eBGP path)** — tăng độ ổn định.
10. **Lowest BGP Router ID** của neighbor → **Lowest Neighbor IP address**.

> **Lưu ý thi:** **Weight** và **LOCAL_PREF** chọn **CAO NHẤT**; hầu hết các tiêu chí còn lại (AS_PATH, MED, IGP metric, Router ID) chọn **THẤP NHẤT**. Weight chỉ tác động 1 router; LOCAL_PREF tác động cả AS.`
    },
    {
      heading: 'Lệnh network, Cấu hình cơ bản và Xác minh BGP',
      body: `**Quy tắc vàng của lệnh \`network\` trong BGP** (khác hoàn toàn OSPF/EIGRP!):
- Lệnh \`network <prefix> mask <mask>\` trong BGP **KHÔNG** bật BGP trên interface.
- Nó chỉ quảng bá prefix vào BGP **khi và chỉ khi prefix đó tồn tại CHÍNH XÁC (exact match cả network lẫn subnet mask)** trong bảng định tuyến (RIB) của router!
- Nếu không khớp chính xác mask (ví dụ RIB có \`10.1.1.0/24\` nhưng khai \`network 10.1.0.0 mask 255.255.0.0\`), BGP sẽ **không quảng bá**. Giải pháp phổ biến là tạo một static route trỏ về **Null0** (\`ip route 10.1.0.0 255.255.0.0 Null0\`).

\`\`\`
router bgp 65001
 bgp router-id 1.1.1.1
 bgp log-neighbor-changes
 !
 ! iBGP peer qua Loopback
 neighbor 2.2.2.2 remote-as 65001
 neighbor 2.2.2.2 update-source Loopback0
 neighbor 2.2.2.2 next-hop-self
 !
 ! eBGP peer nối trực tiếp
 neighbor 203.0.113.2 remote-as 65002
 !
 ! eBGP peer qua Loopback (multi-hop)
 neighbor 4.4.4.4 remote-as 65003
 neighbor 4.4.4.4 update-source Loopback0
 neighbor 4.4.4.4 ebgp-multihop 2
 !
 ! Quảng bá prefix (phải exact-match trong RIB)
 network 192.168.10.0 mask 255.255.255.0
\`\`\`

**Đọc ký hiệu trong \`show ip bgp\`:**
- \`*\` = **Valid** (Next-Hop reachable).
- \`>\` = **Best** (được chọn làm đường tốt nhất để cài vào RIB và quảng bá cho peer).
- \`i\` = học qua **iBGP**.
- \`r\` = **RIB-failure** (không cài được vào RIB, thường do có route IGP/Static với AD tốt hơn).
- Cuối dòng: \`i\` (Origin IGP từ lệnh \`network\`), \`?\` (Incomplete từ \`redistribute\`).

> **Lưu ý thi:** Khi thay đổi routing policy (route-map, prefix-list), tránh dùng \`clear ip bgp *\` (hard reset làm rớt phiên). Hãy dùng **Route Refresh**: \`clear ip bgp * soft in\` hoặc \`clear ip bgp * soft out\`.`
    }
  ],
  keyCommands: [
    { cmd: 'show ip bgp summary', desc: 'Xem danh sách peer, AS, uptime và trạng thái/số prefix nhận (State/PfxRcd)' },
    { cmd: 'show ip bgp', desc: 'Xem bảng BGP table (Next-Hop, Metric/MED, LocPrf, Weight, AS_PATH, Origin)' },
    { cmd: 'show ip bgp neighbors <ip>', desc: 'Xem chi tiết FSM state, TCP port, timers, capabilities, số bản tin' },
    { cmd: 'show ip bgp neighbors <ip> advertised-routes', desc: 'Xem các prefix đã quảng bá tới neighbor (sau outbound policy)' },
    { cmd: 'show ip bgp neighbors <ip> received-routes', desc: 'Xem prefix gốc nhận từ neighbor (cần bật soft-reconfiguration inbound)' },
    { cmd: 'neighbor <ip> remote-as <asn>', desc: 'Khai báo BGP neighbor và AS của đầu bên kia' },
    { cmd: 'neighbor <ip> update-source Loopback0', desc: 'Đặt IP nguồn cho phiên TCP BGP (bắt buộc khi peer bằng Loopback)' },
    { cmd: 'neighbor <ip> next-hop-self', desc: 'Đổi Next-Hop thành IP của chính router khi quảng bá sang iBGP peer' },
    { cmd: 'neighbor <ip> ebgp-multihop <ttl>', desc: 'Tăng TTL cho phiên eBGP không nối trực tiếp hoặc qua Loopback' },
    { cmd: 'clear ip bgp * soft', desc: 'Áp dụng lại BGP policy mà không làm ngắt phiên TCP (Route Refresh)' }
  ],
  quiz: [
    { q: 'Trong bảng output "show ip bgp summary", cột State/PfxRcd của một neighbor hiển thị là "Active". Điều này có nghĩa là gì?', options: ['Phiên BGP đã thiết lập thành công và đang hoạt động', 'Router chưa thiết lập được kết nối TCP tới neighbor và đang tiếp tục thử lại', 'Neighbor đang ở trạng thái shutdown', 'Phiên BGP đang gửi bản tin UPDATE'], answer: 1, explain: 'Active nghĩa là TCP handshake thất bại và router đang cố gắng kết nối lại. Phiên chỉ Established khi cột này hiện số lượng prefix (kể cả 0).' },
    { q: 'Hai router thiết lập eBGP bằng địa chỉ Loopback0 (nối trực tiếp nhau 1 hop). Ngoài "remote-as", hai lệnh nào cần cấu hình để phiên BGP lên được? (Chọn 2)', options: ['neighbor <ip> update-source Loopback0', 'neighbor <ip> next-hop-self', 'neighbor <ip> ebgp-multihop 2 (hoặc disable-connected-check)', 'neighbor <ip> route-reflector-client'], answer: [0, 2], explain: 'Peer qua Loopback cần update-source Loopback0 để khớp IP nguồn, và eBGP mặc định TTL=1 + connected check nên cần ebgp-multihop hoặc disable-connected-check.' },
    { q: 'Thứ tự 4 bước đầu tiên trong thuật toán BGP Best Path Selection trên router Cisco (sau khi kiểm tra Next-Hop reachable) là gì?', options: ['Local Pref → Weight → AS_PATH → Origin', 'Weight → Local Pref → Locally Originated → AS_PATH', 'Weight → AS_PATH → Local Pref → MED', 'AS_PATH → Weight → Local Pref → Origin'], answer: 1, explain: 'Thứ tự chuẩn Cisco (N WLLA OMNI): Next-Hop reachable → Weight (cao nhất) → Local Pref (cao nhất) → Locally Originated → AS_PATH (ngắn nhất).' },
    { q: 'Thuộc tính BGP nào được dùng để điều hướng lưu lượng ĐI RA (outbound) cho toàn bộ các router trong cùng một AS?', options: ['Weight', 'MED', 'Local Preference', 'AS_PATH Prepending'], answer: 2, explain: 'Local Preference (cao hơn được ưu tiên) được lan truyền cho mọi iBGP router trong cùng AS nên điều khiển đồng nhất lối ra khỏi AS. Weight chỉ cục bộ trên 1 router.' },
    { q: 'Router R1 nhận prefix 10.20.0.0/16 từ eBGP rồi quảng bá sang iBGP peer R2. Trên R2, prefix hiện trong "show ip bgp" nhưng thiếu dấu ">" (best) và không vào RIB. Nguyên nhân phổ biến nhất là gì?', options: ['AD của iBGP là 200 quá cao', 'Next-Hop của prefix là IP của eBGP peer mà R2 không có route tới (thiếu next-hop-self trên R1)', 'Thiếu lệnh ebgp-multihop trên R2', 'AS_PATH của prefix quá dài'], answer: 1, explain: 'iBGP mặc định giữ nguyên Next-Hop của eBGP peer. Nếu R2 không biết đường tới Next-Hop đó, route không valid và không có dấu ">". Dùng next-hop-self trên R1 để khắc phục.' },
    { q: 'Bảng định tuyến của R1 chỉ có tuyến "C 172.16.10.0/24". Kỹ sư gõ lệnh "network 172.16.0.0 mask 255.255.0.0" dưới "router bgp 65001". Điều gì xảy ra?', options: ['BGP quảng bá 172.16.0.0/16 bình thường', 'BGP tự động quảng bá 172.16.10.0/24', 'BGP không quảng bá gì cả vì không có tuyến khớp chính xác 172.16.0.0/16 trong RIB', 'BGP tự tạo một route Null0 cho 172.16.0.0/16'], answer: 2, explain: 'Lệnh network trong BGP yêu cầu exact-match cả prefix lẫn subnet mask trong bảng định tuyến (RIB).' },
    { q: 'Quy tắc iBGP Split Horizon phát biểu điều gì?', options: ['Không quảng bá route học từ eBGP sang iBGP', 'Không quảng bá route học từ một iBGP peer sang một iBGP peer khác', 'Không nhận route có chứa AS của chính mình trong AS_PATH', 'Không dùng iBGP trên interface Ethernet'], answer: 1, explain: 'Để chống loop trong cùng AS (vì iBGP không thêm AS vào AS_PATH), router không quảng bá route học từ iBGP sang iBGP khác, đòi hỏi full-mesh hoặc Route Reflector.' },
    { q: 'BGP sử dụng giao thức vận chuyển, cổng TCP và giá trị AD (eBGP / iBGP) nào?', options: ['UDP 179; AD 20 / 200', 'TCP 179; AD 20 / 200', 'TCP 179; AD 200 / 20', 'IP protocol 179; AD 90 / 170'], answer: 1, explain: 'BGP chạy trên TCP port 179. AD mặc định của eBGP là 20 và iBGP là 200.' },
    { q: 'Trong BGP Best Path Selection, thứ tự ưu tiên của thuộc tính Origin Type là gì?', options: ['Incomplete (?) > EGP (e) > IGP (i)', 'IGP (i) > EGP (e) > Incomplete (?)', 'EGP (e) > IGP (i) > Incomplete (?)', 'Tất cả có độ ưu tiên ngang nhau'], answer: 1, explain: 'BGP ưu tiên Origin code thấp nhất: i (từ lệnh network) > e (EGP cũ) > ? (Incomplete, từ redistribute).' },
    { q: 'Thuộc tính nào chỉ có ý nghĩa cục bộ trên một router Cisco và KHÔNG bao giờ được gửi trong bản tin BGP UPDATE sang neighbor?', options: ['Local Preference', 'MED', 'Weight', 'Community'], answer: 2, explain: 'Weight là thuộc tính độc quyền của Cisco, chỉ tồn tại cục bộ trên router đó để chọn đường tốt nhất và không truyền sang peer nào.' }
  ]
};
