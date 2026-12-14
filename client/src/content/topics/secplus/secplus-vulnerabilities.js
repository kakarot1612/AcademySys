export default {
  id: 'secplus-vulnerabilities',
  exam: 'SECPLUS',
  domain: 'Threats, Vulnerabilities, and Mitigations',
  title: 'Lỗ hổng hệ thống & Kỹ thuật tấn công',
  summary: 'Các lỗ hổng ứng dụng web và phần mềm (SQL Injection, XSS, CSRF, SSRF, Buffer Overflow, Race Condition, Zero-Day), tấn công tầng mạng (ARP Spoofing, DNS Poisoning, DDoS) và biện pháp phòng chống.',
  order: 4,
  sections: [
    {
      heading: 'Lỗ hổng Ứng dụng Web: Injection, XSS, CSRF và SSRF',
      body: `Các lỗ hổng tầng ứng dụng (OWASP Top 10) là nhóm câu hỏi trọng tâm trong SY0-701, đặc biệt ở khả năng nhận diện cơ chế và chọn **biện pháp khắc phục đúng nhất**.

| Lỗ hổng | Cơ chế hoạt động (Khái niệm) | Biện pháp khắc phục cốt lõi |
|---|---|---|
| **SQL Injection (SQLi)** | Dữ liệu đầu vào chưa kiểm soát bị nối trực tiếp vào câu truy vấn SQL, làm thay đổi logic truy vấn DB | **Parameterized Queries (Prepared Statements)**, Stored Procedures, Input Validation, Least Privilege cho DB user |
| **Cross-Site Scripting (XSS)** | Chèn script độc hại vào nội dung trang web để thực thi trên trình duyệt nạn nhân (Reflected, Stored, DOM-based) | **Output Encoding / Escaping**, Content Security Policy (**CSP**), gắn cờ \`HttpOnly\` cho cookie |
| **CSRF (Cross-Site Request Forgery)** | Lợi dụng phiên đăng nhập (cookie) đang hoạt động của nạn nhân để ép trình duyệt gửi yêu cầu trái phép tới ứng dụng đích | **Anti-CSRF Token** (Synchronizer Token), thuộc tính cookie \`SameSite=Strict/Lax\`, xác thực lại với hành động nhạy cảm |
| **SSRF (Server-Side Request Forgery)** | Lợi dụng máy chủ ứng dụng gửi yêu cầu mạng thay kẻ tấn công vào mạng nội bộ hoặc Cloud Metadata API | **Allowlist** domain/IP đích, vô hiệu hóa redirect không cần thiết, chặn truy cập mạng nội bộ từ tầng app, bật IMDSv2 trên Cloud |
| **Directory Traversal** | Lợi dụng đường dẫn tương đối để đọc tệp ngoài thư mục gốc của web server | Chuẩn hóa đường dẫn (Canonicalization), kiểm tra allowlist tên tệp, chroot/container isolation |

\`\`\`python
# Ví dụ phòng chống SQL Injection bằng Parameterized Query (Prepared Statement)
cursor.execute(
    "SELECT id, username, role FROM users WHERE username = %s AND active = 1",
    (user_input,)
)
\`\`\`

> **Lưu ý thi SY0-701:** Cách sửa tận gốc **SQL Injection** luôn là **Parameterized Queries / Prepared Statements** (tốt hơn chỉ lọc chuỗi hay dùng WAF). Phân biệt **XSS** (chạy script trên trình duyệt nạn nhân) với **CSRF** (lạm dụng cookie phiên để gửi request trái phép) và **SSRF** (ép chính **server** gửi request vào tài nguyên nội bộ).`
    },
    {
      heading: 'Lỗ hổng Bộ nhớ, Race Condition và Zero-Day',
      body: `### Lỗ hổng phần mềm cấp thấp
- **Buffer Overflow**: Chương trình ghi dữ liệu vượt quá dung lượng bộ nhớ đã cấp phát (Stack hoặc Heap), ghi đè vùng nhớ lân cận dẫn đến crash (DoS) hoặc thực thi mã tùy ý.
  - *Phòng chống*: Kiểm tra giới hạn biên (*Bounds Checking*), dùng ngôn ngữ an toàn bộ nhớ (Rust, Java, C#), bật **ASLR** (Address Space Layout Randomization) và **DEP/NX** (Data Execution Prevention — ngăn thực thi mã trên vùng nhớ dữ liệu).
- **Integer Overflow**: Giá trị số nguyên vượt ngưỡng lưu trữ tối đa và quay vòng về số âm/nhỏ, làm sai lệch phép kiểm tra cấp phát bộ nhớ.
- **Memory Leak / Null Pointer Dereference**: Không giải phóng bộ nhớ hoặc truy cập con trỏ rỗng gây cạn kiệt tài nguyên và sập ứng dụng.
- **Race Condition (TOCTOU — Time of Check to Time of Use)**: Lỗ hổng xảy ra khi trạng thái tài nguyên bị thay đổi trong khoảng thời gian giữa lúc hệ thống **kiểm tra điều kiện** và lúc **thực thi hành động** (ví dụ: rút tiền hai lần đồng thời trước khi số dư kịp cập nhật).
  - *Phòng chống*: Cơ chế khóa tài nguyên (**Locking / Mutex**), thao tác nguyên tử (**Atomic Operations**), đồng bộ hóa luồng.

### Zero-Day và Lỗ hổng Cấu hình
- **Zero-Day Vulnerability**: Lỗ hổng mới chưa từng được nhà sản xuất biết đến và chưa có bản vá chính thức.
  - *Giảm thiểu khi chưa có patch*: **Virtual Patching** qua WAF/IPS, **Network Segmentation**, **EDR** phát hiện hành vi bất thường, **Application Allowlisting**, giảm quyền thực thi (Least Privilege).
- **Misconfiguration**: Để mở cổng không cần thiết, S3 bucket công khai, tài khoản mặc định, bật debug mode trên production.

> **Lưu ý thi SY0-701:** Gặp thuật ngữ **TOCTOU** → chọn ngay **Race Condition**. Gặp **ASLR** và **DEP** → biện pháp chống khai thác **Buffer Overflow / Memory Injection**.`
    },
    {
      heading: 'Tấn công Tầng Mạng: ARP Spoofing, DNS Poisoning và On-Path',
      body: `Kẻ tấn công ở tầng mạng thường nhắm vào các giao thức thiết kế ban đầu không có cơ chế xác thực mạnh để thực hiện **On-Path Attack** (trước đây gọi là MITM).

| Tấn công | Cơ chế | Biện pháp phòng chống |
|---|---|---|
| **ARP Spoofing / Poisoning** | Gửi gói ARP Reply giả mạo trong mạng LAN để ánh xạ IP gateway sang MAC của kẻ tấn công | **DAI (Dynamic ARP Inspection)** kết hợp **DHCP Snooping** trên switch, Static ARP |
| **MAC Flooding** | Làm tràn bảng CAM/MAC của switch bằng hàng nghìn địa chỉ MAC giả để ép switch broadcast mọi lưu lượng | **Port Security** (giới hạn số MAC trên mỗi port switch) |
| **DNS Poisoning / Spoofing** | Chèn bản ghi IP giả vào bộ nhớ đệm (cache) của DNS Resolver để chuyển hướng người dùng sang trang giả mạo | **DNSSEC** (ký số bản ghi DNS), **DoH / DoT** (mã hóa truy vấn DNS), ngẫu nhiên hóa port nguồn |
| **Domain Hijacking** | Chiếm quyền quản trị tài khoản tại nhà đăng ký tên miền (Registrar) để đổi DNS trỏ về server lạ | MFA cho tài khoản Registrar, **Registrar Lock** |
| **SSL Stripping / Downgrade** | Can thiệp On-Path ép kết nối hạ từ HTTPS xuống HTTP hoặc TLS phiên bản yếu | **HSTS** (HTTP Strict Transport Security), vô hiệu hóa TLS 1.0/1.1 |
| **Replay / Pass-the-Hash** | Bắt và phát lại token phiên hoặc mã băm NTLM để xác thực mà không cần biết mật khẩu gốc | Timestamp/Nonce cho từng phiên, **Kerberos** thay NTLM, Windows Credential Guard |

\`\`\`bash
# Ví dụ cấu hình phòng chống ARP Spoofing và MAC Flooding trên Cisco Switch
ip dhcp snooping
ip dhcp snooping vlan 10
ip arp inspection vlan 10
interface GigabitEthernet0/1
 switchport port-security
 switchport port-security maximum 2
 switchport port-security violation restrict
\`\`\`

> **Lưu ý thi SY0-701:** Chống **ARP Spoofing** trên switch → **Dynamic ARP Inspection (DAI)** (yêu cầu bật **DHCP Snooping** trước). Chống **DNS Cache Poisoning** → **DNSSEC**. Chống **SSL Stripping** → **HSTS**.`
    },
    {
      heading: 'Tấn công Từ chối Dịch vụ (DoS / DDoS) và Chiến lược Phòng thủ',
      body: `**DDoS (Distributed Denial of Service)** huy động mạng máy tính ma (**Botnet**) để làm cạn kiệt tài nguyên (băng thông, CPU, bảng phiên kết nối) nhằm đánh sập tính **Availability**.

### Phân loại DDoS
| Nhóm DDoS | Ví dụ tiêu biểu | Mục tiêu làm cạn kiệt |
|---|---|---|
| **Volumetric (Lưu lượng)** | UDP Flood, ICMP Flood, **DNS/NTP Amplification** (Reflection) | Băng thông đường truyền (bps) |
| **Protocol (Giao thức)** | **SYN Flood** (nửa kết nối TCP), Smurf, Ping of Death | Bảng trạng thái kết nối của Firewall/Server (pps) |
| **Application Layer (L7)** | HTTP GET/POST Flood, Slowloris | CPU/RAM của Web Server & Database |

### Kỹ thuật phòng chống DDoS & Hardening tổng thể
1. **CDN & Cloud DDoS Scrubbing**: Phân tán lưu lượng qua mạng **Anycast** và lọc gói độc hại trước khi chạm tới máy chủ gốc.
2. **Rate Limiting & SYN Cookies**: Giới hạn số yêu cầu mỗi giây theo IP; bật **SYN Cookies** để máy chủ không cấp phát bộ nhớ cho kết nối TCP chưa hoàn tất 3-way handshake.
3. **Egress/Ingress Filtering (uRPF / BCP 38)**: Chặn gói tin giả mạo IP nguồn (IP Spoofing) — gốc rễ của các cuộc tấn công Reflection/Amplification.
4. **Patching & Vulnerability Management**: Vá định kỳ OS, firmware, thư viện ứng dụng theo mức độ ưu tiên rủi ro.
5. **WAF & Hardening**: Triển khai **WAF** lọc lưu lượng L7 (SQLi, XSS, HTTP Flood); thực hiện **OS Hardening** (tắt dịch vụ thừa, đóng port không dùng, áp dụng CIS Benchmark).

> **Lưu ý thi SY0-701:** Tấn công **Amplification/Reflection** lợi dụng giao thức **UDP** (DNS, NTP, Memcached) kết hợp **IP Spoofing** (giả địa chỉ nguồn là IP nạn nhân) để phản hồi lớn đổ về nạn nhân. **SYN Flood** được khắc phục hiệu quả ở tầng OS bằng **SYN Cookies**.`
    },
  ],
  keyCommands: [
    { cmd: 'ip arp inspection vlan 10', desc: 'Bật Dynamic ARP Inspection (DAI) trên switch để chặn ARP Spoofing' },
    { cmd: 'ip dhcp snooping', desc: 'Kích hoạt DHCP Snooping xây dựng bảng binding chống Rogue DHCP và hỗ trợ DAI' },
    { cmd: 'sysctl -w net.ipv4.tcp_syncookies=1', desc: 'Bật SYN Cookies trên Linux kernel để giảm thiểu tấn công SYN Flood' },
    { cmd: 'sysctl kernel.randomize_va_space', desc: 'Kiểm tra trạng thái ASLR (2 = bật đầy đủ) chống khai thác Buffer Overflow' },
    { cmd: 'dig +dnssec example.com', desc: 'Kiểm tra chữ ký DNSSEC (bản ghi RRSIG) phòng chống DNS Poisoning' },
    { cmd: 'curl -I https://example.com', desc: 'Kiểm tra các HTTP Security Headers như HSTS, CSP, X-Frame-Options' },
    { cmd: 'ss -tulpn', desc: 'Kiểm tra các cổng dịch vụ đang lắng nghe trên Linux phục vụ Hardening' },
    { cmd: 'ufw default deny incoming', desc: 'Thiết lập chính sách tường lửa host mặc định chặn kết nối vào không cần thiết' },
    { cmd: 'nmap -sV --top-ports 100 10.0.1.0/24', desc: 'Rà soát các dịch vụ và phiên bản đang mở để phát hiện phần mềm lỗi thời cần vá' },
  ],
  quiz: [
    {
      q: 'Biện pháp sửa lỗi ở mức mã nguồn nào hiệu quả nhất để loại bỏ triệt để lỗ hổng SQL Injection trong ứng dụng web?',
      options: [
        'Sử dụng danh sách chặn (Denylist) các từ khóa như SELECT và UNION',
        'Sử dụng Parameterized Queries (Prepared Statements)',
        'Chuyển kết nối cơ sở dữ liệu sang giao thức TLS 1.3',
        'Ẩn thông báo lỗi SQL trên giao diện người dùng',
      ],
      answer: 1,
      explain: 'Parameterized Queries tách biệt hoàn toàn cấu trúc câu lệnh SQL với dữ liệu người dùng nhập vào, khiến đầu vào luôn được xử lý như giá trị thuần chứ không bao giờ là mã thực thi.',
    },
    {
      q: 'Một ứng dụng thương mại điện tử cho phép người dùng nhập đường dẫn URL ảnh đại diện từ bên ngoài, sau đó máy chủ web tự tải URL đó về. Kẻ tấn công nhập địa chỉ dịch vụ metadata nội bộ của Cloud để đọc thông tin xác thực IAM tạm thời. Đây là lỗ hổng nào?',
      options: [
        'Cross-Site Request Forgery (CSRF)',
        'Cross-Site Scripting (XSS)',
        'Server-Side Request Forgery (SSRF)',
        'Directory Traversal',
      ],
      answer: 2,
      explain: 'SSRF xảy ra khi kẻ tấn công ép chính máy chủ ứng dụng gửi yêu cầu tới tài nguyên nội bộ hoặc Cloud Metadata API mà bên ngoài không thể truy cập trực tiếp.',
    },
    {
      q: 'Để bảo vệ người dùng khỏi tấn công Cross-Site Request Forgery (CSRF) trên chức năng chuyển tiền trực tuyến, đội ngũ phát triển nên áp dụng hai biện pháp nào? (Chọn 2)',
      options: [
        'Sử dụng Anti-CSRF Token ngẫu nhiên cho mỗi phiên/biểu mẫu',
        'Thiết lập thuộc tính cookie `SameSite=Strict` hoặc `Lax`',
        'Bật ASLR trên máy chủ web',
        'Cấu hình DNSSEC cho tên miền ứng dụng',
        'Bật Dynamic ARP Inspection trên switch',
      ],
      answer: [0, 1],
      explain: 'Anti-CSRF Token đảm bảo yêu cầu thực sự xuất phát từ form hợp lệ của ứng dụng, còn thuộc tính cookie SameSite ngăn trình duyệt tự động gửi cookie phiên từ trang web thứ ba.',
    },
    {
      q: 'Một lỗ hổng xảy ra khi ứng dụng kiểm tra quyền truy cập tệp của người dùng, nhưng ngay trước khi hệ thống mở tệp đó thì một tiến trình khác đã tráo đổi tệp bằng liên kết tượng trưng (symlink) tới tệp nhạy cảm. Lỗ hổng này thuộc loại nào?',
      options: [
        'Buffer Overflow',
        'Race Condition (TOCTOU)',
        'Integer Overflow',
        'Memory Leak',
      ],
      answer: 1,
      explain: 'TOCTOU (Time of Check to Time of Use) là dạng Race Condition kinh điển, khai thác khoảng hở thời gian giữa bước kiểm tra và bước sử dụng tài nguyên.',
    },
    {
      q: 'Hai cơ chế bảo vệ cấp hệ điều hành nào giúp ngăn chặn hoặc làm khó việc khai thác lỗ hổng Buffer Overflow? (Chọn 2)',
      options: [
        'ASLR (Address Space Layout Randomization)',
        'DEP / NX (Data Execution Prevention)',
        'HSTS (HTTP Strict Transport Security)',
        'DMARC',
        'NAT Overload',
      ],
      answer: [0, 1],
      explain: 'ASLR ngẫu nhiên hóa vị trí bộ nhớ khiến kẻ tấn công khó đoán địa chỉ nhảy, còn DEP/NX đánh dấu vùng nhớ dữ liệu (stack/heap) là không thể thực thi.',
    },
    {
      q: 'Quản trị viên mạng phát hiện một máy trạm trong VLAN nhân viên đang gửi liên tục các gói ARP Reply giả mạo địa chỉ MAC của Default Gateway nhằm nghe lén lưu lượng. Cấu hình nào trên Switch giúp chặn tấn công này?',
      options: [
        'Bật Spanning Tree PortFast',
        'Bật Dynamic ARP Inspection (DAI) kết hợp DHCP Snooping',
        'Bật SNMPv3 trên tất cả cổng access',
        'Tăng kích thước bảng định tuyến OSPF',
      ],
      answer: 1,
      explain: 'DAI xác thực các gói ARP dựa trên bảng liên kết IP-MAC tin cậy do DHCP Snooping xây dựng, lập tức hủy các gói ARP giả mạo.',
    },
    {
      q: 'Cơ chế nào giúp ngăn chặn tấn công SSL Stripping bằng cách yêu cầu trình duyệt luôn tự động sử dụng HTTPS và từ chối hạ cấp xuống HTTP không mã hóa?',
      options: [
        'CSP (Content Security Policy)',
        'HSTS (HTTP Strict Transport Security)',
        'DNSSEC',
        'SYN Cookies',
      ],
      answer: 1,
      explain: 'Header HTTP Strict-Transport-Security (HSTS) ra lệnh cho trình duyệt chỉ giao tiếp qua HTTPS trong một khoảng thời gian xác định.',
    },
    {
      q: 'Một nhà cung cấp công bố lỗ hổng nghiêm trọng (Zero-Day) trên phần mềm web server nhưng phải 7 ngày nữa mới có bản vá chính thức. Biện pháp giảm thiểu ngay lập tức tốt nhất là gì?',
      options: [
        'Chờ đến khi có bản vá chính thức mới hành động',
        'Triển khai Virtual Patching trên WAF/IPS và tăng cường giám sát EDR',
        'Tắt toàn bộ log để giảm tải cho máy chủ',
        'Chuyển máy chủ sang dùng giao thức HTTP thay vì HTTPS',
      ],
      answer: 1,
      explain: 'Virtual Patching qua WAF/IPS chặn mẫu lưu lượng khai thác ở tầng biên mà không cần đợi bản vá từ nhà cung cấp, giúp mua thời gian an toàn.',
    },
    {
      q: 'Kẻ tấn công gửi hàng triệu gói truy vấn DNS nhỏ với địa chỉ IP nguồn giả mạo là IP của nạn nhân tới các máy chủ DNS mở (Open Resolvers), khiến lưu lượng phản hồi khổng lồ đổ dồn làm nghẽn băng thông của nạn nhân. Đây là dạng tấn công nào?',
      options: [
        'Slowloris',
        'DNS Amplification / Reflection DDoS',
        'ARP Poisoning',
        'SQL Injection',
      ],
      answer: 1,
      explain: 'DNS Amplification là tấn công DDoS khuếch đại/phản xạ dựa trên UDP và IP Spoofing, tạo lượng phản hồi lớn gấp nhiều lần gói truy vấn ban đầu.',
    },
    {
      q: 'Cờ (flag) nào cần gắn vào Session Cookie để ngăn mã JavaScript (như trong tấn công XSS) đọc được nội dung cookie thông qua `document.cookie`?',
      options: [
        'Secure',
        'HttpOnly',
        'Max-Age',
        'Domain',
      ],
      answer: 1,
      explain: 'Cờ `HttpOnly` cấm JavaScript phía client truy cập vào cookie, giảm thiểu nguy cơ đánh cắp phiên khi ứng dụng tồn tại lỗ hổng XSS (cờ `Secure` chỉ bắt buộc truyền qua HTTPS).',
    },
  ],
};
