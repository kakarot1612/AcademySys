export default {
  id: 'encor-etherchannel',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'EtherChannel: LACP, PAgP, Static & Load Balancing',
  summary: 'Gom băng thông nhiều liên kết vật lý thành Port-Channel L2/L3 với LACP, PAgP, Static, cơ chế cân bằng tải và xử lý sự cố.',
  order: 5,
  sections: [
    {
      heading: 'Tổng quan EtherChannel và Layer 2 vs Layer 3',
      body: `**EtherChannel** (Port-Channel) gom nhiều liên kết Ethernet vật lý thành một liên kết logic duy nhất nhằm:
- **Tăng băng thông** tổng hợp (tối đa 8 link active trong một bundle).
- **Dự phòng (Redundancy)**: một link vật lý hỏng → traffic tự chuyển sang các link còn lại trong mili-giây mà không cần STP tính lại.
- **Tránh bị STP block**: STP coi toàn bộ Port-Channel là **một cổng logic duy nhất** với cost tổng hợp thấp hơn.

**Layer 2 vs Layer 3 EtherChannel:**
| Đặc điểm | Layer 2 EtherChannel | Layer 3 EtherChannel |
|---|---|---|
| Chế độ cổng | \`switchport\` (access hoặc trunk) | \`no switchport\` (routed port) |
| Gán địa chỉ IP | Không (dùng SVI nếu cần) | Gán trực tiếp trên \`interface Port-channel X\` |
| Tương tác STP | Tham gia STP như 1 port | Không tham gia STP |
| Thứ tự cấu hình | Tạo \`channel-group\` trên member → cấu hình trên Po | Tạo \`interface PoX\` (\`no switchport\`, IP) trước → thêm member có \`no switchport\` |

\`\`\`
! Layer 2 EtherChannel (Trunk)
interface range Gi1/0/1 - 2
 switchport trunk encapsulation dot1q
 switchport mode trunk
 channel-group 1 mode active
!
interface Port-channel 1
 switchport mode trunk
 switchport trunk allowed vlan 10,20,30

! Layer 3 EtherChannel
interface Port-channel 2
 no switchport
 ip address 10.0.12.1 255.255.255.252
!
interface range Gi1/0/3 - 4
 no switchport
 channel-group 2 mode active
\`\`\`

> **Lưu ý thi:** Số \`channel-group\` chỉ có ý nghĩa **local** (SW1 dùng Po1 nối sang SW2 dùng Po5 vẫn hoạt động bình thường).`
    },
    {
      heading: 'Các giao thức đàm phán: LACP, PAgP và Static (On)',
      body: `| Giao thức | Chuẩn | Số link tối đa | Modes | Lưu ý |
|---|---|---|---|---|
| **LACP** | IEEE 802.3ad / 802.1AX | 16 (8 active + 8 standby) | \`active\`, \`passive\` | Chuẩn mở, khuyên dùng, tương thích đa hãng |
| **PAgP** | Cisco proprietary | 8 active | \`desirable\`, \`auto\` | Chỉ chạy giữa thiết bị Cisco |
| **Static** | Không đàm phán | 8 active | \`on\` | Không kiểm tra đầu bên kia → dễ gây loop nếu cấu hình lệch |

**Bảng tương thích các mode (hình thành EtherChannel hay không):**
| Local \\ Remote | \`active\` | \`passive\` | \`desirable\` | \`auto\` | \`on\` |
|---|---|---|---|---|---|
| **\`active\` (LACP)** | Có | Có | Không | Không | Không |
| **\`passive\` (LACP)** | Có | **Không** | Không | Không | Không |
| **\`desirable\` (PAgP)** | Không | Không | Có | Có | Không |
| **\`auto\` (PAgP)** | Không | Không | Có | **Không** | Không |
| **\`on\` (Static)** | Không | Không | Không | Không | Có |

**Cơ chế LACP Standby & Priority:**
- Khi có > 8 link (tối đa 16), switch có **LACP System Priority thấp nhất** (mặc định 32768, hòa so MAC) quyết định link nào là active dựa trên **LACP Port Priority** (mặc định 32768, thấp hơn được ưu tiên, hòa so port number).
- \`lacp max-bundle <1-8>\` giới hạn số link active; \`lacp min-bundle <n>\` yêu cầu tối thiểu *n* link up thì Port-Channel mới up.
- LACP rate: \`normal\` (30s, timeout 90s) hoặc \`fast\` (1s, timeout 3s).

\`\`\`
lacp system-priority 4096
interface Gi1/0/1
 lacp port-priority 100
 lacp rate fast
interface Port-channel 1
 lacp max-bundle 4
\`\`\`

> **Lưu ý thi:** \`on\` kết hợp với \`active\` hoặc \`desirable\` **KHÔNG** tạo được EtherChannel (cổng có thể vào trạng thái suspended hoặc err-disabled). Không bao giờ trộn LACP và PAgP.`
    },
    {
      heading: 'Cơ chế Load Balancing trên EtherChannel',
      body: `EtherChannel **không** chia đều từng gói tin theo kiểu round-robin (để tránh out-of-order packet), mà dùng **thuật toán hash** trên các trường header để gán mỗi **flow** vào một link vật lý cố định.

Các phương pháp hash phổ biến (\`port-channel load-balance <method>\`):
| Method | Mô tả | Khi nào nên dùng |
|---|---|---|
| \`src-mac\` | Hash theo MAC nguồn | Nhiều client gửi về 1 server |
| \`dst-mac\` | Hash theo MAC đích | 1 server gửi tới nhiều client |
| \`src-dst-mac\` | XOR MAC nguồn & đích | Lưu lượng L2 đa chiều |
| \`src-ip\` / \`dst-ip\` / \`src-dst-ip\` | Hash theo địa chỉ IP (L3) | Lưu lượng đi qua router (MAC chỉ là của router) |
| \`src-dst-port\` / \`src-dst-mixed-ip-port\` | Hash theo IP + TCP/UDP port (L4) | Phân tán tốt nhất khi ít cặp IP nhưng nhiều phiên (session) |

\`\`\`
port-channel load-balance src-dst-ip
show etherchannel load-balance
test etherchannel load-balance interface po1 ip 10.1.1.10 10.2.2.20
\`\`\`

- Cấu hình load-balance là **local trên từng switch** (SW1 và SW2 có thể dùng phương pháp khác nhau, chiều đi do SW1 quyết định, chiều về do SW2 quyết định).
- Để tối ưu phân phối hash, số lượng link trong bundle nên là **lũy thừa của 2** (2, 4 hoặc 8 link). Với 3 hoặc 6 link, phân phối hash không đều hoàn toàn.

> **Lưu ý thi:** Nếu lưu lượng giữa hai router đi qua một L2 EtherChannel mà switch chỉ dùng \`src-dst-mac\`, toàn bộ lưu lượng sẽ dồn vào **1 link duy nhất** vì MAC nguồn/đích luôn là hai router đó → phải đổi sang \`src-dst-ip\` hoặc L4.`
    },
    {
      heading: 'Điều kiện khớp cấu hình và Troubleshooting EtherChannel',
      body: `Để các cổng vật lý tham gia cùng một EtherChannel, chúng **bắt buộc phải khớp** các thông số sau:
1. **Speed** và **Duplex** giống nhau.
2. **Switchport mode** giống nhau (cùng access hoặc cùng trunk, hoặc cùng \`no switchport\`).
3. Nếu là **Access port**: cùng Access VLAN.
4. Nếu là **Trunk port**: cùng **Native VLAN**, cùng **Allowed VLAN list**, cùng kiểu encapsulation (802.1Q).
5. Cùng **STP port cost** (hoặc cấu hình STP tương thích) và không phải cổng **SPAN destination**.

**Đọc các cờ trạng thái trong \`show etherchannel summary\`:**
| Cờ (Flag) | Ý nghĩa |
|---|---|
| \`SU\` | Layer 2 Port-Channel đang sử dụng (Up) |
| \`RU\` | Layer 3 Port-Channel đang sử dụng (Up) |
| \`SD\` / \`RD\` | Port-Channel đang Down |
| \`P\` | Cổng thành viên đang **bundled in port-channel** (hoạt động tốt) |
| \`I\` | **Stand-alone** (chưa đàm phán được, chạy như cổng độc lập) |
| \`s\` | **Suspended** (lỗi lệch cấu hình hoặc vượt max-bundle) |
| \`H\` | **Hot-standby** (link dự phòng LACP) |
| \`D\` | Cổng đang **Down** |

**EtherChannel Misconfiguration Guard:**
- Bật mặc định (\`spanning-tree etherchannel guard misconfig\`). Nếu một đầu cấu hình \`on\` còn đầu kia không cấu hình EtherChannel → switch nhận cùng BPDU trên nhiều cổng → đưa cả cổng vào **err-disabled**.

\`\`\`
show etherchannel summary
show etherchannel detail
show lacp neighbor
show lacp internal
show pagp neighbor
show interfaces port-channel 1
\`\`\`

> **Lưu ý thi:** Khi thêm cấu hình mới (như \`switchport trunk allowed vlan add 50\`), hãy cấu hình trên \`interface Port-channel X\` để tự đồng bộ xuống các cổng thành viên, tránh sửa lẻ từng cổng gây trạng thái \`s\` (suspended) hoặc \`err-disabled\`.`
    }
  ],
  keyCommands: [
    { cmd: 'channel-group <num> mode active | passive', desc: 'Tạo EtherChannel dùng LACP (active chủ động, passive bị động)' },
    { cmd: 'channel-group <num> mode desirable | auto', desc: 'Tạo EtherChannel dùng PAgP (Cisco proprietary)' },
    { cmd: 'channel-group <num> mode on', desc: 'Tạo Static EtherChannel (không chạy giao thức đàm phán)' },
    { cmd: 'show etherchannel summary', desc: 'Xem nhanh trạng thái Port-Channel (SU/RU) và cờ cổng thành viên (P/I/s/H/D)' },
    { cmd: 'show etherchannel detail', desc: 'Xem chi tiết protocol, số lượng cổng, trạng thái từng member' },
    { cmd: 'show etherchannel load-balance', desc: 'Xem thuật toán hash load-balancing đang áp dụng' },
    { cmd: 'port-channel load-balance src-dst-ip', desc: 'Đổi phương pháp cân bằng tải trên switch' },
    { cmd: 'show lacp neighbor', desc: 'Xem thông tin LACP neighbor (System ID, port priority, state)' },
    { cmd: 'lacp system-priority <n>', desc: 'Chỉnh LACP system priority (thấp hơn quyết định active/standby)' },
    { cmd: 'lacp max-bundle <1-8>', desc: 'Giới hạn số link active tối đa trên Port-Channel' },
    { cmd: 'spanning-tree etherchannel guard misconfig', desc: 'Phát hiện lỗi cấu hình lệch EtherChannel và err-disable' }
  ],
  quiz: [
    { q: 'Cặp chế độ EtherChannel nào sau đây hình thành được Port-Channel thành công? (Chọn 2)', options: ['active — passive', 'passive — passive', 'desirable — auto', 'on — active'], answer: [0, 2], explain: 'LACP active+passive và PAgP desirable+auto đều đàm phán thành công. passive+passive không ai chủ động; on+active không tương thích.' },
    { q: 'LACP (802.3ad) hỗ trợ tối đa bao nhiêu link trong một nhóm và bao nhiêu link hoạt động đồng thời?', options: ['8 link tối đa, 4 active', '16 link tối đa, 8 active', '16 link tối đa, 16 active', '8 link tối đa, 8 active'], answer: 1, explain: 'LACP hỗ trợ tối đa 16 link trong một channel: tối đa 8 link active và 8 link hot-standby.' },
    { q: 'Trong output của "show etherchannel summary", cờ "RU" cạnh Po1 và cờ "P" cạnh Gi0/1 có nghĩa là gì?', options: ['Layer 2 up, cổng bị suspended', 'Layer 3 up, cổng đã bundled hoạt động tốt', 'Layer 3 down, cổng ở chế độ passive', 'Layer 2 up, cổng là primary'], answer: 1, explain: 'R = Layer 3, U = in use (up), P = bundled in port-channel.' },
    { q: 'Hai router kết nối với nhau qua hai switch nối bằng L2 EtherChannel (4 link). Toàn bộ traffic chỉ đi qua 1 link. Nguyên nhân và cách khắc phục tốt nhất là gì?', options: ['Do STP block 3 link; tắt STP', 'Do load-balance dùng src-dst-mac; đổi sang src-dst-ip hoặc L4 port', 'Do dùng LACP passive; đổi sang PAgP', 'Do số link là 4; giảm xuống 3 link'], answer: 1, explain: 'Traffic giữa 2 router luôn có cùng cặp MAC nguồn/đích nên hash MAC dồn hết về 1 link. Đổi sang src-dst-ip giúp phân tải theo IP host.' },
    { q: 'Điều kiện nào KHÔNG bắt buộc phải giống nhau giữa hai switch để tạo EtherChannel?', options: ['Speed và duplex của các cổng', 'Allowed VLAN list trên trunk', 'Native VLAN trên trunk', 'Số hiệu Port-channel (channel-group number)'], answer: 3, explain: 'Số hiệu channel-group chỉ có ý nghĩa cục bộ trên từng switch; các thông số tốc độ, duplex, VLAN phải khớp.' },
    { q: 'Trong LACP với 10 link vật lý, switch nào quyết định 8 link nào sẽ active và 2 link nào là hot-standby?', options: ['Switch có LACP System Priority cao nhất', 'Switch có LACP System Priority thấp nhất', 'Switch có địa chỉ IP quản trị cao nhất', 'Cả hai switch tự chọn độc lập'], answer: 1, explain: 'Switch có LACP System Priority thấp nhất (hòa so MAC thấp nhất) đóng vai trò quyết định, ưu tiên các cổng có LACP port priority thấp nhất.' },
    { q: 'Điều gì xảy ra nếu SW1 cấu hình "channel-group 1 mode on" còn SW2 chưa cấu hình EtherChannel?', options: ['EtherChannel vẫn hoạt động bình thường ở tốc độ 1 link', 'EtherChannel Misconfiguration Guard trên SW2 đưa các cổng vào trạng thái err-disabled', 'SW2 tự động chuyển sang mode passive', 'SW1 tự động tắt mode on'], answer: 1, explain: 'SW2 nhận BPDU từ cùng một switch nguồn trên nhiều cổng khác nhau nên Misconfiguration Guard đưa cổng vào err-disabled để chống loop.' },
    { q: 'Số lượng link vật lý nào trong EtherChannel cho hiệu quả phân bố tải (load-balancing) đồng đều nhất?', options: ['2, 4 hoặc 8 link', '3, 5 hoặc 7 link', '6 hoặc 7 link', 'Bất kỳ số lượng nào cũng hoàn toàn như nhau'], answer: 0, explain: 'Thuật toán hash dựa trên bit (XOR) ánh xạ đều nhất khi số link là lũy thừa của 2 (2, 4, 8).' },
    { q: 'Để cấu hình Layer 3 EtherChannel đúng chuẩn trên switch Catalyst, lệnh nào bắt buộc có trên cả Port-channel và các cổng thành viên?', options: ['switchport mode routed', 'no switchport', 'ip routing-channel', 'channel-protocol l3'], answer: 1, explain: 'Phải cấu hình "no switchport" trên interface Port-channel và tất cả các cổng vật lý thành viên trước khi gán IP lên Port-channel.' },
    { q: 'Trong "show etherchannel summary", một cổng thành viên hiển thị cờ "I" (Stand-alone). Nguyên nhân phổ biến nhất là gì?', options: ['Cổng bị shutdown thủ công', 'Cổng không nhận được LACP/PAgP PDU từ đầu bên kia', 'Cổng đang làm hot-standby trong LACP', 'Cổng đang chạy ở chế độ Layer 3'], answer: 1, explain: 'Cờ I (Stand-alone) xuất hiện khi cổng bật LACP/PAgP nhưng không nhận được gói đàm phán từ đầu bên kia (ví dụ đầu kia chưa cấu hình hoặc sai giao thức).' }
  ]
};
