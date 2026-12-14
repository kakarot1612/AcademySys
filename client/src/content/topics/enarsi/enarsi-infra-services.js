export default {
  id: 'enarsi-infra-services',
  exam: 'ENARSI',
  domain: 'Infrastructure Services',
  title: 'Infrastructure Services (DHCP, SNMP, Syslog, NetFlow, IP SLA & BFD)',
  summary: 'DHCPv4/v6 (server/relay/client), SNMPv2c/v3, Syslog, Flexible NetFlow, IP SLA & Object Tracking, Conditional Debug, Bidirectional Forwarding Detection (BFD) và troubleshooting.',
  order: 10,
  sections: [
    {
      heading: 'DHCPv4 & DHCPv6 (Server, Relay, Client)',
      body: `**DHCPv4** hoạt động qua 4 bước **DORA** (Discover – Offer – Request – Ack), dùng UDP port **67** (server) và **68** (client). Vì Discover là broadcast (\`255.255.255.255\`), khi DHCP server nằm ở subnet khác, router gateway phải bật **DHCP Relay** (\`ip helper-address <server-ip>\`).

\`\`\`
! --- DHCPv4 Server ---
ip dhcp excluded-address 10.10.10.1 10.10.10.20
ip dhcp pool VLAN10
 network 10.10.10.0 255.255.255.0
 default-router 10.10.10.1
 dns-server 8.8.8.8
 lease 1 0 0
!
! --- DHCPv4 Relay (trên interface LAN nối client) ---
interface GigabitEthernet0/0
 ip address 10.10.10.1 255.255.255.0
 ip helper-address 10.99.99.50
!
! --- DHCPv4 Client (trên cổng WAN) ---
interface GigabitEthernet0/1
 ip address dhcp
\`\`\`

- Khi nhận gói broadcast Discover, Relay Agent điền IP của chính interface nhận vào trường **\`giaddr\`** (Gateway IP Address) và gửi **unicast** tới server → server dựa vào \`giaddr\` để chọn đúng pool cấp IP.
- Mặc định \`ip helper-address\` chuyển tiếp **8 giao thức UDP broadcast** (TFTP 69, DNS 53, Time 37, NetBIOS 137/138, BOOTP/DHCP 67/68, TACACS 49).
- **DHCPv6** dùng UDP port **546** (client) và **547** (server), multicast \`FF02::1:2\`. Lệnh relay trên interface: \`ipv6 dhcp relay destination <server-ipv6> [output-interface]\`.

> **Lưu ý thi:** Lỗi kinh điển với DHCP Relay: (1) cấu hình \`ip helper-address\` nhầm sang interface hướng về server thay vì interface nhận broadcast từ client; (2) DHCP server không có **route quay về** subnet của \`giaddr\`; (3) hết IP trong pool hoặc bị \`ip dhcp conflict\`.`,
    },
    {
      heading: 'SNMPv2c/v3, Syslog & Flexible NetFlow',
      body: `### 1. SNMPv2c vs SNMPv3
- **SNMP** dùng UDP **161** (Get/Set/Walk) và UDP **162** (Trap/Inform). **Trap** không cần ACK; **Inform** có ACK (tin cậy hơn).
- **SNMPv2c**: dùng community string (RO/RW) truyền dạng **cleartext** → dễ bị nghe lén; nên gắn kèm ACL giới hạn IP NMS.
- **SNMPv3** (khuyến nghị): có 3 mức bảo mật: \`noAuthNoPriv\`, \`authNoPriv\` (xác thực MD5/SHA), và **\`authPriv\`** (xác thực SHA + mã hoá AES).

\`\`\`
! SNMPv3 authPriv
snmp-server view V3-VIEW iso included
snmp-server group V3-GRP v3 priv read V3-VIEW
snmp-server user NMS-USER V3-GRP v3 auth sha AuthP@ss1 priv aes 128 PrivP@ss1 access 10
snmp-server host 10.99.99.10 version 3 priv NMS-USER
\`\`\`

### 2. Syslog
Gửi log qua UDP **514** với 8 mức độ (**0 = Emergencies** nghiêm trọng nhất → **7 = Debugging** chi tiết nhất; nhớ: *Every Awesome Cisco Engineer Will Need Icecream Daily*).
\`\`\`
service timestamps log datetime msec localtime show-timezone
logging buffered 65536 informational
logging trap warnings                  ! gửi mức 0..4 tới Syslog server
logging source-interface Loopback0
logging host 10.99.99.20
\`\`\`
*(Lưu ý: \`logging console\` mặc định bật gây nghẽn CPU nếu debug nhiều; nên giới hạn hoặc \`no logging console\` trên thiết bị production.)*

### 3. Flexible NetFlow (FNF)
Thu thập thống kê lưu lượng (flow: src/dst IP, src/dst port, protocol, ToS, input interface) và xuất về NetFlow Collector qua UDP (thường 2055 hoặc 9995). Gồm **4 bước bắt buộc**:
1. **Flow Record**: định nghĩa các trường \`match\` (key) và \`collect\` (non-key).
2. **Flow Exporter**: định nghĩa IP đích Collector, port UDP, source-interface.
3. **Flow Monitor**: ghép Record + Exporter lại với nhau.
4. **Áp lên interface**: \`ip flow monitor <NAME> {input | output}\`.

\`\`\`
flow record REC-1
 match ipv4 source address
 match ipv4 destination address
 match transport source-port
 match transport destination-port
 match ipv4 protocol
 collect counter bytes
 collect counter packets
!
flow exporter EXP-1
 destination 10.99.99.30
 source Loopback0
 transport udp 2055
!
flow monitor MON-1
 record REC-1
 exporter EXP-1
!
interface GigabitEthernet0/0
 ip flow monitor MON-1 input
\`\`\``,
    },
    {
      heading: 'IP SLA & Object Tracking',
      body: `**IP SLA** tạo lưu lượng kiểm thử chủ động (ICMP echo, UDP jitter, TCP connect, HTTP, DNS...) để đo chất lượng mạng hoặc kiểm tra tính sẵn sàng của next-hop/đích. Kết hợp với **Object Tracking**, IP SLA giúp tự động chuyển mạch dự phòng cho **Floating Static Route**, **HSRP/VRRP**, và **PBR**.

\`\`\`
ip sla 1
 icmp-echo 8.8.8.8 source-interface GigabitEthernet0/0
 frequency 10
 threshold 200
 timeout 2000
ip sla schedule 1 life forever start-time now   ! QUÊN LỆNH NÀY = SLA KHÔNG CHẠY!
!
track 1 ip sla 1 reachability
 delay down 15 up 30
!
! Áp dụng cho Static Route (Floating Static)
ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 1
ip route 0.0.0.0 0.0.0.0 198.51.100.1 200
\`\`\`

> **Lưu ý thi:**
> - **Bẫy số 1:** Quên lệnh \`ip sla schedule <id> life forever start-time now\` → IP SLA mãi ở trạng thái chưa chạy!
> - **Bẫy số 2:** Với ICMP echo, đích không cần cấu hình **IP SLA Responder**. Nhưng với các probe nâng cao như **UDP-Jitter, TCP-Connect, UDP-Echo**, thiết bị đích **BẮT BUỘC** bật \`ip sla responder\`.
> - **Bẫy số 3:** Phân biệt \`track 1 ip sla 1 state\` (chỉ UP khi return code = OK, tức thoả cả **threshold**) với \`track 1 ip sla 1 reachability\` (UP khi nhận được phản hồi, kể cả khi vượt threshold / OverThreshold).`,
    },
    {
      heading: 'Conditional Debug & Bidirectional Forwarding Detection (BFD)',
      body: `### 1. Debug & Conditional Debug
Chạy \`debug\` không lọc trên router production dễ làm **CPU tăng 100%** và treo thiết bị. Luôn dùng **Conditional Debug** để chỉ hiển thị log khớp đúng interface, IP hoặc MAC cụ thể:

\`\`\`
debug condition interface GigabitEthernet0/0
debug condition ip 10.1.12.2
debug ip ospf adj
!
! Kiểm tra điều kiện đang bật:
show debug condition
show debug
!
! Tắt toàn bộ debug (lệnh cứu hộ nhanh: u all):
undebug all
\`\`\`

### 2. Bidirectional Forwarding Detection (BFD)
Các giao thức định tuyến (OSPF 40s, EIGRP 15s, BGP 180s) phát hiện link down tầng L3 khá chậm (nhất là khi có switch L2 ở giữa nên interface vật lý không down). **BFD** là giao thức nhẹ (UDP **3784/3785**) phát hiện lỗi chuyển tiếp hai chiều ở mức **mili-giây (50ms × 3 = 150ms)** rồi thông báo ngay cho OSPF, EIGRP, BGP, Static Route hoặc HSRP hội tụ tức thì!

\`\`\`
interface GigabitEthernet0/0
 bfd interval 50 min_rx 50 multiplier 3
!
router ospf 1
 bfd all-interfaces
!
router eigrp 100
 bfd all-interfaces
!
router bgp 65001
 neighbor 10.1.12.2 fall-over bfd
\`\`\`

- BFD hỗ trợ **Echo mode** (mặc định bật — gửi gói UDP 3785 để peer phản xạ lại ở tầng CEF, giảm tải CPU; có thể tắt bằng \`no bfd echo\` nếu uRPF hoặc thiết bị chặn).
- Kiểm tra: \`show bfd neighbors [details]\`.`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Client không nhận được IP từ DHCP Server ở xa | Quên \`ip helper-address\` trên interface LAN; server thiếu route về \`giaddr\`; hết IP trong pool; bị conflict IP | \`show ip dhcp binding\`, \`show ip dhcp pool\`, \`show ip dhcp conflict\`, \`debug ip dhcp server packet\` |
| SNMPv3 không poll được thiết bị | Sai security level (\`authPriv\` vs \`authNoPriv\`), sai mật khẩu auth/priv, sai ACL gắn trên user/group, hoặc sai view | \`show snmp user\`, \`show snmp group\`, \`debug snmp packets\` |
| Syslog server không nhận được log | Sai mức \`logging trap\` (ví dụ đặt \`errors\` nhưng sự kiện ở mức \`informational\`), sai IP/VRF, ACL chặn UDP 514 | \`show logging\`, \`show running-config \| include logging\` |
| NetFlow Collector không nhận được dữ liệu | Quên gắn \`ip flow monitor <NAME> input\` lên interface; sai UDP port/IP trong exporter; source-interface không reachable | \`show flow monitor <NAME> cache\`, \`show flow exporter statistics\` |
| IP SLA không hoạt động hoặc Track luôn Down | Quên \`ip sla schedule ... start-time now\`; đích thiếu \`ip sla responder\` (với UDP-jitter/TCP); sai \`source-interface\`; chọn \`state\` thay vì \`reachability\` khi bị OverThreshold | \`show ip sla statistics\`, \`show ip sla configuration\`, \`show track\` |
| BFD neighbor không lên (State = Down/Init) | Chưa bật BFD trên cả interface VÀ tiến trình định tuyến; một đầu không bật BFD; ACL chặn UDP 3784/3785; uRPF chặn gói BFD Echo | \`show bfd neighbors details\`, \`debug bfd event\` |
| Không thấy output khi chạy \`debug\` qua SSH | Quên gõ lệnh \`terminal monitor\` trên phiên VTY/SSH! (Mặc định debug chỉ in ra Console) | \`show terminal\`, \`terminal monitor\` |`,
    },
  ],
  keyCommands: [
    { cmd: 'show ip dhcp binding / show ip dhcp pool', desc: 'Xem các IP đang cấp phát, số lượng IP còn trống trong pool' },
    { cmd: 'show ip dhcp conflict', desc: 'Kiểm tra các IP bị xung đột mà DHCP server tạm ngừng cấp phát' },
    { cmd: 'show snmp user / show snmp group', desc: 'Kiểm tra cấu hình user, mức bảo mật và quyền của SNMPv3' },
    { cmd: 'show logging', desc: 'Xem cấu hình Syslog, mức severity, bộ đếm gói gửi đi và log trong buffer' },
    { cmd: 'show flow monitor <NAME> cache', desc: 'Xem các flow đang được Flexible NetFlow thu thập trên router' },
    { cmd: 'show flow exporter statistics', desc: 'Kiểm tra số lượng gói NetFlow đã xuất sang Collector' },
    { cmd: 'show ip sla statistics [id]', desc: 'Xem kết quả Return Code (OK/Timeout/OverThreshold) và RTT của IP SLA' },
    { cmd: 'show track [id]', desc: 'Xem trạng thái Up/Down và lịch sử chuyển đổi của Object Tracking' },
    { cmd: 'debug condition interface <if> / show debug condition', desc: 'Giới hạn phạm vi debug theo interface/IP để bảo vệ CPU' },
    { cmd: 'show bfd neighbors [details]', desc: 'Kiểm tra trạng thái phiên BFD, timer và các client (OSPF/EIGRP/BGP) đã đăng ký' },
    { cmd: 'terminal monitor', desc: 'Hiển thị thông báo log và debug ngay trên phiên SSH/Telnet hiện tại' },
  ],
  quiz: [
    {
      q: 'Router R1 làm DHCP Relay cho VLAN 10 (interface G0/0: 10.10.10.1/24) chuyển tiếp tới DHCP Server 10.99.99.50. Debug trên DHCP Server thấy nhận được DHCP Discover nhưng client vẫn không nhận được IP. Hai nguyên nhân khả dĩ nhất? (Chọn 2)',
      options: ['DHCP Server không có route quay về mạng 10.10.10.0/24 (giaddr)', 'Pool 10.10.10.0/24 trên DHCP Server đã hết IP hoặc chưa được tạo', 'G0/0 thiếu lệnh ip helper-address', 'Client tắt DNS'],
      answer: [0, 1],
      explain: 'Server đã nhận được Discover chứng tỏ ip helper-address hoạt động đúng. Việc không cấp được IP thường do pool trống/thiếu hoặc server không có đường về giaddr 10.10.10.1.',
    },
    {
      q: 'Kỹ sư cấu hình xong "ip sla 10 / icmp-echo 10.1.1.1 / frequency 5" và gắn vào "track 10 ip sla 10 reachability", nhưng "show ip sla statistics" báo "Number of successes: 0, Number of failures: 0". Nguyên nhân?',
      options: ['Đích 10.1.1.1 chưa bật ip sla responder', 'Quên lệnh "ip sla schedule 10 life forever start-time now"', 'ICMP không hỗ trợ IP SLA', 'Cần dùng state thay vì reachability'],
      answer: 1,
      explain: 'IP SLA không tự chạy sau khi định nghĩa; bắt buộc phải có lệnh "ip sla schedule <id> life forever start-time now". ICMP echo không cần responder.',
    },
    {
      q: 'Trong SNMPv3, mức bảo mật nào cung cấp CẢ xác thực (authentication) VÀ mã hoá (encryption) gói tin SNMP?',
      options: ['noAuthNoPriv', 'authNoPriv', 'authPriv', 'privOnly'],
      answer: 2,
      explain: 'authPriv (cấu hình với từ khoá "priv" trong group và "auth ... priv ..." trong user) bật cả xác thực (MD5/SHA) và mã hoá (DES/3DES/AES).',
    },
    {
      q: 'Kỹ sư cấu hình "logging trap warnings" trên router. Những mức severity Syslog nào sẽ được gửi tới Syslog server?',
      options: ['Chỉ duy nhất mức 4 (Warnings)', 'Các mức từ 0 (Emergencies) đến 4 (Warnings)', 'Các mức từ 4 (Warnings) đến 7 (Debugging)', 'Tất cả 8 mức 0–7'],
      answer: 1,
      explain: 'Syslog gửi mức được cấu hình VÀ tất cả các mức nghiêm trọng hơn (số nhỏ hơn): 0, 1, 2, 3 và 4.',
    },
    {
      q: 'Khi cấu hình Flexible NetFlow, 3 thành phần nào cần định nghĩa trước khi gắn lên interface?',
      options: ['Flow Record, Flow Exporter, Flow Monitor', 'Class-map, Policy-map, Service-policy', 'Flow Cache, Flow Collector, Flow Filter', 'Access-list, Route-map, Flow Monitor'],
      answer: 0,
      explain: 'Flexible NetFlow gồm: Flow Record (trường cần thu thập), Flow Exporter (đích gửi), Flow Monitor (ghép Record + Exporter), sau đó áp Flow Monitor lên interface.',
    },
    {
      q: 'Kỹ sư SSH vào router và gõ "debug ip ospf adj", nhưng hoàn toàn không thấy bất kỳ dòng debug nào hiện ra trên màn hình dù OSPF đang flap. Nguyên nhân đơn giản nhất?',
      options: ['OSPF không hỗ trợ debug qua SSH', 'Quên gõ lệnh "terminal monitor" trên phiên SSH', 'Quên bật logging buffered', 'CPU router đang quá thấp'],
      answer: 1,
      explain: 'Mặc định output của debug/syslog chỉ hiển thị trên Console. Trên phiên VTY (SSH/Telnet) phải gõ "terminal monitor" để xem trực tiếp.',
    },
    {
      q: 'Mục đích chính của Bidirectional Forwarding Detection (BFD) khi tích hợp với OSPF/EIGRP/BGP là gì?',
      options: ['Mã hoá gói tin định tuyến', 'Phát hiện lỗi đường truyền hai chiều ở mức mili-giây và báo ngay cho giao thức định tuyến hội tụ nhanh', 'Thay thế hoàn toàn bảng định tuyến', 'Cân bằng tải unequal-cost'],
      answer: 1,
      explain: 'BFD cung cấp cơ chế phát hiện lỗi forwarding cực nhanh (hàng chục/trăm ms) độc lập với media, giúp các giao thức định tuyến giảm thời gian hội tụ đáng kể.',
    },
    {
      q: 'Sự khác nhau giữa "track 1 ip sla 1 state" và "track 1 ip sla 1 reachability" là gì?',
      options: ['Không có khác biệt', 'reachability vẫn UP ngay cả khi RTT vượt ngưỡng threshold (OverThreshold); còn state sẽ chuyển DOWN khi vượt threshold', 'state chỉ dùng cho BGP', 'reachability yêu cầu ip sla responder'],
      answer: 1,
      explain: 'state chỉ coi là UP khi Return Code = OK; reachability coi cả OK và OverThreshold là UP (chỉ DOWN khi mất phản hồi/Timeout).',
    },
    {
      q: 'Trong IP SLA, loại kiểm thử (operation) nào yêu cầu thiết bị đích PHẢI cấu hình lệnh "ip sla responder"?',
      options: ['ICMP Echo', 'UDP-Jitter', 'HTTP GET tới web server công cộng', 'DNS query'],
      answer: 1,
      explain: 'UDP-Jitter (đo độ trễ một chiều, jitter, packet loss chính xác bằng timestamp) yêu cầu đích chạy "ip sla responder". ICMP Echo chỉ cần đích phản hồi ping bình thường.',
    },
    {
      q: 'Kỹ sư cần debug gói tin OSPF chỉ riêng trên interface GigabitEthernet0/1 của một router core đang có hàng trăm interface để tránh treo CPU. Lệnh nào đúng?',
      options: ['debug ip ospf packet GigabitEthernet0/1', 'debug condition interface GigabitEthernet0/1 kết hợp với debug ip ospf packet', 'logging filter GigabitEthernet0/1', 'show debug interface GigabitEthernet0/1'],
      answer: 1,
      explain: 'Conditional debug dùng "debug condition interface <if>" (hoặc ip/mac) trước khi bật lệnh debug để giới hạn log đúng phạm vi cần kiểm tra.',
    },
  ],
};
