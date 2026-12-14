export default {
  id: 'enarsi-infra-security',
  exam: 'ENARSI',
  domain: 'Infrastructure Security',
  title: 'Infrastructure Security (ACL, uRPF, CoPP, AAA & Management)',
  summary: 'Troubleshooting IPv4/IPv6 ACL, uRPF Strict/Loose, Control Plane Policing (CoPP), AAA với TACACS+/RADIUS và bảo mật truy cập quản trị (Console, VTY, SSH, HTTPS).',
  order: 9,
  sections: [
    {
      heading: 'IPv4 & IPv6 ACL Troubleshooting',
      body: `**ACL** là một trong những nguồn gây lỗi phổ biến nhất trong đề thi ENARSI (chặn nhầm giao thức định tuyến, BGP TCP 179, OSPF proto 89, EIGRP proto 88, DHCP, ICMPv6 NDP...).

**Điểm khác biệt cốt lõi giữa IPv4 ACL và IPv6 ACL:**
- IPv6 ACL **chỉ có dạng Named Extended** (\`ipv6 access-list <NAME>\`), áp dụng bằng \`ipv6 traffic-filter <NAME> {in|out}\`.
- **Implicit rules cuối IPv6 ACL:** trước \`deny ipv6 any any\`, IOS tự động chèn **2 dòng permit ngầm** cho **ICMPv6 ND NS và NA** (\`permit icmp any any nd-ns\` và \`permit icmp any any nd-na\`) để không làm hỏng phân giải Layer 2!
  - **Bẫy thi:** Nếu bạn tự viết dòng \`deny ipv6 any any log\` ở cuối IPv6 ACL, dòng tường minh này sẽ đứng **TRƯỚC** 2 dòng implicit permit nd-ns/nd-na → **phá hỏng NDP**, mất kết nối hoàn toàn! Muốn log deny cuối IPv6 ACL phải chủ động thêm \`permit icmp any any nd-ns\` và \`nd-na\` ở trên!

**Các lỗi ACL kinh điển cần kiểm tra:**
1. **Thứ tự dòng (top-down)**: dòng tổng quát đặt trước che khuất dòng cụ thể bên dưới.
2. **Chiều \`in\` vs \`out\`**: traffic do **chính router tạo ra** (local-generated) **KHÔNG** đi qua ACL chiều \`out\` trên interface!
3. **Standard ACL áp nhầm chỗ** hoặc **Extended ACL đảo ngược source/destination** (lưu ý chiều return traffic cần \`established\` cho TCP hoặc mở đúng source port).
4. **Implicit deny any**: chỉ viết dòng \`deny\` mà quên \`permit ip any any\` (hoặc \`permit ipv6 any any\`).
5. **ACL trên VTY (\`access-class\`)**: với IPv6 phải dùng \`ipv6 access-class <NAME> in\`; nếu dùng Extended ACL cho \`access-class\`, phần destination phải là \`any\` (không được ghi IP cụ thể của từng interface trừ khi muốn hạn chế interface đó).`,
    },
    {
      heading: 'Unicast Reverse Path Forwarding (uRPF)',
      body: `**uRPF** chống tấn công **IP Spoofing** và **DoS/DDoS** bằng cách kiểm tra địa chỉ **IP nguồn** của gói tin đi vào interface dựa trên bảng **CEF (FIB)**.

| Chế độ | Lệnh cấu hình (IPv4 / IPv6) | Điều kiện cho qua | Phù hợp với |
|---|---|---|---|
| **Strict mode** | \`ip verify unicast source reachable-via rx\` | IP nguồn có trong FIB **VÀ** interface ra tốt nhất trùng đúng interface nhận gói | Link truy cập (stub, edge) **không** có asymmetric routing |
| **Loose mode** | \`ip verify unicast source reachable-via any\` | IP nguồn có trong FIB qua **bất kỳ** interface nào (trừ Null0) | Link multihomed / ISP có **asymmetric routing** |

Tuỳ chọn bổ sung trên lệnh uRPF:
- **\`allow-default\`**: cho phép khớp với default route \`0.0.0.0/0\` trong FIB (mặc định Loose mode **không** chấp nhận default route, Strict mode có thể khớp nếu default route trỏ ra đúng interface nhận).
- **\`allow-self-ping\`**: cho phép router ping chính interface của mình (không khuyến nghị do rủi ro DoS).
- **\`<ACL>\`**: nếu gói **thất bại** kiểm tra uRPF, đối chiếu thêm ACL — nếu ACL **permit** thì vẫn cho qua (thường dùng để cho phép DHCP \`0.0.0.0\` hoặc ghi log gói drop).

\`\`\`
interface GigabitEthernet0/0
 ip verify unicast source reachable-via any allow-default 100
!
ipv6 cef
interface GigabitEthernet0/1
 ipv6 verify unicast source reachable-via rx
\`\`\`

> **Lưu ý thi:** uRPF **bắt buộc phải bật CEF** (\`ip cef\` / \`ipv6 cef\`). Kiểm tra gói bị drop bằng \`show ip interface <if>\` (tìm dòng *IP verify source reachable-via ... verification drops*).`,
    },
    {
      heading: 'Control Plane Policing (CoPP)',
      body: `**CoPP** bảo vệ **CPU của router** (Control Plane) khỏi tấn công DoS (ICMP flood, SYN flood, gói malformed...) bằng cơ chế **MQC (Modular QoS CLI)** áp dụng lên một interface logic đặc biệt là **\`control-plane\`**.

Lưu lượng đi vào CPU gồm: gói định tuyến (OSPF, EIGRP, BGP), gói quản trị (SSH, SNMP, NTP, Syslog), gói ICMP/ARP gửi tới chính IP router. CoPP **không** ảnh hưởng transit traffic (data plane đi qua router).

\`\`\`
! 1. Phân loại lưu lượng (Class-map)
ip access-list extended ACL-ROUTING
 permit ospf any any
 permit eigrp any any
 permit tcp any any eq bgp
 permit tcp any eq bgp any
!
ip access-list extended ACL-ICMP
 permit icmp any any
!
class-map match-all CM-ROUTING
 match access-group name ACL-ROUTING
class-map match-all CM-ICMP
 match access-group name ACL-ICMP
!
! 2. Chính sách giới hạn băng thông (Policy-map)
policy-map PM-COPP
 class CM-ROUTING
  police 512000 conform-action transmit exceed-action transmit
 class CM-ICMP
  police 64000 conform-action transmit exceed-action drop
 class class-default
  police 128000 conform-action transmit exceed-action drop
!
! 3. Áp dụng vào Control Plane chiều INPUT
control-plane
 service-policy input PM-COPP
\`\`\`

> **Lưu ý thi:**
> - **Bẫy kinh điển:** Nếu đặt \`drop\` quá chặt ở \`class-default\` mà quên phân loại **OSPF/BGP/EIGRP/SSH** vào class ưu tiên phía trên → **neighbor định tuyến bị rớt và mất quyền SSH vào router!**
> - Khi phân loại BGP trong CoPP ACL, phải khớp **cả hai chiều** \`eq bgp\` ở destination VÀ \`eq bgp\` ở source (vì một bên dùng ephemeral port).
> - Kiểm tra gói bị drop bởi CoPP bằng \`show policy-map control-plane\`.`,
    },
    {
      heading: 'AAA với TACACS+ và RADIUS',
      body: `**AAA (Authentication, Authorization, Accounting)** tập trung hoá việc xác thực và kiểm soát quyền quản trị thiết bị.

| Tiêu chí | TACACS+ | RADIUS |
|---|---|---|
| **Giao thức & Port** | **TCP port 49** | **UDP port 1812/1813** (cũ: 1645/1646) |
| **Mã hoá gói tin** | Mã hoá **toàn bộ body** của gói tin | Chỉ mã hoá **password** |
| **Tách biệt AAA** | **Tách riêng** Authentication, Authorization, Accounting | **Gộp chung** Authentication và Authorization |
| **Command Authorization** | Hỗ trợ mạnh (**từng lệnh CLI**) | Không hỗ trợ chuẩn per-command |
| **Ứng dụng chính** | **Device Administration** (SSH/Console vào router/switch) | **Network Access** (802.1X, VPN, Wi-Fi) |

\`\`\`
aaa new-model
!
tacacs server ISE-1
 address ipv4 10.10.10.50
 key C1sc0Tacacs!
!
aaa group server tacacs+ TAC-GRP
 server name ISE-1
!
username localadmin privilege 15 secret Str0ngLocal!
!
aaa authentication login VTY-AUTH group TAC-GRP local
aaa authentication login CON-AUTH local
aaa authorization exec default group TAC-GRP local
aaa authorization commands 15 default group TAC-GRP local
aaa accounting exec default start-stop group TAC-GRP
aaa accounting commands 15 default start-stop group TAC-GRP
!
line vty 0 4
 login authentication VTY-AUTH
\`\`\`

> **Lưu ý thi:**
> - **Fallback sang \`local\` chỉ xảy ra khi server TACACS+/RADIUS không phản hồi (UNREACHABLE / timeout)** — **KHÔNG** fallback nếu server trả về **REJECT** (sai username/password)!
> - Nếu quên cấu hình phương thức \`local\` dự phòng và server ISE chết → **bị khoá khỏi thiết bị (lockout)**! Luôn giữ \`line con 0\` dùng \`local\` hoặc có fallback \`local\`.`,
    },
    {
      heading: 'Bảo mật truy cập quản trị (Console, VTY, SSH, HTTPS)',
      body: `**1. Cấu hình SSHv2 chuẩn trên IOS:**
\`\`\`
hostname R1
ip domain name corp.local
crypto key generate rsa modulus 2048
ip ssh version 2
ip ssh time-out 60
ip ssh authentication-retries 3
!
ip access-list standard VTY-MGMT
 permit 10.10.10.0 0.0.0.255
!
line vty 0 4
 access-class VTY-MGMT in
 transport input ssh
 exec-timeout 5 0
 logging synchronous
\`\`\`

- **Lỗi VTY thường gặp:**
  - \`transport input none\` → từ chối mọi kết nối (SSH lẫn Telnet).
  - \`transport input telnet\` → chỉ cho Telnet, chặn SSH.
  - Quên \`ip domain name\` hoặc RSA key < 768 bit → không bật được SSHv2.
  - Dùng \`login\` (chỉ hỏi password trên line) thay vì \`login local\` (dùng local username/secret) hoặc \`login authentication <list>\` (khi bật \`aaa new-model\`).
  - Quên cấu hình giống nhau cho cả \`line vty 0 4\` và \`line vty 5 15\`!

**2. Bảo mật Console & HTTP/HTTPS:**
- Console: đặt \`exec-timeout 5 0\`, \`login local\` (hoặc AAA), \`logging synchronous\`.
- Tắt HTTP không mã hoá (\`no ip http server\`), chỉ bật HTTPS nếu cần (\`ip http secure-server\`), giới hạn IP nguồn bằng \`ip http access-class <ACL>\` và xác thực \`ip http authentication aaa\` (hoặc \`local\`).
- Bật **\`login block-for 120 attempts 3 within 60\`** để chống brute-force SSH (có thể loại trừ subnet quản trị bằng \`login quiet-mode access-class <ACL>\`).`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Traffic hợp lệ bị ACL chặn | Sai thứ tự dòng, thiếu \`permit ip any any\`, đảo source/dest, áp nhầm chiều \`in/out\` | \`show access-lists\` (xem hit count), \`show ip interface <if>\` |
| Mất hoàn toàn kết nối IPv6 sau khi gắn IPv6 ACL | Tự thêm \`deny ipv6 any any log\` ở cuối khiến 2 dòng implicit \`permit nd-ns/nd-na\` bị che | \`show ipv6 access-list\`, \`show ipv6 interface <if>\` |
| Gói tin bị drop khi bật uRPF | Dùng Strict mode (\`rx\`) trong mạng asymmetric routing; thiếu \`allow-default\` trong Loose mode | \`show ip interface <if>\` (verification drops), \`show ip cef <src-ip>\` |
| OSPF/BGP flap hoặc SSH bị rớt sau khi bật CoPP | \`policy-map\` trên \`control-plane\` police quá thấp hoặc rơi vào \`class-default\` bị drop | \`show policy-map control-plane\` (xem exceeded/dropped) |
| Không đăng nhập được qua SSH bằng tài khoản AAA | Server TACACS+/RADIUS sai key, sai IP, mất kết nối không có fallback \`local\`, hoặc server trả Reject | \`test aaa group tacacs+ <user> <pass> legacy\`, \`debug tacacs\`, \`debug aaa authentication\` |
| Không kết nối được SSH vào router | \`transport input\` không có \`ssh\`, \`access-class\` chặn IP quản trị, chưa tạo RSA key, hoặc hết phiên VTY (0–4 đang bận) | \`show ip ssh\`, \`show line\`, \`show users\`, \`show running-config \| section line vty\` |`,
    },
  ],
  keyCommands: [
    { cmd: 'show access-lists', desc: 'Xem tất cả IPv4/IPv6 ACL kèm số lượng gói tin khớp (match counters)' },
    { cmd: 'show ip interface <if> / show ipv6 interface <if>', desc: 'Kiểm tra ACL chiều in/out và bộ đếm drop của uRPF trên interface' },
    { cmd: 'ip verify unicast source reachable-via {rx | any}', desc: 'Bật uRPF Strict (rx) hoặc Loose (any) mode trên interface' },
    { cmd: 'show policy-map control-plane', desc: 'Kiểm tra lưu lượng conformed/exceeded/dropped của CoPP' },
    { cmd: 'test aaa group tacacs+ <user> <pass> legacy', desc: 'Kiểm thử xác thực trực tiếp với TACACS+ server từ CLI' },
    { cmd: 'debug aaa authentication / debug aaa authorization', desc: 'Gỡ lỗi quá trình xác thực và phân quyền AAA' },
    { cmd: 'debug tacacs / debug radius', desc: 'Xem chi tiết trao đổi gói giữa router và server AAA' },
    { cmd: 'show ip ssh', desc: 'Kiểm tra phiên bản SSH, timeout, retries và trạng thái SSH daemon' },
    { cmd: 'show users / show line', desc: 'Xem các phiên đang đăng nhập và trạng thái các line Console/VTY' },
    { cmd: 'show login', desc: 'Kiểm tra trạng thái tính năng chống brute-force (login block-for / quiet-mode)' },
  ],
  quiz: [
    {
      q: 'Quản trị viên thêm dòng "deny ipv6 any any log" vào cuối một IPv6 ACL và áp dụng lên interface LAN. Ngay lập tức các host trong LAN không thể phân giải địa chỉ MAC của gateway (NDP lỗi). Tại sao?',
      options: ['IPv6 ACL không hỗ trợ từ khoá log', 'Dòng deny tường minh chặn cả gói ICMPv6 ND NS/NA vốn chỉ được cho phép bởi 2 dòng implicit permit ở cuối ACL', 'Cần bật ipv6 cef', 'Phải áp ACL ở chiều out'],
      answer: 1,
      explain: 'IOS có 2 dòng implicit permit nd-ns và nd-na ngay trước implicit deny cuối cùng. Khi viết "deny ipv6 any any log" tường minh, nó chặn luôn NS/NA trừ khi thêm permit nd-ns/nd-na ở trên.',
    },
    {
      q: 'Router R1 có ACL chiều OUT gắn trên GigabitEthernet0/0 chặn ICMP ("deny icmp any any"). Khi quản trị viên ngồi trên chính R1 gõ lệnh "ping 10.1.1.2" (đi ra G0/0), kết quả là gì?',
      options: ['Ping thất bại vì ACL outbound chặn ICMP', 'Ping thành công vì outbound ACL không kiểm tra lưu lượng do chính router tự sinh ra (local-generated)', 'Chỉ gói đầu tiên thành công', 'Router báo lỗi ACL'],
      answer: 1,
      explain: 'Outbound interface ACL chỉ áp dụng cho transit traffic đi qua router, KHÔNG áp dụng cho local-generated traffic từ chính router.',
    },
    {
      q: 'Sự khác biệt chính giữa TACACS+ và RADIUS trong quản trị thiết bị là gì? (Chọn 2)',
      options: ['TACACS+ dùng TCP 49 và mã hoá toàn bộ body gói tin; RADIUS dùng UDP 1812/1813 và chỉ mã hoá password', 'RADIUS tách biệt hoàn toàn Authentication và Authorization', 'TACACS+ tách biệt Authentication, Authorization, Accounting và hỗ trợ phân quyền từng lệnh CLI', 'RADIUS chỉ chạy trên IPv6'],
      answer: [0, 2],
      explain: 'TACACS+ chạy TCP 49, mã hoá toàn bộ payload, tách biệt A-A-A và mạnh về per-command authorization. RADIUS chạy UDP 1812/1813, chỉ mã hoá password và gộp AuthN+AuthZ.',
    },
    {
      q: 'Router cấu hình "aaa authentication login default group TAC-GRP local". Khi người dùng nhập sai mật khẩu và TACACS+ server đang hoạt động bình thường trả về REJECT, điều gì xảy ra?',
      options: ['Router tự động kiểm tra tiếp cơ sở dữ liệu local', 'Đăng nhập thất bại ngay lập tức; fallback sang local chỉ xảy ra khi TACACS+ server không phản hồi (ERROR/timeout)', 'Người dùng được vào chế độ privilege 1', 'Router chuyển sang RADIUS'],
      answer: 1,
      explain: 'AAA chỉ chuyển sang phương thức tiếp theo (local) khi nhận phản hồi ERROR (server unreachable/timeout), KHÔNG chuyển khi server phản hồi FAIL/REJECT.',
    },
    {
      q: 'Sau khi triển khai CoPP trên router biên, phiên eBGP với ISP bị rớt liên tục. Lệnh nào giúp xác nhận nhanh xem CoPP có đang drop gói BGP hay không?',
      options: ['show ip bgp neighbors', 'show policy-map control-plane', 'show access-lists', 'show processes cpu'],
      answer: 1,
      explain: 'Lệnh "show policy-map control-plane" hiển thị số gói conformed, exceeded và dropped cho từng class trong CoPP policy-map.',
    },
    {
      q: 'Khi bật uRPF Loose mode ("ip verify unicast source reachable-via any") trên cổng nối ISP, router chỉ có một default route 0.0.0.0/0 trỏ ra ISP. Toàn bộ gói từ Internet đi vào đều bị uRPF drop. Cách khắc phục?',
      options: ['Chuyển sang Strict mode', 'Thêm từ khoá "allow-default" vào lệnh uRPF', 'Tắt CEF trên interface', 'Thêm static route Null0'],
      answer: 1,
      explain: 'Mặc định uRPF Loose mode không chấp nhận khớp với default route 0.0.0.0/0; cần thêm tuỳ chọn "allow-default".',
    },
    {
      q: 'Kỹ sư cấu hình SSH trên router nhưng khi kết nối từ PC nhận lỗi "Connection refused". Kiểm tra running-config thấy dưới "line vty 0 4" có dòng "transport input telnet". Nguyên nhân và cách sửa?',
      options: ['Chưa bật AAA; thêm aaa new-model', 'VTY chỉ cho phép Telnet; sửa thành "transport input ssh"', 'Thiếu crypto key; tạo lại key', 'Sai exec-timeout'],
      answer: 1,
      explain: '"transport input telnet" chỉ chấp nhận Telnet và từ chối SSH. Đổi thành "transport input ssh" để cho phép SSH (và tắt Telnet).',
    },
    {
      q: 'Điều kiện tiên quyết nào BẮT BUỘC để uRPF hoạt động trên Cisco IOS?',
      options: ['Bật NetFlow trên interface', 'Bật CEF (ip cef / ipv6 cef)', 'Cấu hình AAA new-model', 'Bật CoPP'],
      answer: 1,
      explain: 'uRPF tra cứu địa chỉ IP nguồn trực tiếp trong bảng FIB của CEF, do đó CEF phải được bật.',
    },
    {
      q: 'Khi cấu hình CoPP để bảo vệ BGP, tại sao ACL phân loại BGP nên có CẢ HAI dòng "permit tcp any any eq 179" VÀ "permit tcp any eq 179 any"?',
      options: ['BGP dùng cả TCP và UDP', 'Vì router có thể là bên chủ động khởi tạo phiên (dest port 179) hoặc bên nhận phiên (source port 179 từ peer)', 'Để hỗ trợ MP-BGP IPv6', 'Để tránh implicit deny'],
      answer: 1,
      explain: 'Trong kết nối TCP BGP, một đầu dùng port 179 và đầu kia dùng ephemeral port. Gói đi vào router có thể có source port = 179 hoặc destination port = 179.',
    },
    {
      q: 'Kỹ sư muốn kiểm tra nhanh kết nối và xác thực tới TACACS+ server từ chính CLI của router mà không cần mở phiên SSH mới. Lệnh nào dùng được?',
      options: ['ping tacacs', 'test aaa group tacacs+ <user> <password> legacy', 'show tacacs authentication', 'verify aaa tacacs'],
      answer: 1,
      explain: 'Lệnh "test aaa group tacacs+ <user> <password> legacy" gửi yêu cầu xác thực thử trực tiếp từ CLI tới TACACS+ server và trả kết quả ngay.',
    },
  ],
};
