export default {
  id: 'secplus-network-arch',
  exam: 'SECPLUS',
  domain: 'Security Architecture',
  title: 'Kiến trúc mạng bảo mật',
  summary: 'Phân đoạn mạng (Network Segmentation), Screened Subnet (DMZ), NGFW, IDS/IPS, Forward & Reverse Proxy, VPN IPsec/SSL, NAC 802.1X, Air-Gapped, Jump Server, Load Balancer và uRPF.',
  order: 5,
  sections: [
    {
      heading: 'Network Segmentation, Screened Subnet (DMZ) và Air-Gapped',
      body: `**Network Segmentation** chia mạng doanh nghiệp thành các vùng (zone/VLAN/VRF) độc lập theo mức độ tin cậy và chức năng, giúp hạn chế bán kính ảnh hưởng (*blast radius*) và ngăn chặn di chuyển ngang (*lateral movement*).

### Các vùng mạng tiêu chuẩn
| Vùng mạng | Mục đích | Nguyên tắc lưu lượng |
|---|---|---|
| **External (Untrusted)** | Internet công cộng | Không tin cậy, mọi kết nối vào phải đi qua Firewall biên |
| **Screened Subnet (DMZ)** | Đặt máy chủ public-facing (Web, Mail Gateway, Reverse Proxy, DNS công cộng) | Internet → DMZ (chỉ cổng cần thiết); DMZ → Internal bị chặn chặt (trừ dịch vụ cụ thể qua firewall trong) |
| **Internal (LAN / Corporate)** | Máy trạm nhân viên, ứng dụng nội bộ, Database | Không cho phép truy cập trực tiếp từ Internet |
| **Management VLAN / OOB** | Quản trị thiết bị mạng, iLO/iDRAC, hypervisor | Chỉ truy cập qua **Jump Server / Bastion Host** có MFA |
| **OT / ICS / IoT Zone** | Thiết bị sản xuất công nghiệp, camera, cảm biến | Cô lập hoàn toàn khỏi mạng văn phòng (IT/OT segmentation) |

### Air-Gapped và Jump Server
- **Air-Gapped Network**: Cách ly vật lý hoàn toàn khỏi Internet và mạng doanh nghiệp (không có cáp hay kết nối không dây nối ra ngoài), dùng cho hệ thống quốc phòng, hạt nhân, Root CA offline hoặc backup bất biến.
- **Jump Server (Bastion Host)**: Máy chủ trung gian được hardening tối đa, đóng vai trò điểm vào duy nhất (single point of entry) để quản trị viên truy cập vào vùng mạng quản trị hoặc vùng cô lập, có ghi log phiên đầy đủ.

> **Lưu ý thi SY0-701:** Thuật ngữ chuẩn mới trong SY0-701 cho DMZ là **Screened Subnet**. Máy chủ Web công cộng đặt ở **Screened Subnet**, còn máy chủ Database chứa dữ liệu nhạy cảm **luôn đặt ở mạng nội bộ (Internal)**, không đặt trong Screened Subnet.`
    },
    {
      heading: 'NGFW, IDS/IPS, Proxy và Load Balancer',
      body: `### So sánh thiết bị bảo mật mạng chủ chốt
| Thiết bị | Vị trí triển khai | Cơ chế hoạt động |
|---|---|---|
| **Stateless Firewall (ACL)** | Inline (Router/L3 Switch) | Lọc từng gói độc lập theo IP nguồn/đích, port, giao thức; không theo dõi trạng thái phiên |
| **Stateful Firewall** | Inline | Theo dõi bảng trạng thái kết nối (TCP handshake/session) để tự động cho lưu lượng trả về hợp lệ |
| **NGFW (Next-Gen Firewall)** | Inline | Stateful + **Deep Packet Inspection (DPI)**, nhận diện tầng ứng dụng (L7), tích hợp IPS, TLS inspection, lọc theo danh tính user |
| **IDS (Intrusion Detection)** | **Out-of-band** (SPAN/Mirror Port hoặc Network TAP) | Thụ động (passive) giám sát bản sao lưu lượng và gửi cảnh báo; không gây trễ hay mất mạng nếu lỗi |
| **IPS (Intrusion Prevention)** | **Inline** | Chủ động (active) phát hiện và **chặn/hủy gói** độc hại theo thời gian thực |

### Phương pháp phát hiện của IDS/IPS
- **Signature-Based**: So khớp mẫu tấn công đã biết (chính xác cao, nhưng không bắt được Zero-Day).
- **Anomaly / Behavioral-Based**: So sánh với đường cơ sở (baseline) lưu lượng bình thường (bắt được Zero-Day nhưng dễ phát sinh *False Positive*).
- **Heuristic-Based**: Dựa trên quy tắc/thuật toán phân tích đặc điểm khả nghi.

### Forward Proxy vs Reverse Proxy vs Load Balancer
- **Forward Proxy**: Đứng trước **client nội bộ** để kiểm soát truy cập ra Internet (lọc URL, ẩn IP thật của client, cache nội dung, TLS inspection).
- **Reverse Proxy**: Đứng trước **máy chủ web** để tiếp nhận yêu cầu từ Internet, ẩn cấu trúc server thật, thực hiện **SSL/TLS Offloading**, caching và thường tích hợp **WAF**.
- **Load Balancer**: Phân phối lưu lượng đều lên cụm máy chủ (Round Robin, Least Connections, Weighted) nhằm tăng **Availability** và **Scalability**; có thể cấu hình **Active-Active** hoặc **Active-Passive**.

> **Lưu ý thi SY0-701:** **IDS** chạy thụ động qua cổng **SPAN / Network TAP** (chỉ cảnh báo); **IPS** chạy **inline** (chủ động chặn). **Forward Proxy** bảo vệ *người dùng nội bộ* đi ra; **Reverse Proxy** bảo vệ *máy chủ* khỏi lưu lượng đi vào.`
    },
    {
      heading: 'VPN (IPsec, SSL/TLS), Split Tunnel vs Full Tunnel và SD-WAN',
      body: `**VPN (Virtual Private Network)** tạo đường hầm mã hóa qua mạng không tin cậy (Internet) để kết nối chi nhánh (**Site-to-Site**) hoặc nhân viên làm việc từ xa (**Remote Access**).

| Loại VPN | Giao thức / Port | Ứng dụng phổ biến |
|---|---|---|
| **IPsec VPN** | IKE (UDP 500/4500), ESP (IP Proto 50) | Site-to-Site giữa các firewall/router; Remote Access bằng client cài đặt |
| **SSL/TLS VPN** | HTTPS (TCP 443) hoặc DTLS (UDP 443) | Remote Access dễ xuyên qua firewall khách sạn/quán cà phê (Clientless Web Portal hoặc Full Client) |
| **Always-On VPN** | IPsec / IKEv2 / WireGuard | Tự động kết nối ngay khi thiết bị có mạng, ngăn người dùng tắt VPN |

### Full Tunnel vs Split Tunnel
- **Full Tunnel**: **Toàn bộ** lưu lượng từ máy nhân viên (kể cả lướt web công cộng) đều đi qua đường hầm VPN về công ty → kiểm soát bảo mật và DLP tối đa, nhưng tốn băng thông VPN concentrator.
- **Split Tunnel**: Chỉ lưu lượng vào mạng công ty mới đi qua VPN; lưu lượng Internet đi thẳng ra ISP tại nhà → giảm tải băng thông nhưng tăng rủi ro nếu máy trạm bị nhiễm độc từ Internet đi thẳng vào mạng nội bộ.

### SASE / SSE và SD-WAN
- **SD-WAN**: Tách biệt mặt phẳng điều khiển phần mềm để định tuyến thông minh trên nhiều đường truyền (MPLS, Broadband, 5G) với IPsec tự động.
- **SASE (Secure Access Service Edge)**: Hội tụ mạng (**SD-WAN**) và bảo mật đám mây (**SWG, CASB, ZTNA, FWaaS**) tại biên đám mây gần người dùng nhất.

> **Lưu ý thi SY0-701:** Nếu công ty yêu cầu kiểm tra toàn bộ lưu lượng Internet của nhân viên từ xa bằng hệ thống DLP/Proxy tại trụ sở → chọn **Full Tunnel VPN**. Nếu ưu tiên giảm nghẽn băng thông trụ sở khi nhân viên họp video qua Internet → **Split Tunnel**.`
    },
    {
      heading: 'NAC (802.1X), Port Security và uRPF',
      body: `**NAC (Network Access Control)** kiểm soát thiết bị nào được phép kết nối vào mạng LAN/Wi-Fi dựa trên danh tính và trạng thái bảo mật (*Posture Assessment*: đã bật AV, đã vá OS, đúng bản mã hóa).

### Kiến trúc IEEE 802.1X (Port-Based NAC)
1. **Supplicant**: Thiết bị đầu cuối muốn truy cập mạng (laptop, IP phone).
2. **Authenticator**: Switch hoặc Access Point chặn toàn bộ lưu lượng (trừ gói EAP) cho đến khi xác thực thành công.
3. **Authentication Server**: Máy chủ **RADIUS** (ví dụ Cisco ISE, FreeRADIUS, Windows NPS) kiểm tra thông tin qua **EAP** (EAP-TLS dùng chứng chỉ là an toàn nhất).
- **Quarantine / Remediation VLAN**: Nếu thiết bị không đạt kiểm tra posture (ví dụ thiếu bản vá), NAC tự động đẩy thiết bị vào VLAN cách ly chỉ cho phép tải bản cập nhật.

### Chống giả mạo định tuyến & Bảo vệ tầng mạng
- **uRPF (Unicast Reverse Path Forwarding)**: Router kiểm tra xem địa chỉ **IP nguồn** của gói tin đến có khớp với đường định tuyến đi ra trên cùng giao diện đó trong bảng FIB hay không. Nếu không khớp → **hủy gói** ngay lập tức → chống **IP Spoofing** hiệu quả.
- **802.1Q VLAN Hopping Mitigation**: Tắt DTP (\`switchport nonegotiate\`), đổi Native VLAN khỏi VLAN 1, gán cổng không dùng vào VLAN rác (Blackhole VLAN) và \`shutdown\`.

\`\`\`bash
# Ví dụ cấu hình uRPF (Strict Mode) và 802.1X trên Cisco IOS
interface GigabitEthernet0/0
 ip verify unicast source reachable-via rx
!
dot1x system-auth-control
interface GigabitEthernet0/1
 switchport mode access
 authentication port-control auto
 dot1x pae authenticator
\`\`\`

> **Lưu ý thi SY0-701:** Nhớ đúng 3 vai trò trong **802.1X**: **Supplicant** (client) ↔ **Authenticator** (switch/AP) ↔ **Authentication Server** (RADIUS). Khi đề hỏi cơ chế tự động kiểm tra phiên bản AV/patch trước khi cho laptop vào mạng nội bộ → **NAC với Posture Assessment**.`
    },
  ],
  keyCommands: [
    { cmd: 'ip verify unicast source reachable-via rx', desc: 'Bật uRPF Strict Mode trên giao diện router Cisco để chặn IP Spoofing' },
    { cmd: 'dot1x system-auth-control', desc: 'Kích hoạt xác thực cổng IEEE 802.1X toàn cục trên switch' },
    { cmd: 'switchport nonegotiate', desc: 'Tắt Dynamic Trunking Protocol (DTP) chống tấn công VLAN Hopping' },
    { cmd: 'monitor session 1 source interface Gi0/1', desc: 'Cấu hình cổng SPAN (Port Mirroring) gửi bản sao lưu lượng tới IDS' },
    { cmd: 'show access-lists', desc: 'Kiểm tra danh sách ACL và bộ đếm gói khớp (hit counts) trên router/firewall' },
    { cmd: 'iptables -L -n -v', desc: 'Xem các rule tường lửa hiện hành và số gói khớp trên Linux' },
    { cmd: 'wg show', desc: 'Kiểm tra trạng thái tunnel, peer và khóa của VPN WireGuard' },
    { cmd: 'nginx -t', desc: 'Kiểm tra cú pháp cấu hình Reverse Proxy / Load Balancer NGINX trước khi reload' },
    { cmd: 'ssh -J admin@jump.corp.local admin@10.20.0.50', desc: 'Kết nối SSH vào máy chủ nội bộ thông qua Jump Server (Bastion Host)' },
  ],
  quiz: [
    {
      q: 'Một doanh nghiệp triển khai hệ thống bán hàng trực tuyến gồm Web Server phục vụ khách hàng Internet và Database Server chứa dữ liệu thanh toán. Thiết kế kiến trúc nào sau đây tuân thủ đúng nguyên tắc Screened Subnet (DMZ)?',
      options: [
        'Đặt cả Web Server và Database Server trong Screened Subnet để giảm độ trễ',
        'Đặt Web Server trong Screened Subnet và Database Server trong mạng nội bộ (Internal), chỉ mở cổng DB từ IP của Web Server',
        'Đặt cả hai máy chủ ở mạng nội bộ và bật NAT trực tiếp từ Internet vào Database Server',
        'Đặt Database Server trong mạng Air-Gapped và Web Server ngoài Internet',
      ],
      answer: 1,
      explain: 'Web Server public-facing đặt tại Screened Subnet (DMZ), còn Database Server nhạy cảm phải đặt ở mạng nội bộ và chỉ cho phép kết nối có kiểm soát chặt từ Web Server qua tường lửa trong.',
    },
    {
      q: 'Đội ngũ vận hành muốn giám sát toàn bộ lưu lượng mạng nội bộ để phát hiện dấu hiệu xâm nhập nhưng yêu cầu thiết bị giám sát tuyệt đối không được gây độ trễ hay làm rớt mạng nếu thiết bị gặp lỗi phần cứng. Giải pháp nào phù hợp nhất?',
      options: [
        'Triển khai IPS ở chế độ inline trên đường trục chính',
        'Triển khai IDS thụ động nối với cổng SPAN hoặc Network TAP',
        'Thay thế switch lõi bằng Forward Proxy',
        'Cấu hình Firewall ở chế độ Fail-Closed',
      ],
      answer: 1,
      explain: 'IDS thụ động (out-of-band) nhận bản sao lưu lượng từ SPAN/TAP nên không nằm trên đường truyền dữ liệu chính, không gây trễ hay mất kết nối khi thiết bị gặp sự cố.',
    },
    {
      q: 'Trong chuẩn kiểm soát truy cập mạng IEEE 802.1X, thiết bị chuyển mạch (Switch) hoặc điểm phát sóng (Access Point) đảm nhận vai trò nào?',
      options: [
        'Supplicant',
        'Authenticator',
        'Authentication Server',
        'Policy Engine',
      ],
      answer: 1,
      explain: 'Trong 802.1X: Client là Supplicant, Switch/AP là Authenticator, và máy chủ RADIUS là Authentication Server.',
    },
    {
      q: 'Công ty muốn đảm bảo mọi lưu lượng duyệt web của nhân viên làm việc tại nhà đều phải đi qua hệ thống lọc nội dung và DLP tại trụ sở chính. Cấu hình VPN nào cần áp dụng?',
      options: [
        'Split Tunnel VPN',
        'Full Tunnel VPN',
        'Clientless SSH Tunnel',
        'Air-Gapped VPN',
      ],
      answer: 1,
      explain: 'Full Tunnel buộc 100% lưu lượng của client đi qua đường hầm VPN về mạng doanh nghiệp để được kiểm tra bởi firewall, proxy và DLP.',
    },
    {
      q: 'Thiết bị nào đặt trước cụm máy chủ web công cộng để ẩn địa chỉ IP thật của máy chủ backend, thực hiện TLS Offloading và cân bằng tải yêu cầu từ Internet?',
      options: [
        'Forward Proxy',
        'Reverse Proxy',
        'Jump Server',
        'Network TAP',
      ],
      answer: 1,
      explain: 'Reverse Proxy đứng trước máy chủ web để tiếp nhận kết nối từ bên ngoài, ẩn hạ tầng backend, xử lý TLS offloading và phân phối tải.',
    },
    {
      q: 'Kỹ sư mạng bật tính năng Unicast Reverse Path Forwarding (uRPF) trên cổng WAN của router biên. Mục đích chính của cơ chế này là gì?',
      options: [
        'Mã hóa toàn bộ lưu lượng định tuyến BGP',
        'Chặn các gói tin có địa chỉ IP nguồn giả mạo (IP Spoofing)',
        'Cân bằng tải lưu lượng HTTP giữa các máy chủ web',
        'Phát hiện mã độc Fileless trên máy trạm',
      ],
      answer: 1,
      explain: 'uRPF kiểm tra tính hợp lệ của địa chỉ IP nguồn so với bảng định tuyến; nếu gói tin đến từ giao diện không phải đường đi tối ưu tới IP nguồn đó, gói bị hủy (chống IP Spoofing).',
    },
    {
      q: 'Khi một laptop cá nhân cắm vào cổng mạng văn phòng nhưng chưa cập nhật bản vá bảo mật mới nhất, hệ thống NAC tự động gán laptop đó vào một VLAN riêng chỉ truy cập được máy chủ cập nhật. Tính năng này gồm hai thành phần nào? (Chọn 2)',
      options: [
        'Posture Assessment (Health Check)',
        'Quarantine / Remediation VLAN',
        'DNS Amplification',
        'SSL Stripping',
        'Air-Gapping',
      ],
      answer: [0, 1],
      explain: 'NAC dùng Posture Assessment để đánh giá tình trạng tuân thủ của endpoint, và đưa thiết bị không đạt chuẩn vào Quarantine/Remediation VLAN để khắc phục trước khi vào mạng chính.',
    },
    {
      q: 'Để quản trị các máy chủ cơ sở dữ liệu trong vùng mạng nội bộ có độ nhạy cảm cao, kiến trúc sư bảo mật cấm kết nối SSH/RDP trực tiếp từ máy trạm nhân viên và bắt buộc đi qua một máy chủ trung gian đã hardening có MFA và ghi hình phiên. Máy chủ này gọi là gì?',
      options: [
        'Honeypot',
        'Jump Server (Bastion Host)',
        'Forward Proxy',
        'RADIUS Server',
      ],
      answer: 1,
      explain: 'Jump Server (Bastion Host) là điểm truy cập trung gian duy nhất được bảo vệ chặt chẽ để quản trị các hệ thống trong vùng bảo mật cao.',
    },
    {
      q: 'Điểm khác biệt cốt lõi giúp Next-Generation Firewall (NGFW) vượt trội hơn Stateful Firewall truyền thống là gì?',
      options: [
        'Chỉ lọc gói dựa trên địa chỉ MAC tầng 2',
        'Thực hiện Deep Packet Inspection (DPI), nhận diện ứng dụng tầng 7 và tích hợp IPS',
        'Thay thế hoàn toàn nhu cầu sử dụng mã hóa TLS',
        'Hoạt động thụ động ngoài đường truyền như IDS',
      ],
      answer: 1,
      explain: 'NGFW bổ sung kiểm tra sâu gói tin (DPI), nhận diện ứng dụng L7, danh tính người dùng và tích hợp IPS/Threat Intelligence bên cạnh lọc trạng thái truyền thống.',
    },
    {
      q: 'Tổ chức vận hành một Root CA nội bộ và hệ thống điều khiển nhà máy điện đòi hỏi cách ly vật lý tuyệt đối với Internet cũng như mạng văn phòng. Kiến trúc mạng nào được sử dụng?',
      options: [
        'Screened Subnet',
        'Air-Gapped Network',
        'SD-WAN',
        'Split Tunnel',
      ],
      answer: 1,
      explain: 'Air-Gapped Network tách biệt vật lý hoàn toàn khỏi các mạng khác để đạt mức cô lập tối đa cho hạ tầng trọng yếu hoặc Root CA offline.',
    },
  ],
};
