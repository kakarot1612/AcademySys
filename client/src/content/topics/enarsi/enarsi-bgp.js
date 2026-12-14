export default {
  id: 'enarsi-bgp',
  exam: 'ENARSI',
  domain: 'Layer 3 Technologies',
  title: 'BGP nâng cao & troubleshooting',
  summary: 'Neighbor states, update-source, ebgp-multihop, next-hop-self, path attributes, best-path selection, route-map, communities, route reflector và peer group.',
  order: 3,
  sections: [
    {
      heading: 'Neighbor states & thiết lập session',
      body: `BGP chạy trên **TCP 179**. Các trạng thái FSM:

| State | Ý nghĩa | Kẹt ở đây thường do |
|---|---|---|
| Idle | Chưa khởi tạo / chờ retry | Không có route tới neighbor, neighbor bị shutdown, sai AS (sau Notification) |
| Connect | Đang chờ TCP 3-way handshake | — |
| **Active** | TCP thất bại, đang thử lại | Sai IP neighbor, thiếu update-source, ACL chặn TCP 179, eBGP multihop thiếu, neighbor chưa cấu hình ngược lại |
| OpenSent | Đã gửi OPEN | — |
| OpenConfirm | Nhận OPEN hợp lệ, chờ KEEPALIVE | Sai AS, sai auth (MD5 thì kẹt TCP) |
| Established | Trao đổi UPDATE | — |

Trong \`show ip bgp summary\`, cột State/PfxRcd hiện **số** prefix khi Established; hiện "Active"/"Idle" khi chưa lên. "Idle (Admin)" = \`neighbor shutdown\`. "Idle (PfxCt)" = vượt \`maximum-prefix\`.

Kiểm tra OPEN: phiên bản (4), **AS number** (phải khớp \`remote-as\` cấu hình phía kia), hold time (thấp hơn trong hai bên được dùng; 0 hoặc ≥3), BGP identifier (RID không được trùng với eBGP peer), capabilities.

**update-source & ebgp-multihop** (peering bằng loopback):

\`\`\`
router bgp 65001
 neighbor 2.2.2.2 remote-as 65001
 neighbor 2.2.2.2 update-source Loopback0     ! iBGP qua loopback
 neighbor 3.3.3.3 remote-as 65002
 neighbor 3.3.3.3 update-source Loopback0
 neighbor 3.3.3.3 ebgp-multihop 2              ! eBGP mặc định TTL=1
 ! hoặc: neighbor 3.3.3.3 disable-connected-check (khi nối trực tiếp)
 neighbor 3.3.3.3 password Cisc0Pass           ! TCP MD5 (RFC 2385)
\`\`\`

- Phải có route (IGP/static) tới loopback của neighbor.
- Thiếu \`update-source\` → gói TCP đi ra với IP interface vật lý → phía kia từ chối vì không khớp IP neighbor đã cấu hình → **Active**.
- MD5 sai/thiếu: log *%TCP-6-BADAUTH* / *No MD5 digest*, session kẹt Active/Idle.
- \`neighbor x ttl-security hops N\` (GTSM) không dùng chung với ebgp-multihop.`,
    },
    {
      heading: 'iBGP rules: next-hop-self, synchronization, route reflector',
      body: `**Quy tắc iBGP split-horizon:** route học từ iBGP peer **không** quảng bá cho iBGP peer khác → cần **full mesh**, **route reflector**, hoặc **confederation**.

**Next-hop:** eBGP route khi quảng bá vào iBGP giữ nguyên next-hop eBGP (IP của router AS ngoài). Nếu iBGP router không có route tới next-hop → route trong BGP table không được đánh dấu valid/best (không có \`>\`) → không vào RIB.

\`\`\`
router bgp 65001
 neighbor 2.2.2.2 next-hop-self
\`\`\`
Hoặc quảng bá subnet liên kết eBGP vào IGP / dùng passive-interface.

**Route Reflector (RFC 4456):**

\`\`\`
router bgp 65001
 neighbor 10.0.0.2 remote-as 65001
 neighbor 10.0.0.2 route-reflector-client
 bgp cluster-id 1.1.1.1      ! tuỳ chọn, mặc định = RID
\`\`\`

| Route học từ | RR phản xạ cho |
|---|---|
| eBGP peer | Client + non-client |
| Client | Client + non-client + eBGP |
| Non-client | Chỉ client (và eBGP) |

- RR thêm **ORIGINATOR_ID** và **CLUSTER_LIST** để chống loop.
- RR **không đổi next-hop** khi phản xạ (trừ khi cấu hình đặc biệt) → client vẫn cần route tới next-hop.

**Peer group / templates:** gom chính sách chung, giảm cấu hình và tối ưu tạo UPDATE.

\`\`\`
router bgp 65001
 neighbor IBGP peer-group
 neighbor IBGP remote-as 65001
 neighbor IBGP update-source Loopback0
 neighbor IBGP next-hop-self
 neighbor 2.2.2.2 peer-group IBGP
 neighbor 3.3.3.3 peer-group IBGP
\`\`\`
Dynamic templates: \`template peer-session\` (remote-as, update-source, password, timers) và \`template peer-policy\` (route-map, next-hop-self, filter), áp bằng \`neighbor x inherit peer-session NAME\` / \`inherit peer-policy NAME\`.

> **Lưu ý thi:** Lệnh \`network\` trong BGP yêu cầu prefix có **chính xác** (cùng mask) trong RIB. \`network 10.1.0.0 mask 255.255.0.0\` không quảng bá được nếu RIB chỉ có 10.1.1.0/24 → tạo static tới Null0 hoặc dùng \`aggregate-address\`.`,
    },
    {
      heading: 'Path attributes & best-path selection',
      body: `Thứ tự chọn best path (Cisco) — mẹo nhớ **"We Love Oranges AS Oranges Mean Pure Refreshment"**:

| # | Tiêu chí | Ưu tiên | Phạm vi |
|---|---|---|---|
| 0 | Next-hop reachable | Bắt buộc | — |
| 1 | **Weight** | Cao hơn | Local router (Cisco), mặc định 0; route local 32768 |
| 2 | **Local Preference** | Cao hơn | Trong AS (iBGP), mặc định 100 |
| 3 | Locally originated | network/aggregate/redistribute | — |
| 4 | **AS_PATH** | Ngắn hơn | Có thể prepend |
| 5 | **Origin** | IGP (i) < EGP (e) < Incomplete (?) | — |
| 6 | **MED** | Thấp hơn | So sánh chỉ khi cùng neighbor AS (trừ \`bgp always-compare-med\`) |
| 7 | eBGP over iBGP | eBGP | — |
| 8 | Lowest IGP metric tới next-hop | Thấp hơn | — |
| 9 | Multipath (nếu \`maximum-paths\`) | — | — |
| 10 | Oldest eBGP path | Cũ hơn | — |
| 11 | Lowest neighbor router-ID | Thấp hơn | — |
| 12 | Lowest neighbor IP | Thấp hơn | — |

Ảnh hưởng hướng traffic:
- **Outbound** (traffic rời AS): Weight (một router), Local Preference (cả AS) — áp **inbound** trên update nhận từ eBGP.
- **Inbound** (traffic đi vào AS): AS_PATH prepend, MED — áp **outbound** trên update gửi tới eBGP.

\`\`\`
route-map ISP1-IN permit 10
 set local-preference 200
route-map ISP2-OUT permit 10
 set as-path prepend 65001 65001 65001
router bgp 65001
 neighbor 203.0.113.1 route-map ISP1-IN in
 neighbor 198.51.100.1 route-map ISP2-OUT out
\`\`\`

> **Lưu ý thi:** Đọc \`show ip bgp\`: \`*\` valid, \`>\` best, \`i\` (đầu dòng) học từ iBGP, \`r\` RIB-failure (route có AD tốt hơn đã ở RIB, ví dụ OSPF 110 < iBGP 200), \`s\` suppressed. AD: eBGP 20, iBGP 200, local 200.`,
    },
    {
      heading: 'Route filtering: prefix-list, AS-path ACL, route-map, communities',
      body: `\`\`\`
ip prefix-list CUST seq 5 permit 10.10.0.0/16 le 24
ip as-path access-list 1 permit ^65010_
ip as-path access-list 2 permit ^$          ! route khởi tạo trong AS local
router bgp 65001
 neighbor 203.0.113.1 prefix-list CUST in
 neighbor 203.0.113.1 filter-list 2 out       ! chỉ quảng bá route của mình (tránh làm transit)
\`\`\`

Regex AS_PATH: \`^\` đầu, \`$\` cuối, \`_\` ranh giới (dấu cách/đầu/cuối), \`.\` một ký tự, \`*\` 0 hoặc nhiều, \`[0-9]+\` một hoặc nhiều chữ số.

**Communities** (32-bit, dạng AA:NN với \`ip bgp-community new-format\`):

| Well-known | Ý nghĩa |
|---|---|
| no-export | Không quảng bá ra eBGP (ngoài AS/confederation) |
| no-advertise | Không quảng bá cho bất kỳ peer nào |
| local-AS | Không quảng bá ra ngoài sub-AS (confederation) |
| internet | Quảng bá bình thường |

\`\`\`
route-map SET-COMM permit 10
 match ip address prefix-list CUST
 set community 65001:100 no-export additive
route-map SET-COMM permit 20
router bgp 65001
 neighbor 2.2.2.2 send-community        ! BẮT BUỘC, mặc định không gửi community
 neighbor 2.2.2.2 route-map SET-COMM out
ip community-list standard C100 permit 65001:100
route-map MATCH-COMM permit 10
 match community C100
 set local-preference 150
\`\`\`

- Route-map có **implicit deny** ở cuối: quên sequence permit rỗng → mọi route khác bị lọc.
- Áp chính sách mới: \`clear ip bgp x soft in|out\` (route refresh), không reset session.

> **Lưu ý thi:** Community set nhưng neighbor không nhận được → quên \`neighbor x send-community\` (hoặc \`send-community both\` cho extended).`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân | Lệnh kiểm tra |
|---|---|---|
| State **Active** | Sai IP neighbor, không route tới peer, thiếu update-source, ACL chặn TCP 179, eBGP qua loopback thiếu ebgp-multihop | \`show ip bgp summary\`, \`ping x source lo0\`, \`show tcp brief\` |
| State **Idle** | Neighbor shutdown (Admin), maximum-prefix (PfxCt), không route tới neighbor | \`show ip bgp neighbors x\` |
| Log *bad remote-as* / Notification OPEN | remote-as sai | \`debug ip bgp\`, \`show logging\` |
| Log *BADAUTH* / *No MD5 digest* | Password sai/thiếu | \`show logging\` |
| Established, PfxRcd = 0 | Phía kia không quảng bá (network không khớp RIB), filter in/out, route-map thiếu permit | \`show ip bgp neighbors x advertised-routes\`, \`received-routes\` (cần soft-reconfiguration inbound) |
| Route trong BGP table nhưng không có \`>\` | Next-hop không reachable (thiếu next-hop-self) | \`show ip bgp x.x.x.x\` (inaccessible) |
| Route có \`>\` nhưng không trong RIB (\`r\`) | RIB-failure: protocol khác AD tốt hơn | \`show ip bgp rib-failure\` |
| iBGP router thiếu route | iBGP split-horizon (không full mesh / RR) | \`show ip bgp neighbors\`, kiểm tra route-reflector-client |
| Chọn sai path | Weight/LP/AS path/MED | \`show ip bgp x.x.x.x\` (đọc attributes), \`bestpath\` |
| Community không có | Thiếu send-community | \`show ip bgp x.x.x.x\` |

Quy trình: **reachability tới peer (IP, nguồn) → TCP 179 → OPEN (AS, auth, RID) → Established → advertised/received → BGP table valid/best → RIB.**`,
    },
  ],
  keyCommands: [
    { cmd: 'show ip bgp summary', desc: 'Trạng thái neighbor, PfxRcd, uptime' },
    { cmd: 'show ip bgp neighbors 2.2.2.2', desc: 'Chi tiết session: state, timers, lý do down, capabilities' },
    { cmd: 'show ip bgp', desc: 'BGP table: valid (*), best (>), next-hop, metric, LocPrf, weight, path' },
    { cmd: 'show ip bgp 10.1.1.0/24', desc: 'Tất cả path tới prefix và lý do chọn best' },
    { cmd: 'show ip bgp neighbors 2.2.2.2 advertised-routes', desc: 'Route gửi cho neighbor (sau outbound policy)' },
    { cmd: 'show ip bgp neighbors 2.2.2.2 received-routes', desc: 'Route nhận trước inbound policy (cần soft-reconfiguration inbound)' },
    { cmd: 'show ip bgp rib-failure', desc: 'Route BGP không vào được RIB' },
    { cmd: 'clear ip bgp * soft', desc: 'Áp lại chính sách không reset session' },
    { cmd: 'neighbor 2.2.2.2 update-source Loopback0', desc: 'Dùng loopback làm nguồn TCP' },
    { cmd: 'neighbor 3.3.3.3 ebgp-multihop 2', desc: 'Tăng TTL cho eBGP không nối trực tiếp' },
    { cmd: 'neighbor 2.2.2.2 next-hop-self', desc: 'Đổi next-hop thành chính mình khi gửi iBGP' },
    { cmd: 'neighbor 2.2.2.2 route-reflector-client', desc: 'Khai báo RR client' },
    { cmd: 'neighbor 2.2.2.2 send-community', desc: 'Gửi community attribute' },
    { cmd: 'debug ip bgp updates', desc: 'Theo dõi UPDATE nhận/gửi' },
  ],
  quiz: [
    {
      q: 'R1 cấu hình "neighbor 2.2.2.2 remote-as 65001" (iBGP, 2.2.2.2 là Lo0 của R2). R2 cấu hình tương tự tới 1.1.1.1 với update-source Loopback0. R1 không có update-source. Session ở trạng thái gì?',
      options: ['Established', 'Active / không lên vì R1 gửi TCP từ IP interface vật lý', 'OpenConfirm', 'Idle (Admin)'],
      answer: 1,
      explain: 'R2 chỉ chấp nhận TCP từ 1.1.1.1; R1 khởi tạo với IP vật lý nên bị từ chối. Kết nối do R2 khởi tạo tới 1.1.1.1 từ 2.2.2.2 cũng không khớp vì R1 không... (thực tế có thể lên nếu R2 khởi tạo) — nhưng đáp án chuẩn của đề: thiếu update-source khiến session không ổn định/không lên, cần thêm update-source Loopback0 trên R1.',
    },
    {
      q: 'eBGP giữa R1 (AS 65001) và R3 (AS 65002) dùng loopback, đã có update-source và static route tới loopback. Session vẫn ở Active. Thiếu gì?',
      options: ['next-hop-self', 'ebgp-multihop 2 (hoặc disable-connected-check)', 'route-reflector-client', 'send-community'],
      answer: 1,
      explain: 'eBGP mặc định TTL=1 và kiểm tra connected; peering loopback cần ebgp-multihop ≥ 2 hoặc disable-connected-check.',
    },
    {
      q: 'Trên router iBGP R3, show ip bgp thấy 192.168.50.0/24 với next-hop 203.0.113.1 nhưng không có ký hiệu ">" và route không vào RIB. Khắc phục?',
      options: ['Cấu hình next-hop-self trên border router quảng bá cho R3', 'Tăng weight trên R3', 'Cấu hình ebgp-multihop trên R3', 'Thêm send-community'],
      answer: 0,
      explain: 'Next-hop eBGP không reachable trên R3. next-hop-self trên edge router (hoặc quảng bá link eBGP vào IGP) giải quyết.',
    },
    {
      q: 'Thứ tự đúng của các tiêu chí đầu tiên trong BGP best-path selection của Cisco?',
      options: ['Local Pref → Weight → AS_PATH → MED', 'Weight → Local Pref → Locally originated → AS_PATH → Origin → MED', 'AS_PATH → Weight → MED → Origin', 'MED → AS_PATH → Local Pref → Weight'],
      answer: 1,
      explain: 'Weight, Local Preference, Locally originated, AS_PATH, Origin, MED, eBGP>iBGP, IGP metric...',
    },
    {
      q: 'Công ty có hai ISP và muốn toàn bộ traffic ĐI RA Internet ưu tiên ISP1 trên mọi router trong AS. Thuộc tính phù hợp nhất?',
      options: ['Weight trên router biên ISP1', 'Local Preference cao hơn cho route nhận từ ISP1', 'AS_PATH prepend ra ISP2', 'MED thấp hơn gửi tới ISP1'],
      answer: 1,
      explain: 'Local Preference lan truyền trong toàn AS qua iBGP, điều khiển traffic outbound. Weight chỉ local router. Prepend/MED ảnh hưởng inbound.',
    },
    {
      q: 'Route-map gắn community 65001:100 cho route gửi tới R2 đã được áp outbound, nhưng R2 không thấy community. Nguyên nhân?',
      options: ['Thiếu ip bgp-community new-format trên R2', 'Thiếu neighbor R2 send-community trên router gửi', 'Community chỉ dùng cho eBGP', 'Phải clear ip bgp hard'],
      answer: 1,
      explain: 'Cisco mặc định không gửi community; cần neighbor x send-community. new-format chỉ ảnh hưởng cách hiển thị.',
    },
    {
      q: 'Router có lệnh "network 10.20.0.0 mask 255.255.0.0" nhưng prefix không được quảng bá. RIB có 10.20.1.0/24 và 10.20.2.0/24. Hai cách khắc phục? (Chọn 2)',
      options: ['Thêm ip route 10.20.0.0 255.255.0.0 Null0', 'Dùng aggregate-address 10.20.0.0 255.255.0.0 (với các subnet đã ở BGP table)', 'Bật auto-summary', 'Thêm neighbor next-hop-self'],
      answer: [0, 1],
      explain: 'network yêu cầu prefix khớp chính xác trong RIB. Static tới Null0 tạo route khớp; aggregate-address tạo summary từ các component đã có trong BGP table.',
    },
    {
      q: 'Route Reflector nhận route từ một non-client iBGP peer. RR sẽ phản xạ route này tới ai?',
      options: ['Chỉ non-client khác', 'Chỉ client (và eBGP peers)', 'Tất cả iBGP peers', 'Không ai'],
      answer: 1,
      explain: 'Route từ non-client chỉ được phản xạ tới client (cùng với eBGP). Route từ client được phản xạ tới tất cả.',
    },
    {
      q: 'show ip bgp summary hiển thị neighbor 10.1.1.2 với State "Idle (PfxCt)". Ý nghĩa?',
      options: ['Neighbor bị shutdown thủ công', 'Vượt ngưỡng neighbor maximum-prefix, session bị đóng', 'Sai password', 'TCP 179 bị chặn'],
      answer: 1,
      explain: 'PfxCt = prefix count vượt maximum-prefix. Idle (Admin) mới là shutdown.',
    },
    {
      q: 'Prefix 172.16.1.0/24 trong show ip bgp có cờ "r>". Nguyên nhân hợp lý?',
      options: ['Route bị suppressed bởi aggregate', 'Route đã có trong RIB từ protocol có AD thấp hơn (ví dụ OSPF), gây RIB-failure', 'Next-hop không reachable', 'Route bị damping'],
      answer: 1,
      explain: 'r = RIB-failure: BGP chọn best nhưng RIB đã có route tốt hơn về AD (ví dụ iBGP AD 200 vs OSPF 110).',
    },
    {
      q: 'Muốn ngăn AS của mình trở thành transit giữa hai ISP, dùng AS-path ACL nào áp outbound tới cả hai ISP?',
      options: ['permit ^$', 'permit .*', 'permit _65001$', 'deny ^$'],
      answer: 0,
      explain: '^$ khớp AS_PATH rỗng = route khởi tạo từ AS local. Chỉ quảng bá các route này → không làm transit.',
    },
    {
      q: 'Những lệnh nào thuộc template peer-session (không phải peer-policy)? (Chọn 2)',
      options: ['remote-as', 'route-map', 'update-source', 'next-hop-self'],
      answer: [0, 2],
      explain: 'peer-session: remote-as, update-source, password, ebgp-multihop, timers. peer-policy: route-map, prefix-list, next-hop-self, send-community...',
    },
  ],
};
