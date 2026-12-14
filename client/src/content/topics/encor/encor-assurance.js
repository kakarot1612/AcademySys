export default {
  id: 'encor-assurance',
  exam: 'ENCOR',
  domain: 'Network Assurance',
  title: 'Network Assurance: Debug, Syslog, SNMP, NetFlow, SPAN, IP SLA & NETCONF',
  summary: 'Công cụ chẩn đoán (debug, ping, traceroute), giám sát mạng với Syslog, SNMP, Flexible NetFlow, SPAN/RSPAN/ERSPAN, IP SLA, DNA Center Assurance và NETCONF/RESTCONF.',
  order: 11,
  sections: [
    {
      heading: 'Công cụ chẩn đoán: Debug, Conditional Debug, Ping & Traceroute',
      body: `**Ping và Traceroute nâng cao:**
- **Extended Ping** (\`ping\` rồi Enter): cho phép chỉnh IP nguồn (\`source\`), kích thước gói (\`size\`), cờ **DF-bit** (kiểm tra Path MTU), số lượng gói (\`repeat\`), timeout.
- **Traceroute**: dùng TTL tăng dần (1, 2, 3...) để nhận ICMP *Time Exceeded* từ từng hop. Cisco IOS dùng **UDP port 33434+** (Windows \`tracert\` dùng ICMP Echo).
  - Ký hiệu trả về: \`!\` (OK), \`.\` (timeout), \`U\` (Destination Unreachable), \`*\` (timeout ở traceroute), \`!H\` (Host unreachable), \`!N\` (Network unreachable), \`!A\` (Administratively prohibited – bị ACL chặn).

**Debug và Conditional Debug:**
- \`debug\` tiêu tốn rất nhiều CPU vì xử lý ở process-switched; **tuyệt đối tránh \`debug all\`** trên thiết bị production.
- **Conditional Debug** (\`debug condition ...\`) giới hạn đầu ra debug chỉ cho một interface, IP, MAC hoặc username cụ thể → an toàn hơn nhiều.
- Muốn xem log/debug trên phiên SSH/Telnet (VTY), bắt buộc gõ **\`terminal monitor\`** (console hiển thị mặc định). Tắt toàn bộ debug bằng **\`undebug all\`** (\`u all\`).

\`\`\`
debug condition interface GigabitEthernet0/0
debug condition ip 10.1.1.5
debug ip packet detail
! Xem điều kiện đang bật:
show debug condition
show debug
! Tắt debug:
undebug all
no debug condition all
\`\`\``
    },
    {
      heading: 'Syslog và SNMP (v2c / v3)',
      body: `**Syslog** (UDP port **514**) ghi nhận sự kiện hệ thống theo **8 mức độ nghiêm trọng (Severity 0–7)** — *Mẹo nhớ: "Every Awesome Cisco Engineer Will Need Icecream Daily"*:

| Mức | Tên | Ý nghĩa |
|---|---|---|
| **0** | Emergencies | Hệ thống không thể sử dụng |
| **1** | Alerts | Cần hành động ngay lập tức |
| **2** | Critical | Lỗi nghiêm trọng |
| **3** | Errors | Lỗi hoạt động |
| **4** | Warnings | Cảnh báo |
| **5** | Notifications | Sự kiện bình thường nhưng đáng chú ý (mặc định nhiều thông báo link up/down) |
| **6** | Informational | Thông tin chi tiết |
| **7** | Debugging | Đầu ra từ lệnh \`debug\` |

*Lưu ý: Khi đặt mức \`logging trap warnings\` (mức 4), thiết bị gửi các bản tin có mức **từ 0 đến 4** (nhỏ hơn hoặc bằng).*

\`\`\`
service timestamps log datetime msec localtime show-timezone
logging buffered 64000 informational
logging host 10.10.10.50
logging trap warnings
logging source-interface Loopback0
\`\`\`

**SNMP (Simple Network Management Protocol)** — UDP **161** (Polling: GET/GETNEXT/SET) và UDP **162** (Trap / Inform):
- **Trap** (không có ACK, gửi 1 chiều) vs **Inform** (có xác nhận ACK từ NMS, tin cậy hơn).
- **MIB** (Management Information Base) chứa cấu trúc cây **OID** (Object Identifier) của các thông số thiết bị.

| Phiên bản | Xác thực | Mã hóa |
|---|---|---|
| **SNMPv1 / v2c** | Community string (RO/RW) dạng clear-text | Không |
| **SNMPv3 \`noAuthNoPriv\`** | Username | Không |
| **SNMPv3 \`authNoPriv\`** | MD5 hoặc SHA | Không |
| **SNMPv3 \`authPriv\`** | **MD5/SHA** | **DES / 3DES / AES** (khuyên dùng) |

\`\`\`
snmp-server group NETOPS v3 priv
snmp-server user ADMIN NETOPS v3 auth sha AuthPass123 priv aes 128 PrivPass123
snmp-server host 10.10.10.50 version 3 priv ADMIN
\`\`\``
    },
    {
      heading: 'Flexible NetFlow và SPAN / RSPAN / ERSPAN',
      body: `**Flexible NetFlow (FnF)** thu thập thống kê lưu lượng theo **Flow** (7 trường khóa truyền thống: Src/Dst IP, Src/Dst Port, L3 Protocol, ToS, Input Interface) và xuất về Collector (UDP **2055** hoặc **9995**).

**3 thành phần cấu hình Flexible NetFlow:**
1. **Flow Record**: định nghĩa trường cần khớp (\`match\`) và trường cần đếm (\`collect\`).
2. **Flow Exporter**: định nghĩa IP Collector, cổng UDP, source interface, phiên bản (NetFlow v9 / **IPFIX**).
3. **Flow Monitor**: gắn Record + Exporter lại với nhau, rồi áp lên interface (\`ip flow monitor <name> input/output\`).

\`\`\`
flow record REC1
 match ipv4 source address
 match ipv4 destination address
 match transport destination-port
 collect counter bytes
 collect counter packets
!
flow exporter EXP1
 destination 10.10.10.60
 transport udp 2055
!
flow monitor MON1
 record REC1
 exporter EXP1
!
interface GigabitEthernet0/0
 ip flow monitor MON1 input
\`\`\`

**SPAN / RSPAN / ERSPAN (Port Mirroring – nhân bản gói tin để phân tích bằng Wireshark/IDS):**
| Loại | Phạm vi | Cơ chế hoạt động |
|---|---|---|
| **Local SPAN** | **Cùng 1 switch** | Copy traffic từ source port/VLAN sang destination port trên cùng switch |
| **RSPAN** | **Nhiều switch qua L2 Trunk** | Dùng một **RSPAN VLAN** chuyên biệt (\`remote-span\`) vận chuyển bản sao qua các trunk tới switch đích |
| **ERSPAN** | **Qua mạng Layer 3 (routed)** | Đóng gói bản sao vào đường hầm **GRE** gửi tới IP đích ở bất kỳ đâu trong mạng |

\`\`\`
! Local SPAN
monitor session 1 source interface Gi1/0/1 both
monitor session 1 destination interface Gi1/0/24

! RSPAN (trên switch nguồn)
vlan 999
 remote-span
monitor session 2 source interface Gi1/0/5
monitor session 2 destination remote vlan 999
\`\`\`

> **Lưu ý thi:** Cổng **SPAN Destination** mặc định **không** nhận/chuyển tiếp lưu lượng mạng bình thường và không tham gia STP/CDP/LACP (trừ khi thêm từ khóa \`ingress\`). Một cổng không thể vừa là source vừa là destination.`
    },
    {
      heading: 'IP SLA, Cisco DNA Center Assurance và NETCONF/RESTCONF',
      body: `**IP SLA (Service Level Agreement)** chủ động tạo lưu lượng giả lập (ICMP echo, UDP jitter, HTTP, DNS) để đo độ trễ, jitter, packet loss và tích hợp với **Object Tracking** để chuyển mạch dự phòng (như Static Route, HSRP, PBR).
- Cần cấu hình **\`ip sla responder\`** ở đầu xa nếu đo UDP Jitter hoặc TCP Connect chính xác (ICMP echo không cần responder).

\`\`\`
ip sla 10
 icmp-echo 8.8.8.8 source-interface GigabitEthernet0/1
 frequency 10
ip sla schedule 10 life forever start-time now
!
track 10 ip sla 10 reachability
ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 10
ip route 0.0.0.0 0.0.0.0 198.51.100.1 200
\`\`\`

**Cisco DNA Center (Catalyst Center) Assurance:**
- Thu thập **Streaming Telemetry** (push-based, thời gian thực, thay thế polling SNMP chậm), Syslog, NetFlow, thông tin từ WLC/ISE/Switch.
- Hiển thị **Health Score (0–10)** cho Network, Client (Wired & Wireless) và Application.
- Cung cấp **Client 360 / Device 360**, **Path Trace** (mô phỏng đường đi gói tin kèm ACL/QoS), **Intelligent Capture** và gợi ý khắc phục sự cố tự động (AI/ML Issues).

**So sánh NETCONF và RESTCONF (Model-Driven Programmability dùng YANG):**
| Tiêu chí | NETCONF (RFC 6241) | RESTCONF (RFC 8040) |
|---|---|---|
| Giao thức truyền tải | **SSH** (mặc định **TCP port 830**) | **HTTPS** (**TCP port 443**) |
| Định dạng dữ liệu | Chỉ **XML** | **JSON** hoặc **XML** |
| Thao tác (Operations) | RPC: \`<get>\`, \`<get-config>\`, \`<edit-config>\`, \`<commit>\` | HTTP CRUD: \`GET\`, \`POST\`, \`PUT\`, \`PATCH\`, \`DELETE\` |
| Datastores | Running, Candidate, Startup (hỗ trợ lock/rollback giao dịch) | Chỉ Running (stateless, đơn giản hơn) |

\`\`\`
! Bật NETCONF và RESTCONF trên IOS-XE
netconf-yang
ip http secure-server
restconf
\`\`\`

> **Lưu ý thi:** Nhớ kỹ: **NETCONF = SSH / TCP 830 / XML / hỗ trợ Candidate Datastore & Transaction Rollback**. **RESTCONF = HTTPS / TCP 443 / JSON hoặc XML / HTTP CRUD**.`
    }
  ],
  keyCommands: [
    { cmd: 'debug condition interface <if> | ip <ip>', desc: 'Giới hạn phạm vi debug theo interface/IP để bảo vệ CPU' },
    { cmd: 'terminal monitor / undebug all', desc: 'Hiển thị log/debug trên VTY và tắt toàn bộ debug' },
    { cmd: 'logging host <ip> / logging trap <level>', desc: 'Gửi Syslog tới server với mức severity tối đa được chọn' },
    { cmd: 'snmp-server group / snmp-server user ... v3 auth ... priv ...', desc: 'Cấu hình SNMPv3 có xác thực (SHA) và mã hóa (AES)' },
    { cmd: 'show flow monitor <name> cache', desc: 'Xem các flow đang được Flexible NetFlow thu thập trên router' },
    { cmd: 'monitor session <n> source / destination', desc: 'Cấu hình Local SPAN, RSPAN hoặc ERSPAN' },
    { cmd: 'show monitor session all', desc: 'Kiểm tra trạng thái và các cổng nguồn/đích của phiên SPAN' },
    { cmd: 'ip sla <id> / ip sla schedule <id> life forever start-time now', desc: 'Tạo và kích hoạt tác vụ đo kiểm IP SLA' },
    { cmd: 'show ip sla statistics', desc: 'Xem kết quả đo IP SLA (RTT, số lần thành công/thất bại)' },
    { cmd: 'netconf-yang / restconf', desc: 'Bật giao diện quản trị lập trình NETCONF (830) và RESTCONF (443) trên IOS-XE' }
  ],
  quiz: [
    { q: 'Khi cấu hình "logging trap errors" (mức 3) trên router Cisco, những mức Syslog severity nào sẽ được gửi tới Syslog server?', options: ['Chỉ mức 3 (Errors)', 'Các mức 0, 1, 2 và 3', 'Các mức 3, 4, 5, 6 và 7', 'Tất cả các mức 0 đến 7'], answer: 1, explain: 'Syslog gửi các bản tin có mức độ nghiêm trọng từ 0 (Emergencies) đến mức được cấu hình (0, 1, 2, 3).' },
    { q: 'Để nhân bản lưu lượng từ một switch ở tòa nhà A gửi tới máy chủ phân tích gói tin nằm ở một subnet Layer 3 khác tại Data Center, giải pháp nào phù hợp nhất?', options: ['Local SPAN', 'RSPAN', 'ERSPAN', 'NetFlow'], answer: 2, explain: 'ERSPAN đóng gói gói tin mirror vào đường hầm GRE để định tuyến qua mạng Layer 3 tới IP đích.' },
    { q: 'Hai phát biểu nào sau đây đúng khi so sánh NETCONF và RESTCONF? (Chọn 2)', options: ['NETCONF chạy mặc định trên SSH TCP port 830 và dùng XML', 'RESTCONF chạy trên HTTPS TCP port 443 và hỗ trợ JSON hoặc XML', 'RESTCONF hỗ trợ Candidate Datastore và lock cấu hình tốt hơn NETCONF', 'NETCONF dùng các phương thức HTTP GET, POST, PUT, DELETE'], answer: [0, 1], explain: 'NETCONF dùng SSH/830, XML và hỗ trợ Candidate datastore/RPC. RESTCONF dùng HTTPS/443, JSON/XML và HTTP CRUD.' },
    { q: 'Ba thành phần bắt buộc để cấu hình và áp dụng Flexible NetFlow trên Cisco IOS là gì?', options: ['Flow Record, Flow Exporter, Flow Monitor', 'Flow Collector, Flow Sensor, Flow Template', 'Flow Map, Flow Policy, Flow Interface', 'Flow Class, Flow Action, Flow Group'], answer: 0, explain: 'Flexible NetFlow gồm 3 khối: Flow Record (trường cần đo), Flow Exporter (nơi gửi về) và Flow Monitor (gắn Record + Exporter lên interface).' },
    { q: 'Mức bảo mật SNMPv3 nào cung cấp cả xác thực (SHA/MD5) lẫn mã hóa dữ liệu (AES/DES)?', options: ['noAuthNoPriv', 'authNoPriv', 'authPriv', 'v2c-priv'], answer: 2, explain: 'SNMPv3 authPriv bật cả Authentication (SHA/MD5) và Privacy/Encryption (AES/DES).' },
    { q: 'Kỹ sư đăng nhập router qua SSH và gõ lệnh "debug ip ospf events", nhưng không thấy bất kỳ dòng debug nào xuất hiện trên màn hình. Nguyên nhân là gì?', options: ['SSH không hỗ trợ debug', 'Chưa gõ lệnh "terminal monitor" trên phiên VTY', 'Chưa bật "logging host"', 'Router đang chạy ở chế độ Passive'], answer: 1, explain: 'Mặc định output của debug/log chỉ hiện trên Console. Để xem trên phiên SSH/Telnet (VTY), phải gõ "terminal monitor".' },
    { q: 'Lệnh nào giúp cấu hình một static route dự phòng chỉ được sử dụng khi tác vụ IP SLA 10 báo mất kết nối tới 8.8.8.8?', options: ['Gắn IP SLA 10 trực tiếp vào "ip route" không cần track', 'Tạo "track 10 ip sla 10 reachability", gắn "track 10" vào route chính và đặt AD cao hơn cho route dự phòng', 'Dùng "spanning-tree track 10"', 'Đặt "ip sla responder" trên 8.8.8.8'], answer: 1, explain: 'Dùng Object Tracking (track 10 ip sla 10 reachability) gắn vào static route chính; khi SLA fail, route chính bị rút và floating static route (AD cao hơn) sẽ có hiệu lực.' },
    { q: 'Khác biệt chính giữa SNMP Trap và SNMP Inform là gì?', options: ['Trap dùng TCP còn Inform dùng UDP', 'Inform yêu cầu NMS gửi lại bản tin xác nhận (ACK) nên tin cậy hơn Trap', 'Trap mã hóa dữ liệu còn Inform thì không', 'Inform chỉ dùng trong SNMPv1'], answer: 1, explain: 'Cả hai đều chạy trên UDP 162, nhưng SNMP Inform yêu cầu NMS phản hồi ACK (nếu không nhận ACK sẽ gửi lại), còn Trap là gửi một chiều không xác nhận.' },
    { q: 'Trong Cisco DNA Center Assurance, phương thức thu thập dữ liệu thời gian thực (push-based) thay thế cho cơ chế polling định kỳ của SNMP được gọi là gì?', options: ['Streaming Telemetry', 'RSPAN', 'ICMP Polling', 'TFTP Push'], answer: 0, explain: 'Model-Driven Streaming Telemetry đẩy dữ liệu trạng thái liên tục theo thời gian thực từ thiết bị về DNA Center/Collector, giảm tải CPU so với SNMP polling.' },
    { q: 'Lệnh nào trên Cisco IOS cho phép giới hạn kết quả lệnh debug chỉ hiển thị cho các gói tin liên quan đến địa chỉ IP 10.1.1.5?', options: ['debug filter ip 10.1.1.5', 'debug condition ip 10.1.1.5', 'access-list debug 10.1.1.5', 'logging debug 10.1.1.5'], answer: 1, explain: 'Conditional Debugging sử dụng lệnh "debug condition <type> <value>" để lọc đầu ra debug, tránh quá tải CPU.' }
  ]
};
