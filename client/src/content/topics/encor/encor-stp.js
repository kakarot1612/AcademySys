export default {
  id: 'encor-stp',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'Spanning Tree: STP, RSTP, MST',
  summary: 'Bầu root bridge, port roles/states, RSTP, MST và các tính năng bảo vệ PortFast, BPDU Guard, Root Guard, Loop Guard.',
  order: 4,
  sections: [
    {
      heading: 'STP (802.1D) – Bầu chọn và port roles',
      body: `STP chống loop L2 bằng cách block các link dư thừa. Switch trao đổi **BPDU** (gửi tới MAC 01:80:C2:00:00:00; PVST+ dùng 01:00:0C:CC:CC:CD).

**Bridge ID (BID)** = Priority (4 bit) + **Extended System ID** (12 bit = VLAN ID) + MAC (48 bit). Priority mặc định 32768, bội số của **4096**. Ví dụ VLAN 10 → BID priority hiển thị 32778.

**Quy trình bầu chọn:**
1. **Root bridge**: BID **thấp nhất**.
2. **Root port (RP)** trên mỗi non-root switch: port có đường tới root tốt nhất theo thứ tự:
   1. Root path cost thấp nhất
   2. Sender BID thấp nhất
   3. Sender port priority thấp nhất (mặc định 128)
   4. Sender port number thấp nhất
3. **Designated port (DP)** trên mỗi segment: switch có root path cost thấp nhất trên segment đó (hòa → BID thấp hơn). Mọi port của root bridge là DP.
4. Port còn lại → **blocking** (non-designated / alternate).

**Path cost (short / 802.1D-1998 vs long / 802.1D-2004):**
| Tốc độ | Short cost | Long cost |
|---|---|---|
| 10 Mbps | 100 | 2,000,000 |
| 100 Mbps | 19 | 200,000 |
| 1 Gbps | 4 | 20,000 |
| 10 Gbps | 2 | 2,000 |

\`\`\`
spanning-tree vlan 10 root primary        ! macro: đặt 24576 hoặc thấp hơn root hiện tại
spanning-tree vlan 10 root secondary      ! 28672
spanning-tree vlan 20 priority 4096
interface Gi1/0/1
 spanning-tree vlan 10 cost 10
 spanning-tree vlan 10 port-priority 64
\`\`\`

> **Lưu ý thi:** Port priority/cost của **switch upstream (sender)** ảnh hưởng chọn root port ở switch downstream. Đổi \`port-priority\` trên switch local không ảnh hưởng root port của chính nó.`
    },
    {
      heading: 'Port states và timers',
      body: `| 802.1D state | Nhận BPDU | Gửi BPDU | Học MAC | Forward data |
|---|---|---|---|---|
| **Disabled** | Không | Không | Không | Không |
| **Blocking** | Có | Không | Không | Không |
| **Listening** | Có | Có | Không | Không |
| **Learning** | Có | Có | Có | Không |
| **Forwarding** | Có | Có | Có | Có |

**Timers** (do root bridge quy định):
- **Hello**: 2 s
- **Forward delay**: 15 s (thời gian ở mỗi trạng thái listening và learning)
- **Max age**: 20 s (thời gian giữ BPDU cuối cùng trước khi coi là mất)

Hội tụ 802.1D: 30 s (link trực tiếp hỏng) đến **50 s** (gián tiếp: 20 max age + 15 + 15).

**Topology Change (TCN)**: switch phát hiện thay đổi gửi TCN BPDU lên root qua root port → root đặt cờ TC → các switch giảm MAC aging time xuống bằng forward delay (15 s).

> **Lưu ý thi:** Chỉ nên chỉnh timers trên **root bridge**. Dùng \`spanning-tree vlan X root primary diameter N\` để tính timers tự động.`
    },
    {
      heading: 'RSTP (802.1w) và Rapid PVST+',
      body: `RSTP hội tụ nhanh (dưới 1 giây đến vài giây) nhờ cơ chế **proposal/agreement** (sync) thay vì dựa vào timers.

| 802.1D | RSTP state |
|---|---|
| Disabled, Blocking, Listening | **Discarding** |
| Learning | **Learning** |
| Forwarding | **Forwarding** |

**Port roles RSTP:**
- **Root port**, **Designated port** – như STP.
- **Alternate port**: đường dự phòng tới root (BPDU tốt hơn từ switch khác) → thay thế root port ngay khi RP hỏng.
- **Backup port**: dự phòng cho designated port trên cùng segment (shared, hub) – hiếm gặp.

**Link types:** **point-to-point** (full duplex – hỗ trợ proposal/agreement), **shared** (half duplex – quay về cơ chế timer), **edge** (PortFast).

Khác biệt: mọi switch tự sinh BPDU mỗi hello (2 s); mất **3 hello** (6 s) liên tiếp thì coi neighbor mất. Topology change chỉ do port non-edge chuyển sang forwarding; TC được flood trực tiếp, không cần qua root.

\`\`\`
spanning-tree mode rapid-pvst
show spanning-tree vlan 10
show spanning-tree summary
\`\`\`

**Các biến thể:**
| Chuẩn | Instance | Ghi chú |
|---|---|---|
| CST (802.1D) | 1 cho mọi VLAN | Chuẩn gốc |
| PVST+ | 1 / VLAN | Cisco, mặc định cũ |
| Rapid PVST+ | 1 / VLAN | Cisco, RSTP per-VLAN |
| MST (802.1s) | Nhiều VLAN → 1 instance | Tiết kiệm CPU |`
    },
    {
      heading: 'MST (802.1s)',
      body: `MST gom nhiều VLAN vào một **MST instance (MSTI)** → giảm số instance STP. Mặc định tất cả VLAN thuộc **IST (MSTI 0)**.

Switch thuộc cùng **MST region** khi trùng **3 thông số**: **region name**, **revision number**, và **VLAN-to-instance mapping**. Khác bất kỳ thông số nào → khác region, giao tiếp như các RSTP bridge riêng (qua **CST**).

\`\`\`
spanning-tree mode mst
spanning-tree mst configuration
 name CORP
 revision 1
 instance 1 vlan 10,20
 instance 2 vlan 30,40
!
spanning-tree mst 1 root primary
spanning-tree mst 2 priority 4096
show spanning-tree mst configuration
show spanning-tree mst 1
\`\`\`

- Chỉ **IST (MSTI 0)** gửi BPDU; thông tin MSTI khác được mang dưới dạng **M-records** trong cùng BPDU.
- Ranh giới region: **boundary port**. CIST root, CIST regional root.
- MST hỗ trợ tối đa 16 instance (0–15) trên IOS (tùy platform; tối đa 65 trên một số).

> **Lưu ý thi:** Lỗi thường gặp: switch khác revision hoặc mapping → rơi vào region khác, gây chọn root/blocking bất ngờ. Kiểm tra bằng \`show spanning-tree mst configuration digest\`.`
    },
    {
      heading: 'STP Toolkit: PortFast, BPDU Guard, BPDU Filter, Root Guard, Loop Guard',
      body: `| Tính năng | Áp dụng | Hành vi |
|---|---|---|
| **PortFast** | Port access nối host | Bỏ qua listening/learning → forwarding ngay; không sinh TCN; RSTP coi là edge |
| **BPDU Guard** | Port PortFast | Nhận BPDU → **err-disabled** |
| **BPDU Filter** | Port edge | Global: ngừng gửi BPDU trên PortFast port, nhận BPDU → mất PortFast. Interface: bỏ qua hoàn toàn BPDU (nguy hiểm, có thể gây loop) |
| **Root Guard** | DP hướng xuống switch không được làm root | Nhận superior BPDU → **root-inconsistent** (blocking), tự phục hồi khi hết superior BPDU |
| **Loop Guard** | Root/alternate port (non-designated) | Ngừng nhận BPDU → **loop-inconsistent** thay vì chuyển forwarding (chống lỗi unidirectional link) |
| **UDLD** | Fiber link | Phát hiện link một chiều; normal mode (log) / aggressive mode (err-disable) |

\`\`\`
spanning-tree portfast default              ! mọi access port
spanning-tree portfast bpduguard default    ! BPDU Guard cho mọi PortFast port
spanning-tree loopguard default
interface Gi1/0/10
 spanning-tree portfast
 spanning-tree bpduguard enable
interface Gi1/0/48
 spanning-tree guard root
!
errdisable recovery cause bpduguard
errdisable recovery interval 300
\`\`\`

Phục hồi port err-disabled thủ công: \`shutdown\` rồi \`no shutdown\`.

> **Lưu ý thi:** Root Guard và Loop Guard **không** dùng chung trên cùng port. Root Guard → *root-inconsistent*; Loop Guard → *loop-inconsistent*; BPDU Guard → *err-disabled*.`
    }
  ],
  keyCommands: [
    { cmd: 'show spanning-tree vlan <id>', desc: 'Root ID, bridge ID, port roles/states/cost' },
    { cmd: 'show spanning-tree root', desc: 'Root bridge và root port cho mọi VLAN' },
    { cmd: 'show spanning-tree summary', desc: 'Mode STP và các tính năng toolkit đang bật' },
    { cmd: 'show spanning-tree interface <if> detail', desc: 'Chi tiết BPDU gửi/nhận trên port' },
    { cmd: 'spanning-tree mode rapid-pvst | mst', desc: 'Chọn chế độ STP' },
    { cmd: 'spanning-tree vlan <id> root primary', desc: 'Macro đặt switch làm root' },
    { cmd: 'spanning-tree vlan <id> priority <n>', desc: 'Đặt priority (bội số 4096)' },
    { cmd: 'spanning-tree portfast', desc: 'Bật PortFast trên port access' },
    { cmd: 'spanning-tree bpduguard enable', desc: 'Err-disable port khi nhận BPDU' },
    { cmd: 'spanning-tree guard root | loop', desc: 'Bật Root Guard hoặc Loop Guard' },
    { cmd: 'spanning-tree mst configuration', desc: 'Cấu hình region name, revision, instance mapping' },
    { cmd: 'show spanning-tree inconsistentports', desc: 'Liệt kê port root/loop-inconsistent' },
    { cmd: 'show interfaces status err-disabled', desc: 'Liệt kê port err-disabled và nguyên nhân' },
    { cmd: 'errdisable recovery cause bpduguard', desc: 'Tự phục hồi port bị BPDU Guard' }
  ],
  quiz: [
    { q: 'Switch có priority 32768 cho VLAN 20. Giá trị bridge priority hiển thị trong show spanning-tree là bao nhiêu?', options: ['32768', '32788', '32769', '20'], answer: 1, explain: 'Priority hiển thị = priority + extended system ID (VLAN ID) = 32768 + 20 = 32788.' },
    { q: 'Tiêu chí đầu tiên để chọn root port trên non-root switch là gì?', options: ['Sender BID thấp nhất', 'Root path cost thấp nhất', 'Port priority thấp nhất', 'Port number thấp nhất'], answer: 1, explain: 'Thứ tự: lowest root path cost → lowest sender BID → lowest sender port priority → lowest sender port number.' },
    { q: 'Trạng thái nào của 802.1D học địa chỉ MAC nhưng chưa forward data?', options: ['Blocking', 'Listening', 'Learning', 'Forwarding'], answer: 2, explain: 'Learning: học MAC, gửi/nhận BPDU, không forward frame data.' },
    { q: 'Trong RSTP, port nào cung cấp đường dự phòng tới root bridge và thay thế root port ngay lập tức?', options: ['Backup port', 'Alternate port', 'Designated port', 'Edge port'], answer: 1, explain: 'Alternate port nhận BPDU tốt từ switch khác, là đường thay thế cho root port.' },
    { q: 'Ba thông số nào phải trùng để hai switch cùng MST region? (Chọn 3)', options: ['Region name', 'Revision number', 'VLAN-to-instance mapping', 'Bridge priority'], answer: [0, 1, 2], explain: 'MST region được xác định bởi name, revision và mapping VLAN-instance.' },
    { q: 'Một port bật Root Guard nhận superior BPDU. Port chuyển sang trạng thái nào?', options: ['Err-disabled', 'Root-inconsistent', 'Loop-inconsistent', 'Forwarding'], answer: 1, explain: 'Root Guard đặt port vào root-inconsistent (blocking), tự phục hồi khi không còn superior BPDU.' },
    { q: 'Tính năng nào ngăn port non-designated chuyển sang forwarding khi ngừng nhận BPDU do lỗi link một chiều?', options: ['BPDU Guard', 'Root Guard', 'Loop Guard', 'PortFast'], answer: 2, explain: 'Loop Guard đặt port vào loop-inconsistent thay vì chuyển forwarding khi mất BPDU.' },
    { q: 'Người dùng cắm một switch nhỏ vào port access bật PortFast và BPDU Guard. Điều gì xảy ra?', options: ['Port vẫn forwarding', 'Port chuyển sang err-disabled', 'Port chuyển sang root-inconsistent', 'Switch nhỏ trở thành root'], answer: 1, explain: 'BPDU Guard err-disable port khi nhận bất kỳ BPDU nào.' },
    { q: 'Với 802.1D, thời gian hội tụ tối đa khi lỗi gián tiếp là bao nhiêu?', options: ['6 giây', '15 giây', '30 giây', '50 giây'], answer: 3, explain: 'Max age 20 + listening 15 + learning 15 = 50 giây.' },
    { q: 'Lệnh "spanning-tree vlan 10 root primary" thực hiện điều gì?', options: ['Đặt priority cố định 0', 'Đặt priority 24576 hoặc thấp hơn priority root hiện tại', 'Đặt priority 28672', 'Thay đổi port cost thành 1'], answer: 1, explain: 'Macro đặt 24576, hoặc thấp hơn root hiện tại 4096 nếu root đã có priority ≤ 24576.' },
    { q: 'Trong RSTP, neighbor bị coi là mất sau khi không nhận BPDU trong bao lâu (mặc định)?', options: ['2 giây', '6 giây', '20 giây', '50 giây'], answer: 1, explain: 'RSTP: mất 3 hello liên tiếp (3 × 2 s = 6 s).' },
    { q: 'Hai phát biểu nào đúng về PortFast? (Chọn 2)', options: ['Port chuyển ngay sang forwarding', 'Port thay đổi trạng thái không sinh TCN', 'PortFast nên bật trên trunk giữa các switch', 'PortFast tắt hoàn toàn việc gửi BPDU'], answer: [0, 1], explain: 'PortFast bỏ qua listening/learning và không sinh TCN; port vẫn gửi BPDU (trừ BPDU filter).' }
  ]
};
