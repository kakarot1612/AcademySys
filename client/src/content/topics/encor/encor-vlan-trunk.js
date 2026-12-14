export default {
  id: 'encor-vlan-trunk',
  exam: 'ENCOR',
  domain: 'Infrastructure',
  title: 'VLAN, 802.1Q Trunk, DTP, VTP',
  summary: 'Cấu hình VLAN, trunk 802.1Q, native VLAN, thương lượng DTP và đồng bộ VLAN bằng VTP.',
  order: 3,
  sections: [
    {
      heading: 'VLAN cơ bản',
      body: `**VLAN** chia một switch vật lý thành nhiều broadcast domain logic. Giao tiếp giữa VLAN cần thiết bị L3 (router-on-a-stick hoặc SVI trên multilayer switch).

| Dải VLAN | Ý nghĩa |
|---|---|
| 0, 4095 | Dành riêng (reserved) |
| 1 | Default VLAN, không xóa được |
| 2–1001 | Normal range (lưu trong **vlan.dat**) |
| 1002–1005 | Dành cho Token Ring/FDDI, không xóa được |
| 1006–4094 | Extended range (VTPv1/v2 yêu cầu transparent mode; VTPv3 hỗ trợ) |

\`\`\`
vlan 10
 name USERS
vlan 20
 name VOICE
!
interface GigabitEthernet1/0/5
 switchport mode access
 switchport access vlan 10
 switchport voice vlan 20
 spanning-tree portfast
\`\`\`

**Voice VLAN**: IP phone gắn tag 802.1Q cho voice (VLAN 20) và chuyển tiếp data PC untagged (VLAN 10). Switch dùng **CDP** để báo voice VLAN cho phone.

**SVI (inter-VLAN routing):**
\`\`\`
ip routing
interface Vlan10
 ip address 10.10.10.1 255.255.255.0
 no shutdown
\`\`\`
SVI **up/up** khi: VLAN tồn tại trong VLAN database, có ít nhất một port access/trunk thuộc VLAN đó ở trạng thái up/STP forwarding, và SVI không bị shutdown.

> **Lưu ý thi:** Nếu port gán vào VLAN chưa tồn tại, port sẽ inactive cho đến khi VLAN được tạo (IOS mới tự tạo VLAN khi gán access vlan).`
    },
    {
      heading: '802.1Q trunk và native VLAN',
      body: `**802.1Q** chèn tag 4 byte vào frame Ethernet giữa Source MAC và EtherType:
- **TPID** 0x8100 (16 bit)
- **PCP** 3 bit (CoS – QoS L2)
- **DEI** 1 bit
- **VID** 12 bit (VLAN ID)

**Native VLAN**: traffic của native VLAN đi **untagged** trên trunk (mặc định VLAN 1). Hai đầu trunk phải **trùng native VLAN**, nếu không CDP báo *native VLAN mismatch* và traffic bị "rò" giữa các VLAN. ISL (cũ, Cisco proprietary) đóng gói toàn bộ frame (26 + 4 byte) và không có native VLAN.

\`\`\`
interface GigabitEthernet1/0/1
 switchport trunk encapsulation dot1q   ! cần trên switch hỗ trợ cả ISL
 switchport mode trunk
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,30
 switchport trunk allowed vlan add 40
 switchport nonegotiate
\`\`\`

**Bảo mật VLAN (VLAN hopping):**
- **Switch spoofing**: kẻ tấn công giả lập DTP để tạo trunk → tắt DTP (\`switchport mode access\` + \`switchport nonegotiate\`).
- **Double tagging**: frame có 2 tag, tag ngoài = native VLAN, bị gỡ ở switch đầu → chỉ hoạt động một chiều. Phòng chống: đổi native VLAN sang VLAN không dùng, hoặc \`vlan dot1q tag native\`.

> **Lưu ý thi:** \`switchport trunk allowed vlan 40\` (không có \`add\`) sẽ **thay thế** toàn bộ danh sách – lỗi thường gặp làm mất VLAN.`
    },
    {
      heading: 'DTP (Dynamic Trunking Protocol)',
      body: `DTP là giao thức Cisco tự thương lượng trunk giữa hai switch.

| Mode | Hành vi |
|---|---|
| **access** | Luôn access, không trunk |
| **trunk** | Luôn trunk, vẫn gửi DTP (trừ khi \`nonegotiate\`) |
| **dynamic desirable** | Chủ động gửi DTP để thành trunk |
| **dynamic auto** | Thụ động, thành trunk nếu đầu kia yêu cầu (mặc định trên nhiều Catalyst đời mới) |
| **nonegotiate** | Tắt gửi DTP (dùng với trunk/access) |

**Ma trận kết quả:**
| | Auto | Desirable | Trunk | Access |
|---|---|---|---|---|
| **Auto** | Access | Trunk | Trunk | Access |
| **Desirable** | Trunk | Trunk | Trunk | Access |
| **Trunk** | Trunk | Trunk | Trunk | *Limited (lỗi)* |
| **Access** | Access | Access | *Limited (lỗi)* | Access |

DTP cũng thương lượng encapsulation (ISL ưu tiên hơn dot1q nếu cả hai hỗ trợ). DTP **không** hoạt động nếu VTP domain name hai bên khác nhau (khi switch đã có domain name).

> **Lưu ý thi:** **auto + auto = access**. Best practice: cấu hình tĩnh \`switchport mode trunk\` + \`switchport nonegotiate\`.`
    },
    {
      heading: 'VTP (VLAN Trunking Protocol)',
      body: `VTP đồng bộ VLAN database (normal range) giữa các switch trong cùng **VTP domain** qua trunk.

| Mode | Tạo/sửa VLAN | Đồng bộ (sync) | Chuyển tiếp advert |
|---|---|---|---|
| **Server** (mặc định) | Có | Có | Có |
| **Client** | Không | Có | Có |
| **Transparent** | Có (chỉ local) | Không | Có (v2+) |
| **Off** (v3) | Có (local) | Không | Không |

**Configuration revision number**: tăng 1 mỗi lần thay đổi VLAN. Switch nhận advert có revision **cao hơn** sẽ ghi đè database của mình → nguy cơ: gắn switch cũ (revision cao) vào mạng có thể **xóa sạch VLAN** toàn domain. Reset revision về 0: đổi sang transparent rồi quay lại, hoặc đổi domain name.

**Điều kiện đồng bộ**: cùng domain name, cùng password (nếu có), cùng version phù hợp, kết nối qua trunk.

**Phiên bản:**
- **VTPv1/v2**: chỉ VLAN 1–1005. v2 thêm Token Ring, transparent chuyển tiếp không cần trùng version.
- **VTPv3**: hỗ trợ extended VLAN (1006–4094), private VLAN, MST; khái niệm **primary server** (chỉ primary mới được sửa VLAN) → chống ghi đè ngoài ý muốn; password ẩn (hidden).

**VTP pruning**: loại bỏ flooding traffic của VLAN không cần thiết trên trunk (VLAN 1 và 1002–1005 không prune được).

\`\`\`
vtp domain CORP
vtp version 3
vtp mode server
vtp password Cisco123
vtp primary vlan      ! (exec mode) trở thành primary server
show vtp status
\`\`\`

> **Lưu ý thi:** Switch **transparent** vẫn chuyển tiếp VTP advert (v2) nhưng không áp dụng; revision của nó luôn **0**.`
    },
    {
      heading: 'Troubleshooting VLAN/Trunk',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Kiểm tra |
|---|---|---|
| Host cùng VLAN không ping được qua trunk | VLAN không có trong allowed list, VLAN chưa tạo trên switch trung gian, STP block | \`show interfaces trunk\` |
| Trunk không hình thành | DTP auto/auto, mode access một đầu, encapsulation mismatch | \`show interfaces <if> switchport\` |
| Native VLAN mismatch | Native khác nhau hai đầu | Log CDP, \`show interfaces trunk\` |
| SVI down/down | VLAN chưa tạo hoặc không có port active | \`show vlan brief\`, \`show ip interface brief\` |
| VLAN bị mất toàn mạng | Switch mới có VTP revision cao hơn | \`show vtp status\` |

Output \`show interfaces trunk\` gồm 4 phần quan trọng:
1. Port, Mode, Encapsulation, Status, **Native vlan**
2. VLANs **allowed** on trunk
3. VLANs allowed and **active** in management domain (VLAN tồn tại trên switch)
4. VLANs in **spanning tree forwarding state and not pruned**

> **Lưu ý thi:** Một VLAN có trong "allowed" nhưng không có ở phần "active" → VLAN chưa được tạo trên switch đó.`
    }
  ],
  keyCommands: [
    { cmd: 'show vlan brief', desc: 'Liệt kê VLAN và port access' },
    { cmd: 'show interfaces trunk', desc: 'Xem trunk, native VLAN, allowed/active/forwarding VLAN' },
    { cmd: 'show interfaces <if> switchport', desc: 'Mode administrative/operational, DTP, native VLAN' },
    { cmd: 'switchport mode access | trunk', desc: 'Cấu hình mode tĩnh cho port' },
    { cmd: 'switchport mode dynamic desirable | auto', desc: 'Chế độ thương lượng DTP' },
    { cmd: 'switchport nonegotiate', desc: 'Tắt gửi DTP' },
    { cmd: 'switchport trunk native vlan <id>', desc: 'Đổi native VLAN' },
    { cmd: 'switchport trunk allowed vlan add <list>', desc: 'Thêm VLAN vào allowed list (không ghi đè)' },
    { cmd: 'switchport voice vlan <id>', desc: 'Cấu hình voice VLAN cho IP phone' },
    { cmd: 'vlan dot1q tag native', desc: 'Bắt buộc tag native VLAN trên mọi trunk' },
    { cmd: 'vtp mode server | client | transparent | off', desc: 'Chọn VTP mode' },
    { cmd: 'show vtp status', desc: 'Domain, mode, version, configuration revision' },
    { cmd: 'show vtp password', desc: 'Xem VTP password' }
  ],
  quiz: [
    { q: 'Hai switch kết nối với nhau, cả hai port đều ở "switchport mode dynamic auto". Kết quả là gì?', options: ['Trunk', 'Access', 'Err-disabled', 'Trunk với native VLAN 1'], answer: 1, explain: 'Cả hai đều thụ động, không bên nào khởi tạo DTP → port hoạt động access.' },
    { q: 'Trường nào trong tag 802.1Q mang giá trị CoS?', options: ['TPID', 'PCP', 'DEI', 'VID'], answer: 1, explain: 'PCP (Priority Code Point) 3 bit mang CoS 0–7.' },
    { q: 'Kỹ sư gõ "switchport trunk allowed vlan 50" trên trunk đang cho phép VLAN 10,20. Kết quả?', options: ['Trunk cho phép 10,20,50', 'Trunk chỉ cho phép VLAN 50', 'Lệnh bị từ chối', 'Trunk cho phép tất cả VLAN'], answer: 1, explain: 'Không có từ khóa add, danh sách bị thay thế hoàn toàn.' },
    { q: 'Hai biện pháp nào giảm thiểu tấn công VLAN hopping? (Chọn 2)', options: ['Cấu hình port user là access và tắt DTP', 'Dùng VLAN 1 làm native VLAN', 'Đổi native VLAN sang VLAN không sử dụng', 'Bật VTP pruning'], answer: [0, 2], explain: 'Tắt DTP chống switch spoofing; đổi native VLAN (hoặc tag native) chống double tagging.' },
    { q: 'Switch có VTP mode nào không đồng bộ VLAN từ advert nhưng vẫn chuyển tiếp advert (VTPv2)?', options: ['Server', 'Client', 'Transparent', 'Off'], answer: 2, explain: 'Transparent giữ database local, chuyển tiếp advert, revision luôn 0.' },
    { q: 'Một switch mới cùng VTP domain, mode server, revision 25 được gắn vào mạng có revision 10. Điều gì xảy ra?', options: ['Switch mới học VLAN từ mạng', 'VLAN database của toàn domain bị ghi đè bởi switch mới', 'Không có gì xảy ra', 'Trunk bị err-disabled'], answer: 1, explain: 'Revision cao hơn thắng, có thể xóa VLAN toàn domain. VTPv3 primary server giảm rủi ro này.' },
    { q: 'Phiên bản VTP nào hỗ trợ extended range VLAN (1006–4094)?', options: ['VTPv1', 'VTPv2', 'VTPv3', 'Không phiên bản nào'], answer: 2, explain: 'Chỉ VTPv3 đồng bộ được extended VLAN.' },
    { q: 'Trong "show interfaces trunk", VLAN 30 xuất hiện ở "allowed" nhưng không có ở "allowed and active in management domain". Nguyên nhân?', options: ['VLAN 30 bị STP block', 'VLAN 30 chưa được tạo trên switch', 'VLAN 30 bị prune', 'Native VLAN mismatch'], answer: 1, explain: 'Phần "active in management domain" chỉ liệt kê VLAN tồn tại trong VLAN database.' },
    { q: 'Điều kiện nào cần để SVI Vlan10 ở trạng thái up/up? (Chọn 2)', options: ['VLAN 10 tồn tại trong VLAN database', 'Có ít nhất một port up thuộc VLAN 10 (access hoặc trunk forwarding)', 'Đã bật ip routing', 'VLAN 10 là native VLAN'], answer: [0, 1], explain: 'SVI cần VLAN tồn tại và có port active ở trạng thái forwarding. ip routing không ảnh hưởng trạng thái SVI.' },
    { q: 'Native VLAN mismatch trên trunk được phát hiện bởi giao thức nào?', options: ['DTP', 'VTP', 'CDP', 'LLDP-MED'], answer: 2, explain: 'CDP gửi thông tin native VLAN và log %CDP-4-NATIVE_VLAN_MISMATCH.' },
    { q: 'Kết hợp DTP nào tạo ra trunk? (Chọn 2)', options: ['dynamic auto – dynamic auto', 'dynamic desirable – dynamic auto', 'trunk – dynamic auto', 'access – dynamic desirable'], answer: [1, 2], explain: 'Chỉ cần một bên chủ động (desirable hoặc trunk) và bên kia không phải access.' }
  ]
};
